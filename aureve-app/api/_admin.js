import { createRemoteJWKSet, jwtVerify } from 'jose';

const ADMIN_EMAIL = 'khanshuvokhan185@gmail.com';

export async function requireAdmin(req, res) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || !process.env.NEON_AUTH_JWKS_URL) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }
  try {
    const jwks = createRemoteJWKSet(new URL(process.env.NEON_AUTH_JWKS_URL));
    const { payload } = await jwtVerify(token, jwks);
    if (String(payload.email || '').toLowerCase() !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Admin access only' });
      return false;
    }
    return true;
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
    return false;
  }
}
