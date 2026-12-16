import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value) => createHash('sha256').update(value).digest();

export function hostingMiddleware({ allowedOrigins = [], accessCode = '' } = {}) {
  const allowed = new Set(allowedOrigins);
  const accessDigest = accessCode ? digest(accessCode) : null;
  return (req, res, next) => {
    const origin = req.headers.origin;
    res.vary('Origin');
    if (origin && allowed.size) {
      if (!allowed.has(origin))
        return res.status(403).json({ error: 'This frontend origin is not allowed.' });
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Access-Code');
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    if (req.path === '/health') return next();
    if (req.path === '/access') return res.json({ required: !!accessDigest });
    if (accessDigest && !timingSafeEqual(accessDigest, digest(req.get('X-Access-Code') || '')))
      return res.status(401).json({ error: 'A valid assessment access code is required.' });
    if (req.path === '/access/verify') return res.json({ authorized: true });
    next();
  };
}
