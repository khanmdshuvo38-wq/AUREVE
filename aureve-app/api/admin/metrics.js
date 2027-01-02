import { db } from '../_db.js';
import { requireAdmin } from '../_admin.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!await requireAdmin(req, res)) return;
  try {
    const sql = db();
    const rows = await sql`
      WITH month_series AS (
        SELECT generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') AS month_start
      ),
      monthly AS (
        SELECT date_trunc('month', created_at) AS month_start,
          COALESCE(SUM(COALESCE(total_amount, total)), 0)::numeric AS sales,
          COUNT(*)::int AS delivered_orders
        FROM orders
        WHERE created_at >= date_trunc('month', now()) - interval '5 months'
          AND status = 'Delivered'
        GROUP BY 1
      ),
      summary AS (
        SELECT
          COALESCE(SUM(CASE WHEN status = 'Delivered' THEN COALESCE(total_amount, total) ELSE 0 END), 0)::numeric AS total_sales,
          COALESCE(SUM(CASE WHEN status = 'Delivered' AND created_at >= date_trunc('month', now()) AND created_at < date_trunc('month', now()) + interval '1 month' THEN COALESCE(total_amount, total) ELSE 0 END), 0)::numeric AS month_sales,
          COALESCE(SUM(CASE WHEN status = 'Delivered' AND created_at >= date_trunc('month', now()) - interval '1 month' AND created_at < date_trunc('month', now()) - interval '1 month' + (now() - date_trunc('month', now())) THEN COALESCE(total_amount, total) ELSE 0 END), 0)::numeric AS previous_month_sales,
          COUNT(*) FILTER (WHERE status = 'Delivered')::int AS delivered_orders,
          COUNT(*)::int AS total_orders,
          COUNT(*) FILTER (WHERE status = 'Pending')::int AS pending_orders,
          COALESCE(AVG(CASE WHEN status = 'Delivered' THEN COALESCE(total_amount, total) END), 0)::numeric AS average_order_value
        FROM orders
      )
      SELECT summary.*,
        (SELECT COUNT(*)::int FROM visitor_sessions WHERE last_seen_at > now() - interval '90 seconds') AS active_visitors,
        COALESCE((SELECT json_agg(json_build_object(
          'month', to_char(ms.month_start, 'YYYY-MM'),
          'label', to_char(ms.month_start, 'Mon'),
          'sales', COALESCE(m.sales, 0),
          'orders', COALESCE(m.delivered_orders, 0)
        ) ORDER BY ms.month_start) FROM month_series ms LEFT JOIN monthly m USING (month_start)), '[]'::json) AS monthly_sales
      FROM summary
    `;
    const row = rows[0] || {};
    const monthSales = Number(row.month_sales || 0);
    const previousMonthSales = Number(row.previous_month_sales || 0);
    const monthGrowth = previousMonthSales > 0
      ? ((monthSales - previousMonthSales) / previousMonthSales) * 100
      : monthSales > 0 ? 100 : 0;
    return res.status(200).json({
      totalSales: Number(row.total_sales || 0),
      monthSales,
      previousMonthSales,
      monthGrowth,
      deliveredOrders: Number(row.delivered_orders || 0),
      totalOrders: Number(row.total_orders || 0),
      pendingOrders: Number(row.pending_orders || 0),
      averageOrderValue: Number(row.average_order_value || 0),
      activeVisitors: Number(row.active_visitors || 0),
      monthlySales: row.monthly_sales || [],
      refreshedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Admin metrics API:', error);
    return res.status(500).json({ error: 'Could not load dashboard metrics.' });
  }
}
