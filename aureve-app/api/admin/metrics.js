import { db } from '../_db.js';
import { requireAdmin } from '../_admin.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!await requireAdmin(req, res)) return;
  try {
    const sql = db();
    const rows = await sql`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'Delivered' THEN COALESCE(total_amount, total) ELSE 0 END), 0)::numeric AS total_sales,
        (SELECT COUNT(*)::int FROM visitor_sessions WHERE last_seen_at > now() - interval '90 seconds') AS active_visitors
      FROM orders
    `;
    return res.status(200).json({
      totalSales: Number(rows[0]?.total_sales || 0),
      activeVisitors: Number(rows[0]?.active_visitors || 0),
      refreshedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Admin metrics API:', error);
    return res.status(500).json({ error: 'Could not load dashboard metrics.' });
  }
}
