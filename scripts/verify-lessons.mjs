// Engine check of lesson "try" positions: every listed answer must be (near-)best, and the best move must be listed.
// Run: node scripts/verify-lessons.mjs   (slow: Stockfish depth 16 per position)
import { Chess } from 'chess.js';
import { analyse, quit } from './sf.mjs';
import { LESSON_STEPS } from '../src/data/lessonSteps.js';

let bad = 0;
for (const [id, { tries }] of Object.entries(LESSON_STEPS)) {
  for (const [n, t] of tries.entries()) {
    const c = new Chess(t.fen);
    const lines = await analyse(t.fen, { depth: 16, multipv: 6 });
    const san = (u) => new Chess(t.fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;
    const top = lines.map((l) => `${san(l.move)} ${l.score}`).join(', ');
    let ok = true;
    if (t.moves) {
      const best = lines[0];
      ok = t.moves.includes(san(best.move)) || !!t.else;
      for (const m of t.moves) { // score each listed answer directly; in won positions any clearly winning move is fine
        const g = new Chess(t.fen); g.move(m);
        const sc = g.isCheckmate() ? 100000 : -(await analyse(g.fen(), { depth: 14, multipv: 1 }))[0].score;
        const tol = best.score > 400 ? best.score - 300 : 150;
        if (best.score - sc > tol) { ok = false; console.log('   weak:', m, sc); }
      }
    } else if (t.mate) ok = c.moves().some((m) => { const g = new Chess(t.fen); g.move(m); return g.isCheckmate(); });
    if (!ok) bad++;
    console.log(`${ok ? 'ok ' : 'BAD'} ${id}#${n}: ${t.moves?.join('/') || (t.mate ? 'mate' : 'safe')}  | engine: ${top}`);
  }
}
quit();
process.exit(bad ? 1 : 0);
