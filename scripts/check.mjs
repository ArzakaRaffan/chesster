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
assert.deepEqual(hanging(new Chess(LESSONS.find((l) => l.id === 'hanging').diagram.fen), 'b'), ['e5']);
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

import { ARCHIVE, plyOf } from '../src/data/archive.js';
for (const a of ARCHIVE) {
  const c = new Chess();
  try { c.loadPgn(a.pgn); } catch (e) { assert.fail(`${a.id}: ${e.message}`); }
  const h = c.history();
  const last = a.pgn.trim().split(/\s+/).at(-1).replace(/^\d+\./, '');
  assert.equal(h.at(-1), last, `${a.id}: parsed to the end`);
  if (a.pgn.endsWith('#')) assert.ok(c.isCheckmate(), `${a.id} ends in mate`);
  for (const [label, san] of a.notes) assert.equal(h[plyOf(label)], san, `${a.id} note ${label}`);
}
console.log(`ok: ${ARCHIVE.length} archive games legal, notes aligned`);

import { LEGENDS, LEGEND_NOTE, bookMove, systemMove } from '../src/data/legends.js';
import { NAMED, isBook, openingName } from '../src/data/book.js';
const bi = (o, where) => assert.ok(o && o.id && o.en, `${where}: needs id + en`);
for (const l of LEGENDS) {
  bi(l.bio, l.id); bi(l.tag, l.id);
  for (const line of l.book || []) { const c = new Chess(); for (const s of line.split(' ')) assert.ok(c.move(s), `${l.id} book: ${line} @ ${s}`); }
  assert.ok(l.book || l.system, `${l.id}: needs a book or a system`);
}
bi(LEGEND_NOTE, 'note');
// The Cow: White's own six moves all land when Black just shuffles a knight
{
  const cow = LEGENDS.find((l) => l.id === 'cramling').system;
  const c = new Chess();
  for (let i = 0; i < 6; i++) { const m = systemMove(cow, c); assert.ok(m, `cow w ${i}`); c.move(m); c.move(i % 2 ? 'Ng8' : 'Nf6'); }
  assert.equal(systemMove(cow, c), null);
  const b = new Chess(); b.move('e4');
  assert.equal(systemMove(cow, b), 'e6');
}
// opening book
for (const [line, name] of NAMED) { const c = new Chess(); for (const s of line.split(' ')) assert.ok(c.move(s), `book ${name}: ${line} @ ${s}`); }
{
  const c = new Chess(); for (const s of 'e4 e5 Nf3 Nc6 Bb5 a6'.split(' ')) c.move(s);
  assert.equal(openingName(c), 'Ruy López: Morphy Defense');
  assert.ok(isBook(c.fen()));
  c.move('Bxc6'); c.move('dxc6'); c.move('Nxe5'); c.move('Qd4'); c.move('Nf3'); c.move('Qxe4');
  assert.ok(!isBook(c.fen()));
  const s = new Chess(); for (const m of 'e4 e5 Nf3 Nf6 Nxe5 Nc6'.split(' ')) s.move(m);
  assert.equal(openingName(s), 'Stafford Gambit');
}
console.log(`ok: ${NAMED.length} named opening lines legal, The Cow plays out`);

// curriculum, deep openings, middlegames
import { DEEP_LINES, FAMILIES } from '../src/data/openings.js';
import { MIDDLEGAMES } from '../src/data/middlegames.js';
import { UNITS, STAGES } from '../src/data/curriculum.js';
const THEME_KEYS = ['mix', 'hangingPiece', 'mateIn1', 'fork', 'pin', 'skewer', 'backRankMate', 'discoveredAttack', 'mateIn2', 'trappedPiece', 'opening', 'endgame'];
for (const l of DEEP_LINES) {
  bi(l.name, l.id); bi(l.desc, l.id);
  const c = new Chess();
  for (const m of l.moves) { assert.ok(c.move(m[0]), `${l.id} ${m[0]}`); assert.ok(m[1] && m[2], `${l.id} ${m[0]} text`); }
  assert.equal(l.moves.length % 2 === 1 ? 'white' : 'black', l.side, `${l.id}: line should end on the learner's move`);
}
const allLines = new Set([...OPENINGS, ...DEEP_LINES].map((l) => l.id));
for (const f of FAMILIES) { bi(f.name, f.id); bi(f.who, f.id); for (const id of f.lines) assert.ok(allLines.has(id), `${f.id}: ${id}`); }
for (const m of MIDDLEGAMES) {
  const c = new Chess();
  for (const s of m.setup.split(' ')) assert.ok(c.move(s), `${m.id} setup ${s}`);
  for (const k of m.key) assert.ok(c.moves().includes(k), `${m.id} key ${k}`);
  bi(m.title, m.id); bi(m.prompt, m.id); bi(m.explain, m.id); bi(m.theme, m.id);
}
const lessonIds = new Set(LESSONS.map((l) => l.id));
for (const u of UNITS) {
  assert.ok(lessonIds.has(u.lesson), `${u.id} lesson ${u.lesson}`);
  assert.ok(STAGES.some((s) => s.n === u.stage), `${u.id} stage`);
  bi(u.title, u.id); bi(u.goal, u.id);
  if (u.task.theme) assert.ok(THEME_KEYS.includes(u.task.theme) && puzzles.some((p) => u.task.theme === 'mix' || p.themes.includes(u.task.theme)), `${u.id} theme`);
  for (const id of u.task.ids || []) assert.ok(allLines.has(id) || MATE_DRILLS.some((d) => d.id === id), `${u.id} ${id}`);
}
console.log(`ok: ${UNITS.length} curriculum units, ${DEEP_LINES.length} deep lines, ${MIDDLEGAMES.length} middlegames`);
assert.equal(bookMove(['e4 e5 Nf3'], ['e4', 'e5']), 'Nf3');
assert.equal(bookMove(['e4 e5 Nf3'], ['d4']), null);
for (const l of LESSONS) { bi(l.title, l.id); bi(l.body, l.id); bi(l.tag, l.id); }
for (const o of [...OPENINGS, ...MASTER_GAMES]) { bi(o.name, o.id); for (const m of o.moves) assert.ok(m[1] && m[2], `${o.id} ${m[0]} text`); }
for (const a of ARCHIVE) { bi(a.name, a.id); bi(a.story, a.id); for (const n of a.notes) assert.ok(n[2] && n[3], `${a.id} ${n[0]} text`); }
// english coach text
import { setLang } from '../src/i18n.js';
setLang('en');
assert.match(explain(fen, 'g8f6', [{ move: 'g7g6', score: 0 }], [{ move: 'h5f7', mate: 1, score: 99999 }]).text, /mate in 1/);
setLang('id');
console.log(`ok: ${LEGENDS.length} legend books legal, ID+EN text present`);

// interactive lesson steps: legal positions, answers are legal moves, bilingual text, quiz answer in range
import { LESSON_STEPS } from '../src/data/lessonSteps.js';
let nTries = 0;
for (const [lid, st] of Object.entries(LESSON_STEPS)) {
  assert.ok(lessonIds.has(lid), `steps for unknown lesson ${lid}`);
  for (const t of st.tries) {
    const c = new Chess(t.fen);
    bi(t.ask, lid); bi(t.why, lid);
    if (t.else) bi(t.else, lid);
    assert.ok(t.moves || t.mate || t.safe, `${lid}: try needs moves, mate or safe`);
    for (const m of t.moves || []) assert.ok(c.moves().includes(m), `${lid}: ${m} legal in ${t.fen}`);
    if (t.mate) assert.ok(c.moves().some((m) => { const g = new Chess(t.fen); g.move(m); return g.isCheckmate(); }), `${lid}: has a mate`);
    nTries++;
  }
  const q = st.quiz;
  bi(q.q, lid); bi(q.why, lid); q.options.forEach((o) => bi(o, lid));
  assert.ok(q.answer >= 0 && q.answer < q.options.length, `${lid}: quiz answer`);
}
// motif names the idea
import { motif } from '../src/coach.js';
assert.equal(motif('2q3k1/8/8/5N2/8/8/8/6K1 w - - 0 1', 'f5e7').kind, 'fork');
assert.equal(motif('4k3/1q6/8/8/4N3/8/8/4R1K1 w - - 0 1', 'e4d6').kind, 'double');
assert.equal(motif('6k1/5ppp/8/8/8/8/1q3PPP/4R1K1 w - - 0 1', 'e1e8').kind, 'mate');
console.log(`ok: ${nTries} lesson tries, ${Object.keys(LESSON_STEPS).length} quizzes, motif names fork/double/mate`);
