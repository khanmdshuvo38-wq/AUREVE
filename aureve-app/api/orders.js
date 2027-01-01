import { db } from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { customer_name, phone, address, items, total_amount, payment_method, transaction_id } = req.body || {};
    if (!customer_name || !phone || !address || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: 'Please provide customer details and at least one item.' });
    }
    const total = Number(total_amount);
    if (!Number.isFinite(total) || total < 0) return res.status(400).json({ error: 'Invalid order total.' });
    const sql = db();
    const rows = await sql`INSERT INTO orders (customer_name, phone, address, items, total_amount, total, payment_method, transaction_id, status) VALUES (${String(customer_name).trim()}, ${String(phone).trim()}, ${String(address).trim()}, ${JSON.stringify(items)}::jsonb, ${total}, ${total}, ${payment_method || 'Cash on Delivery'}, ${transaction_id || null}, 'Pending') RETURNING id, status, created_at`;
    return res.status(201).json({ order: rows[0] });
  } catch (error) {
    console.error('Order API:', error);
    return res.status(500).json({ error: 'Could not submit order' });
  }
}
