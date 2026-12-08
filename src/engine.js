// Stockfish 19 (lite, single-thread WASM) in a Web Worker, plus a human-like bot on top of it.
import { Chess } from 'chess.js';

const worker = new Worker(`${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`);
let listener = null;
worker.onmessage = (e) => listener?.(String(e.data));
const send = (cmd) => worker.postMessage(cmd);
const until = (prefix, onLine) => new Promise((resolve) => {
  listener = (line) => {
    onLine?.(line);
    if (line.startsWith(prefix)) { listener = null; resolve(line); }
  };
});

// Jobs run one at a time through this promise chain.
let chain = (async () => {
  const ok = until('uciok'); send('uci'); await ok;
  const ready = until('readyok'); send('isready'); await ready;
})();

/**
 * Analyse a position. Returns lines sorted best-first:
 * [{ move: 'e2e4', pv: [...], cp?, mate?, score }] — score is from the side to move,
 * mate is folded into score as ±100000.
 */
export function analyse(fen, { depth = 12, multipv = 1, movetime = 0 } = {}) {
  const job = chain.then(() => search(fen, depth, multipv, movetime));
  chain = job.catch(() => {});
  return job;
}

async function search(fen, depth, multipv, movetime) {
  const lines = [];
  send(`setoption name MultiPV value ${multipv}`);
  send(`position fen ${fen}`);
  const done = until('bestmove', (line) => {
    if (!line.startsWith('info') || !line.includes(' pv ')) return;
    const sc = line.match(/ score (cp|mate) (-?\d+)/);
    if (!sc) return;
    const i = +(line.match(/ multipv (\d+)/)?.[1] || 1) - 1;
    const pv = line.split(' pv ')[1].trim().split(' ');
    const v = +sc[2];
    const score = sc[1] === 'cp' ? v : v > 0 ? 100000 - v : -100000 - v;
    lines[i] = { move: pv[0], pv, [sc[1]]: v, score };
  });
  send(`go depth ${depth}${movetime ? ` movetime ${movetime}` : ''}`);
  await done;
  return lines.filter(Boolean);
}

/** Coach analysis settings: strong enough to catch tactics, fast enough for phones. */
export const coachAnalyse = (fen) => analyse(fen, { depth: 12, movetime: 1500 });

/**
 * Pick a move like a human of roughly `elo` strength.
 * ponytail: rough calibration (random-blunder rate + softmax over Stockfish multipv); tune numbers if bots feel off.
 */
export async function botMove(fen, elo, avoid = []) {
  const legal = new Chess(fen).moves({ verbose: true });
  const blunderRate = Math.max(0, 0.18 - (elo - 400) * 0.00016);
  if (Math.random() < blunderRate) {
    const m = legal[Math.floor(Math.random() * legal.length)];
    const u = m.from + m.to + (m.promotion || '');
    if (!avoid.includes(u)) return u;
  }
  const depth = Math.max(1, Math.min(12, Math.round(1 + (elo - 400) / 120)));
  const all = await analyse(fen, { depth, multipv: Math.min(6, legal.length) });
  const lines = all.filter((l) => !avoid.includes(l.move)).length ? all.filter((l) => !avoid.includes(l.move)) : all;
  const temp = Math.max(6, 300 * Math.exp(-(elo - 400) / 280));
  const best = lines[0].score;
  const w = lines.map((l) => Math.exp(-(best - l.score) / temp));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lines.length; i++) if ((r -= w[i]) <= 0) return lines[i].move;
  return lines[0].move;
}
