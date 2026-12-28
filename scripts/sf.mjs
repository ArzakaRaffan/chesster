// Node-side Stockfish for verifying content: `analyse(fen, { depth, multipv })` -> [{ move, pv, score }] (side-to-move POV).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../node_modules/stockfish/bin/stockfish-19-lite-single.js', import.meta.url));
let proc = null, buf = '', waiters = [];
function start() {
  proc = spawn(process.execPath, [bin], { stdio: ['pipe', 'pipe', 'inherit'] });
  proc.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); waiters.forEach((w) => w(line)); }
  });
}
const send = (c) => proc.stdin.write(`${c}\n`);
const until = (prefix, onLine) => new Promise((res) => {
  const w = (line) => { onLine?.(line); if (line.startsWith(prefix)) { waiters = waiters.filter((x) => x !== w); res(line); } };
  waiters.push(w);
});

export async function analyse(fen, { depth = 18, multipv = 3 } = {}) {
  if (!proc) { start(); const ok = until('uciok'); send('uci'); await ok; }
  const lines = [];
  send(`setoption name MultiPV value ${multipv}`);
  send(`position fen ${fen}`);
  const done = until('bestmove', (line) => {
    const sc = line.match(/ multipv (\d+) .*score (cp|mate) (-?\d+).* pv (.+)$/);
    if (!sc || !line.includes(` depth ${depth} `)) return;
    const v = +sc[3];
    const pv = sc[4].split(' ');
    lines[+sc[1] - 1] = { move: pv[0], pv, score: sc[2] === 'cp' ? v : v > 0 ? 100000 - v : -100000 - v };
  });
  send(`go depth ${depth}`);
  await done;
  return lines.filter(Boolean);
}
export const quit = () => proc?.kill();
