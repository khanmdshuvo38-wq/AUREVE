import { db } from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const sql = db();
    const rows = await sql`SELECT id, name, description, price, discount_percent, category, image_url, sizes, colors, stock, active, created_at FROM products WHERE active = true ORDER BY created_at DESC`;
    return res.status(200).json({ products: rows });
  } catch (error) {
    console.error('Products API:', error);
    return res.status(500).json({ error: 'Could not load products' });
  }
}
