// Chesster API + live games. Runs behind nginx (which serves the static site): /api/* and /ws.
// Start: node --experimental-sqlite server/index.js   (env: see deploy/.env.example)
import http from 'node:http';
import { authRoutes } from './auth.js';
import { importRoutes } from './import.js';
import { attach } from './play.js';
import { env, ORIGIN, send, HttpError, limited, ipOf } from './util.js';

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  try {
    if (!url.pathname.startsWith('/api/')) throw new HttpError(404, 'not_found');
    if (limited(`ip:${ipOf(req)}`, 300, 60_000)) throw new HttpError(429, 'slow_down');
    // CSRF: anything that changes state must come from our own pages
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers.origin !== ORIGIN) throw new HttpError(403, 'bad_origin');
    if (url.pathname === '/api/health') return send(res, 200, { ok: true });
    if (!(await importRoutes(req, res, url)) && !(await authRoutes(req, res, url))) throw new HttpError(404, 'not_found');
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(req.method, url.pathname, e);
    if (!res.headersSent) send(res, e.status || 500, { error: e.code || 'server_error' });
  }
});
attach(server);

const port = +(env.PORT || 8787), host = env.HOST || '127.0.0.1';
server.listen(port, host, () => console.log(`chesster api on http://${host}:${port} (origin ${ORIGIN})`));
