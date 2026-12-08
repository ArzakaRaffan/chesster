// Dev/preview only: forward the API and live-game socket to the local server (npm run server).
// `vite preview` also sends the production CSP from deploy/nginx.conf, so violations show up before deploying.
import { readFileSync } from 'node:fs';

const csp = readFileSync(new URL('./deploy/nginx.conf', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const proxy = {
  '/api': { target: 'http://127.0.0.1:8787' },
  '/ws': { target: 'ws://127.0.0.1:8787', ws: true },
};

export default {
  server: { proxy },
  preview: { proxy, headers: { 'Content-Security-Policy': csp } },
};
