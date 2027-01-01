import { db } from './_db.js';

export default async function handler(req, res) {
  try {
    const sql = db();
    if (req.method === 'GET') {
      const { order_id, phone } = req.query || {};
      if (!order_id || !phone) return res.status(400).json({ error: 'Order ID and phone are required.' });
      const rows = await sql`SELECT id, status, created_at, payment_method, total_amount FROM orders WHERE id::text = ${String(order_id)} AND regexp_replace(phone, '[^0-9]', '', 'g') = regexp_replace(${String(phone)}, '[^0-9]', '', 'g') LIMIT 1`;
      if (!rows.length) return res.status(404).json({ error: 'Order not found. Check your Order ID and phone number.' });
      return res.status(200).json({ order: rows[0] });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    const { customer_name, phone, address, items, total_amount, payment_method, transaction_id } = req.body || {};
    if (!customer_name || !phone || !address || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ error: 'Please provide customer details and at least one item.' });
    }
    const total = Number(total_amount);
    if (!Number.isFinite(total) || total < 0) return res.status(400).json({ error: 'Invalid order total.' });
    const rows = await sql`INSERT INTO orders (customer_name, phone, address, items, total_amount, total, payment_method, transaction_id, status) VALUES (${String(customer_name).trim()}, ${String(phone).trim()}, ${String(address).trim()}, ${JSON.stringify(items)}::jsonb, ${total}, ${total}, ${payment_method || 'Cash on Delivery'}, ${transaction_id || null}, 'Pending') RETURNING id, status, created_at`;
    return res.status(201).json({ order: rows[0] });
  } catch (error) {
    console.error('Order API:', error);
    return res.status(500).json({ error: 'Could not process order request' });
  }
}
