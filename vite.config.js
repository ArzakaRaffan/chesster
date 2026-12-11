// Dev/preview only: forward the API and live-game socket to the local server (npm run server).
// `vite preview` also sends the production CSP from deploy/nginx.conf, so violations show up before deploying.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const csp = readFileSync(new URL('./deploy/nginx.conf', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const proxy = {
  '/api': { target: 'http://127.0.0.1:8787' },
  '/ws': { target: 'ws://127.0.0.1:8787', ws: true },
};

// Build only: emit sw.js (src/sw.js) with the list of files to keep for offline play.
// Precached: the page, every js/css chunk, the basic-latin fonts and the engine; the rest is cached on first use.
const offline = {
  name: 'offline',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f) || (/-latin-.*\.woff2$/.test(f) && !f.includes('latin-ext')));
    const precache = ['index.html', 'manifest.webmanifest', ...files, 'stockfish/stockfish-19-lite-single.js', 'stockfish/stockfish-19-lite-single.wasm'];
    const worker = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
    const version = createHash('sha256').update(precache.join() + worker).digest('hex').slice(0, 12);
    const source = `const PRECACHE = ${JSON.stringify(precache)};\nconst VERSION = '${version}';\n${worker}`;
    this.emitFile({ type: 'asset', fileName: 'sw.js', source });
  },
};

export default {
  server: { proxy },
  preview: { proxy, headers: { 'Content-Security-Policy': csp } },
  plugins: [offline],
  // the puzzle set and the libraries rarely change: in their own chunks a deploy only re-downloads the app code
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'puzzles', test: /data[\\/]puzzles\.json/, priority: 2 },
            { name: 'vendor', test: /node_modules/, priority: 1 },
          ],
        },
      },
    },
  },
};
