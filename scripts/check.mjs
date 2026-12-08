// Self-check: content is legal chess + coach heuristics behave. Run: npm run check
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { LESSONS, OPENINGS, MATE_DRILLS } from '../src/data/content.js';
import { classify, explain, hanging, openingTip, winChance } from '../src/coach.js';

for (const l of LESSONS) for (const d of [l.diagram, l.diagram2].filter(Boolean)) new Chess(d.fen);
for (const o of OPENINGS) {
  const c = new Chess();
  for (const [san] of o.moves) assert.ok(c.move(san), `${o.id}: ${san}`);
}
for (const d of MATE_DRILLS) new Chess(d.fen);

const puzzles = JSON.parse(readFileSync(new URL('../src/data/puzzles.json', import.meta.url)));
for (const p of puzzles) {
  const c = new Chess(p.fen);
  for (const u of p.moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
}

// coach
assert.deepEqual(hanging(new Chess(LESSONS[0].diagram.fen), 'b'), ['e5']);
assert.equal(classify(0.35), 'blunder');
assert.equal(classify(0.05), 'good');
assert.ok(winChance(100000) > 0.99 && winChance(0) === 0);
// 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6?? (scholar position) -> engine-like lines: white mates with Qxf7
const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
const ex = explain(fen, 'g8f6', [{ move: 'g7g6', score: 0 }], [{ move: 'h5f7', mate: 1, score: 99999 }]);
assert.match(ex.text, /skakmat dalam 1/);
assert.match(ex.text, /g6/);
const g = new Chess();
g.move('e4'); g.move('e5');
const qmv = g.move('Qh5');
assert.match(openingTip(g, qmv, new Set()), /Ratu keluar/);

console.log(`ok: ${LESSONS.length} lessons, ${OPENINGS.length} openings, ${MATE_DRILLS.length} drills, ${puzzles.length} puzzles`);
import { MASTER_GAMES } from '../src/data/content.js';
for (const o of MASTER_GAMES) {
  const c = new Chess();
  for (const [san] of o.moves) assert.ok(c.move(san), `${o.id}: ${san}`);
  assert.ok(c.isCheckmate(), `${o.id} ends in mate`);
}
console.log(`ok: ${MASTER_GAMES.length} master games end in mate`);
