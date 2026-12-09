// Small shared helpers: config, crypto, cookies, JSON bodies, rate limits, client IP.
import crypto from 'node:crypto';

export const env = process.env;
export const ORIGIN = (env.ORIGIN || 'http://localhost:5173').replace(/\/$/, '');
export const SECURE = ORIGIN.startsWith('https://');
export const PROD = env.NODE_ENV === 'production';

export const rand = (n = 32) => crypto.randomBytes(n).toString('base64url');
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const now = () => Date.now();

/** Client IP. Only trust forwarding headers when told the proxy in front sets them. */
export function ipOf(req) {
  if (env.TRUST_PROXY === 'cloudflare') return String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress);
  if (env.TRUST_PROXY) return String(req.headers['x-real-ip'] || req.socket.remoteAddress);
  return req.socket.remoteAddress;
}

export function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
export function setCookie(res, name, value, { maxAge = 0, path = '/' } = {}) {
  const c = `${name}=${encodeURIComponent(value)}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${SECURE ? '; Secure' : ''}`;
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : c);
}

export function send(res, status, body, headers = {}) {
  const json = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': typeof body === 'string' ? 'text/html; charset=utf-8' : 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    ...headers,
  });
  res.end(json);
}
export const redirect = (res, to) => { res.writeHead(303, { Location: to, 'Cache-Control': 'no-store' }); res.end(); };

/** Read a body up to `limit` bytes. JSON or urlencoded; anything else is rejected. */
export function readBody(req, limit = 8192) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'too_large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const type = req.headers['content-type'] || '';
      try {
        if (type.startsWith('application/json')) resolve(raw ? JSON.parse(raw) : {});
        else if (type.startsWith('application/x-www-form-urlencoded')) resolve(Object.fromEntries(new URLSearchParams(raw)));
        else reject(new HttpError(415, 'bad_type'));
      } catch { reject(new HttpError(400, 'bad_json')); }
    });
    req.on('error', reject);
  });
}

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

// ponytail: in-memory fixed windows, fine for one process; move to SQLite/Redis if you run several.
const hits = new Map();
/** True when `key` went over `max` hits inside `ms`. */
export function limited(key, max, ms) {
  const t = now();
  let h = hits.get(key);
  if (!h || h.reset < t) { h = { n: 0, reset: t + ms }; hits.set(key, h); }
  return ++h.n > max;
}
setInterval(() => { const t = now(); for (const [k, h] of hits) if (h.reset < t) hits.delete(k); }, 60_000).unref();

/** Display names: letters/digits/_/- only, 3..20 chars, so they are safe anywhere and easy to type. */
export const NAME_RE = /^[\p{L}\p{N}_-]{3,20}$/u;
// Latin, Cyrillic and Greek share look-alike letters ("Rаra" with a Cyrillic а), so a name may use only one of them
const LOOKALIKE = [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u];
export const mixedScript = (s) => LOOKALIKE.filter((re) => re.test(s)).length > 1;
/** A typed name in the form it is stored and compared in: NFKC folds full-width and other look-alike forms. */
export const nameForm = (s) => String(s || '').normalize('NFKC');
export const okName = (s) => NAME_RE.test(s) && !mixedScript(s);
export function cleanName(s) {
  const out = nameForm(s).replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 20);
  return mixedScript(out) ? '' : out;
}
