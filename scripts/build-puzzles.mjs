// Streams the Lichess puzzle DB (CC0) and keeps a small rating-bucketed sample per theme.
// Usage: node scripts/build-puzzles.mjs   -> writes src/data/puzzles.json
import { Decompress } from 'fzstd';
import { writeFileSync } from 'node:fs';

const DB_URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const THEMES = ['mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'hangingPiece', 'backRankMate', 'discoveredAttack', 'doubleCheck', 'trappedPiece', 'deflection', 'attraction', 'sacrifice', 'promotion', 'defensiveMove', 'opening', 'endgame'];
const BUCKETS = [[400, 700], [700, 1000], [1000, 1300], [1300, 1600], [1600, 1900], [1900, 2200]];
const PER_BUCKET = 28;
const MAX_ROWS = 3_500_000; // stop scanning here even if a rare theme+band is not full

const want = Object.fromEntries(THEMES.map(t => [t, BUCKETS.map(() => [])]));
const done = () => THEMES.every(t => want[t].every(b => b.length >= PER_BUCKET));
const taken = new Set();

let rest = '', rows = 0, finished = false;
const ac = new AbortController();

function onLine(line) {
  // PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
  const [id, fen, moves, rating, , pop, plays, themes] = line.split(',');
  const r = +rating;
  if (!(r >= 400 && r < 2200) || +pop < 85 || +plays < 300) return;
  const ts = themes.split(' ');
  for (const t of THEMES) {
    if (!ts.includes(t)) continue;
    const bi = BUCKETS.findIndex(([lo, hi]) => r >= lo && r < hi);
    const b = want[t][bi];
    if (b.length < PER_BUCKET && !taken.has(id)) {
      b.push({ id, fen, moves: moves.split(' '), rating: r, themes: ts.filter(x => THEMES.includes(x)) });
      taken.add(id);
      return;
    }
  }
}

const dec = new Decompress((chunk) => {
  if (finished) return;
  const text = rest + Buffer.from(chunk).toString('utf8');
  const lines = text.split('\n');
  rest = lines.pop();
  for (const l of lines) {
    if (rows++ === 0 && l.startsWith('PuzzleId')) continue;
    if (l) onLine(l);
  }
  if (done() || rows > MAX_ROWS) { finished = true; ac.abort(); }
});

const res = await fetch(DB_URL, { signal: ac.signal });
try {
  for await (const chunk of res.body) {
    dec.push(new Uint8Array(chunk));
    if (finished) break;
  }
} catch (e) { if (!finished) throw e; }

const out = [];
for (const t of THEMES) for (const b of want[t]) out.push(...b);
writeFileSync(new URL('../src/data/puzzles.json', import.meta.url), JSON.stringify(out));
console.log(`scanned ${rows} rows, kept ${out.length} puzzles`);
for (const t of THEMES) console.log(t, want[t].map(b => b.length).join('/'));
