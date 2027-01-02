import { db } from './_db.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const visitorId = String(req.body?.visitor_id || '');
    if (!UUID_RE.test(visitorId)) return res.status(400).json({ error: 'Invalid visitor id.' });
    const sql = db();
    await sql`INSERT INTO visitor_sessions (visitor_id, last_seen_at)
      VALUES (${visitorId}::uuid, now())
      ON CONFLICT (visitor_id) DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at`;
    return res.status(204).end();
  } catch (error) {
    console.error('Visitor heartbeat:', error);
    return res.status(500).json({ error: 'Could not update visitor session.' });
  }
}
