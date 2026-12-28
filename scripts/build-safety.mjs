// Positions for the "What do they want?" unit: real games one move before a blunder.
// Each move is scored once here, so the browser grades instantly and the same way every time.
// Usage: node scripts/build-safety.mjs   -> writes src/data/safety.json
import { writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { analyse, quit } from './sf.mjs';
import { winChance } from '../src/coach.js';
import PUZZLES from '../src/data/puzzles.json' with { type: 'json' };

const DEPTH = 12; // same depth the coach uses during games
const SAFE = 0.2; // win-chance drop below this is fine; from 0.2 the coach calls it a mistake
const BLUNDER = 0.3; // the real move must be a clear blunder, or the lesson is muddy
const LOST = -0.3; // skip positions that were already bad before the blunder
const MAX_SAFE_SHARE = 0.5; // at least half the moves must lose something, so there is a real threat to see

const out = [];
const pool = PUZZLES.filter((p) => p.rating < 1100 && p.moves.length <= 4);
for (const [n, p] of pool.entries()) {
  if (n % 50 === 0) console.log(`${n}/${pool.length} kept ${out.length}`);
  const legal = new Chess(p.fen).moves().length;
  const lines = await analyse(p.fen, { depth: DEPTH, multipv: Math.min(legal, 256) });
  if (lines.length < legal) continue; // a mate cut the search short: not every move got a score
  const top = winChance(lines[0].score);
  if (top < LOST) continue;
  const drop = (l) => top - winChance(l.score);
  const real = lines.find((l) => l.move === p.moves[0]);
  if (!real || drop(real) < BLUNDER) continue;
  const safe = lines.filter((l) => drop(l) < SAFE).map((l) => l.move);
  if (safe.length / legal > MAX_SAFE_SHARE) continue;
  // the engine's reply to every losing move, to show what it walks into
  const reply = Object.fromEntries(lines.filter((l) => drop(l) >= SAFE && l.pv[1]).map((l) => [l.move, l.pv[1]]));
  out.push({ id: p.id, fen: p.fen, rating: p.rating, blunder: p.moves[0], punish: p.moves[1], safe, reply });
}
quit();
writeFileSync(new URL('../src/data/safety.json', import.meta.url), JSON.stringify(out));
console.log(`kept ${out.length} of ${pool.length}`);
