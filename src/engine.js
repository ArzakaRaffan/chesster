// Stockfish 19 (lite, single-thread WASM) in a Web Worker, plus a human-like bot on top of it.
import { Chess } from 'chess.js';

const worker = new Worker(`${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`);
let listener = null;
let broken = null; // set when the worker dies (no WASM, file missing): every job then rejects instead of hanging
worker.onmessage = (e) => listener?.(String(e.data));
worker.onerror = () => { broken = new Error('engine failed'); listener?.(null); };
const send = (cmd) => worker.postMessage(cmd);
const until = (prefix, onLine) => new Promise((resolve, reject) => {
  if (broken) { reject(broken); return; }
  listener = (line) => {
    if (line === null) { listener = null; reject(broken); return; }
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
 * mate is folded into score as ±100000. `only`: restrict the search to these UCI moves.
 */
export function analyse(fen, { depth = 12, multipv = 1, movetime = 0, only = [] } = {}) {
  const job = chain.then(() => search(fen, depth, multipv, movetime, only));
  chain = job.catch(() => {});
  return job;
}

async function search(fen, depth, multipv, movetime, only) {
  const lines = [];
  send(`setoption name MultiPV value ${multipv}`);
  send(`position fen ${fen}`);
  const done = until('bestmove', (line) => {
    // bound lines come from a failed aspiration window: the score is only a limit, not an eval
    if (!line.startsWith('info') || !line.includes(' pv ') || / (lower|upper)bound/.test(line)) return;
    const sc = line.match(/ score (cp|mate) (-?\d+)/);
    if (!sc) return;
    const i = +(line.match(/ multipv (\d+)/)?.[1] || 1) - 1;
    const pv = line.split(' pv ')[1].trim().split(' ');
    const v = +sc[2];
    const score = sc[1] === 'cp' ? v : v > 0 ? 100000 - v : -100000 - v;
    lines[i] = { move: pv[0], pv, [sc[1]]: v, score };
  });
  send(`go depth ${depth}${movetime ? ` movetime ${movetime}` : ''}${only.length ? ` searchmoves ${only.join(' ')}` : ''}`);
  await done;
  return lines.filter(Boolean);
}

/** Coach analysis settings: strong enough to catch tactics, fast enough for phones. */
export const coachAnalyse = (fen) => analyse(fen, { depth: 12, movetime: 1500 });

/** Chance per move that a bot "slips" (plays a plausible-looking but unchecked move). */
export const slipRate = (elo) => 0.14 * Math.exp(-(elo - 250) / 400);

// Style bonus (centipawns) a bot adds to moves it likes: aggro = captures/checks, pawns = pawn pushes, queen = queen moves.
const STYLE = {
  aggro: (m) => (m.captured || m.san.includes('+') ? 60 : 0),
  pawns: (m) => (m.piece === 'p' ? 50 : 0),
  queen: (m) => (m.piece === 'q' ? 70 : 0),
  solid: (m) => (m.captured ? -20 : m.piece === 'k' && !m.san.startsWith('O') ? -30 : 0) + (m.san.startsWith('O') ? 60 : 0),
};

/**
 * Pick a move like a human of roughly `elo` strength.
 * Slips: a depth-1 look (sees only the obvious), so mistakes look human (grabbing a poisoned pawn), not random.
 * ponytail: rough calibration (slip rate + softmax over Stockfish multipv); tune numbers if bots feel off.
 */
export async function botMove(fen, elo, avoid = [], style = null) {
  const legal = new Chess(fen).moves({ verbose: true });
  const byUci = new Map(legal.map((m) => [m.from + m.to + (m.promotion || ''), m]));
  const ok = (ls) => (ls.filter((l) => !avoid.includes(l.move)).length ? ls.filter((l) => !avoid.includes(l.move)) : ls);
  if (Math.random() < slipRate(elo)) {
    const shallow = ok(await analyse(fen, { depth: 1, multipv: Math.min(10, legal.length) }));
    return shallow[Math.floor(Math.random() * shallow.length)].move;
  }
  const depth = Math.max(1, Math.min(12, Math.round(1 + (elo - 400) / 120)));
  const lines = ok(await analyse(fen, { depth, multipv: Math.min(6, legal.length) }))
    .map((l) => ({ ...l, score: l.score + (STYLE[style]?.(byUci.get(l.move) || {}) || 0) }));
  lines.sort((a, b) => b.score - a.score);
  const temp = Math.max(6, 300 * Math.exp(-(elo - 400) / 280));
  const best = lines[0].score;
  const w = lines.map((l) => Math.exp(-(best - l.score) / temp));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lines.length; i++) if ((r -= w[i]) <= 0) return lines[i].move;
  return lines[0].move;
}
