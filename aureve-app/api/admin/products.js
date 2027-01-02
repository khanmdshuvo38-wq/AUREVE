import { db } from '../_db.js';
import { requireAdmin } from '../_admin.js';

export default async function handler(req, res) {
  if (!await requireAdmin(req, res)) return;
  try {
    const sql = db();
    if (req.method === 'GET') {
      const rows = await sql`SELECT * FROM products ORDER BY created_at DESC`;
      return res.status(200).json({ products: rows });
    }
    if (req.method === 'POST') {
      const p = req.body || {};
      if (!p.name || !Number.isFinite(Number(p.price))) return res.status(400).json({ error: 'Name and valid price are required.' });
      const rows = await sql`INSERT INTO products (name, description, price, discount_percent, category, image_url, sizes, colors, stock, active) VALUES (${p.name}, ${p.description || ''}, ${Number(p.price)}, ${Math.max(0, Math.min(100, Math.round(Number(p.discount_percent || 0))))}, ${p.category || "Men's Fashion"}, ${p.image_url || ''}, ${Array.isArray(p.sizes) ? p.sizes : []}, ${JSON.stringify(Array.isArray(p.colors) ? p.colors : [])}::jsonb, ${Number(p.stock || 0)}, ${p.active !== false}) RETURNING *`;
      return res.status(201).json({ product: rows[0] });
    }
    if (req.method === 'PUT') {
      const p = req.body || {};
      if (!p.id) return res.status(400).json({ error: 'Product id is required.' });
      const rows = await sql`UPDATE products SET name=${p.name}, description=${p.description || ''}, price=${Number(p.price)}, discount_percent=${Math.max(0, Math.min(100, Math.round(Number(p.discount_percent || 0))))}, category=${p.category || "Men's Fashion"}, image_url=${p.image_url || ''}, sizes=${Array.isArray(p.sizes) ? p.sizes : []}, colors=${JSON.stringify(Array.isArray(p.colors) ? p.colors : [])}::jsonb, stock=${Number(p.stock || 0)}, active=${p.active !== false}, updated_at=now() WHERE id=${p.id} RETURNING *`;
      return res.status(200).json({ product: rows[0] });
    }
    if (req.method === 'DELETE') {
      const id = req.query.id || req.body?.id;
      if (!id) return res.status(400).json({ error: 'Product id is required.' });
      await sql`DELETE FROM products WHERE id=${id}`;
      return res.status(200).json({ success: true });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Admin products API:', error);
    return res.status(500).json({ error: 'Product operation failed' });
  }
}
