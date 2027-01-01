import { db } from '../_db.js';
import { requireAdmin } from '../_admin.js';

export default async function handler(req, res) {
  if (!await requireAdmin(req, res)) return;
  try {
    const sql = db();
    if (req.method === 'GET') {
      const rows = await sql`SELECT * FROM orders ORDER BY created_at DESC`;
      return res.status(200).json({ orders: rows });
    }
    if (req.method === 'PATCH') {
      const { id, status } = req.body || {};
      if (!id || !['Pending','Accepted','Processing','Shipped','Delivered','Cancelled'].includes(status)) {
        return res.status(400).json({ error: 'Invalid order update.' });
      }
      const rows = await sql`UPDATE orders SET status=${status} WHERE id=${id} RETURNING *`;
      return res.status(200).json({ order: rows[0] });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Admin orders API:', error);
    return res.status(500).json({ error: 'Order operation failed' });
  }
}
