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

// safety positions: stored moves are legal, the real blunder is not counted safe, the marked threat is an enemy piece
const safety = JSON.parse(readFileSync(new URL('../src/data/safety.json', import.meta.url)));
const after = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return c.fen(); };
for (const s of safety) {
  assert.ok(s.safe.length && !s.safe.includes(s.blunder), `${s.id} safe set`);
  for (const u of s.safe) after(s.fen, u);
  after(after(s.fen, s.blunder), s.punish);
  for (const [u, r] of Object.entries(s.reply)) after(after(s.fen, u), r);
  const c = new Chess(s.fen);
  assert.notEqual(c.get(s.punish.slice(0, 2))?.color ?? c.turn(), c.turn(), `${s.id} threat piece`);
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

console.log(`ok: ${LESSONS.length} lessons, ${OPENINGS.length} openings, ${MATE_DRILLS.length} drills, ${puzzles.length} puzzles, ${safety.length} safety positions`);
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

// party variants: chessops rules wrapped in VariantGame, and the variant bot
import { VARIANTS, VariantGame, legalMoves, start960, positionOf } from '../src/variants.js';
import { bestMove } from '../src/varbot.js';
const playAll = (id, ucis, fen) => { const g = new VariantGame(id, fen); for (const u of ucis) assert.ok(g.play(u), `${id}: ${u}`); return g; };
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (const v of VARIANTS) {
  const g = new VariantGame(v.id);
  assert.ok(legalMoves(g.pos).length > 0, `${v.id}: has moves`);
  for (const k of ['how', 'name', 'tag', 'learn']) [].concat(v[k]).forEach((t) => bi(t, `${v.id}.${k}`));
  for (const level of ['easy', 'medium']) assert.ok(g.legal(bestMove({ variant: v.id, fen: g.fen(), level, rand })), `${v.id}: ${level} bot plays legal`);
}
assert.deepEqual(playAll('threeCheck', ['e2e4', 'e7e5', 'f1c4', 'd7d6', 'c4f7', 'e8f7', 'd1h5', 'g7g6', 'h5f5']).result, { winner: 'white', reason: 'checks' });
assert.equal(playAll('threeCheck', ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5']).play('e1g1'), 'O-O', 'king-two-squares castling is accepted');
assert.deepEqual(playAll('koth', ['e3d4'], '8/8/8/8/8/4K3/8/k7 w - - 0 1').result, { winner: 'white', reason: 'hill' });
assert.equal(playAll('koth', ['e2e4', 'e7e5', 'e1e2', 'e8e7', 'e2e3', 'e7e6']).play('e3d4'), null, 'cannot step onto an attacked hill square');
assert.deepEqual(playAll('pawnWars', ['b7b8q'], '4k3/1P6/8/8/8/8/8/4K3 w - - 0 1').result, { winner: 'white', reason: 'promote' });
const boom = playAll('atomic', ['e2e4', 'e7e5', 'g1f3', 'd7d6', 'f3e5']);
assert.ok(!boom.pos.board.has(36) && boom.pos.board.knight.size() === 3, 'atomic: capturing knight explodes with its victim');
const anti = playAll('antichess', ['e2e4', 'd7d5']);
assert.deepEqual(legalMoves(anti.pos).map((m) => `${m.from}-${m.to}`), ['28-35'], 'antichess: capture is forced');
const zh = playAll('crazyhouse', ['e2e4', 'd7d5', 'e4d5', 'd8d5']);
assert.equal(zh.legal('P@d8'), null, 'crazyhouse: no pawn drops on the last rank');
assert.equal(zh.play('P@c4'), 'P@c4');
assert.equal(zh.legal('N@f3'), null, 'crazyhouse: empty pocket');
assert.deepEqual(playAll('crazyhouse', ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8']).result, { winner: undefined, reason: 'repetition' });
for (let i = 0; i < 200; i++) {
  const fen = start960(rand);
  const back = fen.split('/')[0];
  const [b1, b2] = [...back].flatMap((p, j) => (p === 'b' ? [j] : []));
  assert.ok((b1 + b2) % 2 === 1, `960 bishops on both colours: ${fen}`);
  assert.ok(back.indexOf('r') < back.indexOf('k') && back.indexOf('k') < back.lastIndexOf('r'), `960 king between rooks: ${fen}`);
  positionOf('chess960', fen);
}
assert.equal(playAll('koth', [bestMove({ variant: 'koth', fen: '8/8/8/8/8/4K3/8/k7 w - - 0 1', level: 'medium', rand })], '8/8/8/8/8/4K3/8/k7 w - - 0 1').result?.reason, 'hill', 'bot takes a winning move');
console.log(`ok: ${VARIANTS.length} party variants, rules + bot checked`);

// Fog of War: no check, the king can be taken. Bughouse: captures cross boards, a blockable check is no mate.
import { fogView } from '../src/variants.js';
import { Bughouse, bugMated } from '../src/bughouse.js';
const fog = playAll('fog', ['e2e4', 'f7f6', 'd1h5']);
assert.equal(fog.play('a7a6'), 'a6', 'fog: you may ignore a check you cannot see');
assert.deepEqual([fog.play('h5e8'), fog.result], ['Qxe8#', { winner: 'white', reason: 'king' }]);
assert.equal(playAll('fog', ['e1e2'], '4k3/8/8/8/8/8/8/2n1K3 w - - 0 1').result, null, 'fog: king + knight vs king is no draw, the king can be taken');
assert.equal(fogView(playAll('fog', ['e2e4']).pos, 'black').fen.split(' ')[0], 'rnbqkbnr/pppppppp/8/8/8/8/8/8', 'fog: black sees none of white');
const bug = new Bughouse();
for (const uci of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) assert.ok(bug.play(0, uci), uci);
assert.deepEqual([bug.result, bug.stuck(0), bug.boards[0].sans.at(-1)], [null, true, 'Qh4+'], 'bughouse: blockable check means wait, not mate');
for (const uci of ['e2e4', 'd7d5', 'b1c3', 'd5e4']) assert.ok(bug.play(1, uci), uci);
assert.deepEqual([bug.boards[0].pos.pockets.white.pawn, bug.boards[1].pos.pockets.black.pawn], [1, 0], 'bughouse: the taken pawn goes to the partner');
assert.deepEqual([bug.stuck(0), bug.play(0, 'P@g3')], [false, 'P@g3']);
assert.equal(bugMated(positionOf('crazyhouse', 'r5rk/5Npp/8/8/8/8/8/6K1[] b - - 0 1')), true, 'bughouse: knight mate cannot be blocked');
assert.equal(bugMated(positionOf('crazyhouse', 'R6k/5ppp/8/8/8/8/8/6K1[] b - - 0 1')), false, 'bughouse: back-rank check with a gap waits for a drop');
bug.lose(1, 'black', 'resign');
assert.deepEqual([bug.result.winner, bug.play(0, 'e8e7')], [1, null], 'bughouse: resigning on board 1 as black loses for team 0');
console.log('ok: fog of war + bughouse rules');

// game review grading: labels, missed mates, accuracy weighting, and the material line in explanations
import { judge, missedMate, moveAcc, gameAcc, volatility, terminal } from '../src/grading.js';
import { lineAfter } from '../src/coach.js';
const historyOf = (ucis) => { const c = new Chess(); for (const u of ucis) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return { c, H: c.history({ verbose: true }) }; };
const ev = (s, m) => ({ s, m, pv: [] });
const opening = [ev([30, 25], ['e2e4', 'd2d4']), ev([-30], ['e7e5']), ev([30], ['g1f3']), ev([-30], ['g8f6']), ev([20], ['g1f3']), ev([-20, -25], ['g7g6', 'd8e7'])];
{
  const { c, H } = historyOf(['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7']);
  const { R } = judge(H, [...opening, ev([99999, 300], ['h5f7', 'c4f7']), terminal(c)]);
  assert.equal(R[5].k, 'blunder', 'Nf6 allows mate');
  assert.equal(R[6].k, 'best', 'the mate itself');
  assert.equal(R[6].acc, 100);
}
{
  const { H } = historyOf(['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'd2d3']);
  const { R } = judge(H, [...opening, ev([99999, 300], ['h5f7', 'c4f7']), ev([-1500], ['e8e7'])]);
  assert.deepEqual([R[6].k, R[6].why], ['miss', 'mate'], 'still winning, but mate in 1 was there');
}
{
  const c = new Chess('4k3/8/8/8/8/8/2n5/R3K3 b - - 0 1');
  c.move('Nxa1');
  assert.equal(judge(c.history({ verbose: true }), [ev([500, -50], ['c2a1', 'c2e3']), ev([-500], ['e1d2'])]).R[0].k, 'best', 'grabbing a hanging rook is not "great"');
}
assert.equal(missedMate(99999, 100000), false, 'delivering mate is not missing it');
assert.equal(missedMate(99997, 99995), false, 'a slower mate still mates');
assert.equal(missedMate(99999, 900), true);
assert.equal(moveAcc(150, 150), 100);
assert.ok(moveAcc(150, 150) > moveAcc(150, -150) && moveAcc(150, -150) > moveAcc(150, -900), 'accuracy falls with the drop');
const w = volatility([20, 20, 30, -400, -380, 600, 590]);
assert.equal(w.length, 6);
assert.ok(w.every((x) => x >= 0.5 && x <= 12));
assert.ok(gameAcc([{ acc: 100, w: 12 }, { acc: 50, w: 0.5 }]) > gameAcc([{ acc: 100, w: 0.5 }, { acc: 50, w: 12 }]), 'swingy moments weigh more');
assert.ok(gameAcc([{ acc: 100, w: 1 }, { acc: 100, w: 1 }, { acc: 5, w: 1 }]) < 60, 'one blunder still hurts the game score');
assert.equal(gameAcc([]), null);
// Nxe5?? dxe5: the knight goes for a pawn, two points down once the trades stop
const lost = lineAfter('4k3/8/3p4/4p3/8/5N2/8/4K3 w - - 0 1', 'f3e5', ['d6e5', 'e1e2', 'e8e7', 'e2e3']);
assert.deepEqual(lost, { sans: ['dxe5', 'Ke2', 'Ke7'], net: -2 });
setLang('en');
const why = explain('4k3/8/3p4/4p3/8/5N2/8/4K3 w - - 0 1', 'f3e5', [{ move: 'e1e2', score: 0 }], [{ move: 'd6e5', score: 200, pv: ['d6e5', 'e1e2', 'e8e7'] }]);
assert.equal(why.kind, 'capture');
assert.match(why.text, /dxe5 Ke2 Ke7<\/b>, and you end up <b>2<\/b> pawns/);
// Bxf6 gxf6 is a fair trade: the reply is not sold as "your bishop can be taken"
const trade = explain('4k3/6p1/5n2/8/8/8/1B6/4K3 w - - 0 1', 'b2f6', [{ move: 'e1e2', score: 0 }], [{ move: 'g7f6', score: 30, pv: ['g7f6', 'e1e2', 'e8e7'] }]);
assert.equal(trade.kind, 'reply');
assert.doesNotMatch(trade.text, /can be taken|material down/);
setLang('id');
console.log('ok: review grading (labels, missed mate, weighted accuracy, material lines)');

// Glicko-1, reference numbers worked out separately (python, same formulas from Glickman's paper)
import { rate, aged, shown } from '../src/glicko.js';
assert.deepEqual(rate({ r: 1500, rd: 350 }, 1500, 350, 1), { r: 1662, rd: 290 });
assert.deepEqual(rate({ r: 1500, rd: 350 }, 1500, 350, 0), { r: 1338, rd: 290 });
assert.deepEqual(rate({ r: 1500, rd: 50 }, 1500, 50, 1), { r: 1507, rd: 50 }, 'a settled rating barely moves');
assert.deepEqual(rate({ r: 800, rd: 350 }, 1200, 50, 1), { r: 1273, rd: 303 });
assert.equal(rate({ r: 150, rd: 350 }, 150, 350, 0).r, 100, 'floor at 100');
assert.equal(rate({ r: 1500, rd: 30 }, 1500, 50, 0.5).rd, 30, 'rd never below 30');
assert.equal(aged(50, 365), 350);
assert.ok(aged(50, 30) > 50 && aged(50, 30) < 120 && aged(80, -1) === 80);
assert.equal(shown(900, 200), '900?');
assert.equal(shown(900, 110), '900');
console.log('ok: glicko ratings');

// four-player chess (Chaturaji layout)
import { newGame, moves, play, resign, botMove, clone, sqName, kingSq, attacked, QUIET_LIMIT, ROUNDS } from '../src/four.js';
{
  const g = newGame();
  const at = (n) => g.board[n.charCodeAt(0) - 97 + 8 * (+n[1] - 1)];
  // the pinwheel: each army sits in its own corner, kings on d1, a5, e8, h4
  assert.deepEqual(['d1', 'a5', 'e8', 'h4'].map((n) => [at(n).o, at(n).t]), [[0, 'k'], [1, 'k'], [2, 'k'], [3, 'k']]);
  assert.deepEqual(['a2', 'b8', 'h7', 'g1'].map((n) => [at(n).o, at(n).t]), [[0, 'p'], [1, 'p'], [2, 'p'], [3, 'p']]);
  assert.equal(g.board.filter(Boolean).length, 32);
  const names = (seat) => moves(g, seat).map((m) => sqName(m.from) + sqName(m.to)).sort();
  // pawns step one square in their own direction (no double step); knights jump
  assert.deepEqual(names(0), ['a2a3', 'b1a3', 'b1c3', 'b2b3', 'c2c3', 'd1e1', 'd1e2', 'd2d3'].sort());
  assert.deepEqual(names(1), ['a5a4', 'a5b4', 'a7c6', 'a7c8', 'b5c5', 'b6c6', 'b7c7', 'b8c8'].sort());
  // turns go clockwise: south, west, north, east
  const seen = [];
  for (let i = 0; i < 4; i++) { seen.push(g.turn); play(g, moves(g)[0]); }
  assert.deepEqual(seen, [0, 1, 2, 3]);
  assert.equal(g.turn, 0);
  // resigning takes your army off and passes the turn on
  resign(g);
  assert.deepEqual([g.alive, g.turn, g.board.filter((p) => p?.o === 0).length, g.over], [[false, true, true, true], 1, 0, null]);
}
{
  // taking a king knocks that seat out and clears its army; last king standing wins
  const g = newGame();
  g.board.fill(null);
  const put = (n, o, t) => { g.board[n.charCodeAt(0) - 97 + 8 * (+n[1] - 1)] = { o, t }; };
  put('a1', 0, 'k'); put('d4', 0, 'r'); put('d8', 1, 'k'); put('h8', 1, 'p'); put('h1', 2, 'k'); put('f6', 3, 'k');
  assert.ok(attacked(g, kingSq(g, 1), 1), 'the rook eyes the west king');
  play(g, moves(g).find((m) => sqName(m.to) === 'd8'));
  assert.deepEqual([g.alive, g.score[0], g.board.filter((p) => p?.o === 1).length], [[true, false, true, true], 5, 0]);
  assert.equal(g.turn, 2, 'the knocked-out seat is skipped');
  assert.equal(g.over, null);
  // a pawn on its last row becomes a queen: seat 2 moves down
  put('c2', 2, 'p');
  play(g, moves(g).find((m) => sqName(m.from) === 'c2'));
  assert.equal(g.board[2].t, 'q');
}
{
  // teams: partners can't take each other, and the game ends when one team has no king left
  const g = newGame({ teams: true });
  g.board.fill(null);
  const put = (n, o, t) => { g.board[n.charCodeAt(0) - 97 + 8 * (+n[1] - 1)] = { o, t }; };
  put('a1', 0, 'k'); put('a8', 0, 'r'); put('c8', 2, 'k'); put('a5', 1, 'k'); put('h4', 3, 'k');
  assert.ok(!moves(g).some((m) => sqName(m.to) === 'c8'), 'no taking your partner');
  play(g, moves(g).find((m) => sqName(m.to) === 'a5'));
  assert.equal(g.over, null);
  g.alive[3] = false; g.board[31] = null; g.turn = 0;
  play(g, moves(g).find((m) => sqName(m.to) === 'a7'));
  assert.equal(g.over?.winner, 0, 'team 0 wins once team 1 is out');
}
{
  // the bot takes a free king, and a whole game of bots always ends
  const g = newGame();
  g.board.fill(null);
  const put = (n, o, t) => { g.board[n.charCodeAt(0) - 97 + 8 * (+n[1] - 1)] = { o, t }; };
  put('a1', 0, 'k'); put('e4', 0, 'n'); put('d6', 1, 'k'); put('b8', 1, 'q'); put('h8', 2, 'k'); put('h1', 3, 'k');
  assert.equal(sqName(botMove(g, 'hard').to), 'd6');
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const level of ['easy', 'medium', 'hard']) {
    const h = newGame({ teams: level === 'medium' });
    while (!h.over && h.ply < 2000) play(h, botMove(clone(h), level, rnd));
    assert.ok(h.over, `${level} bots finish a game`);
    assert.ok(h.over.why !== 'points' || h.quiet >= QUIET_LIMIT || h.ply === ROUNDS * 4, 'points only after a quiet spell or the last round');
  }
}
{
  // online a player can resign out of turn: their army goes, the turn stays where it was
  const g = newGame();
  play(g, moves(g)[0]);
  resign(g, 3);
  assert.deepEqual([g.turn, g.ply, g.alive[3], g.board.some((p) => p?.o === 3)], [1, 1, false, false]);
}
console.log('ok: four-player chess (layout, clockwise turns, king capture, promotion, teams, bot, resign)');

// the idea of a move: the bot's own line and the first step of a hint
import { moveIdea, botLine, hintNudge } from '../src/coach.js';
{
  const fenAfter = (sans) => { const c = new Chess(); sans.forEach((s) => c.move(s)); return c.fen(); };
  const idea = (fen, uci) => { const i = moveIdea(fen, uci); return i.piece ? `${i.kind}:${i.piece}` : i.kind; };
  const START = new Chess().fen();
  assert.equal(idea(START, 'e2e4'), 'center');
  assert.equal(idea(START, 'g1f3'), 'develop:n');
  assert.equal(idea(fenAfter(['e4', 'e5']), 'd1h5'), 'queen', 'an early queen sortie, not a pawn "pin"');
  assert.equal(idea(fenAfter(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']), 'e1g1'), 'castle');
  assert.equal(idea(fenAfter(['d4', 'Nf6', 'c4', 'e6', 'Nc3']), 'f8b4'), 'pin:n', 'Nimzo-Indian: Bb4 pins the knight');
  assert.equal(idea(fenAfter(['e4', 'e5', 'Nf3', 'Nc6']), 'f1b5'), 'threat:n', 'Ruy Lopez: Bb5 hits the knight');
  assert.equal(idea('2r1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5d6'), 'fork');
  assert.equal(idea('4k3/p7/8/4P3/8/8/8/4K3 w - - 0 1', 'e5e6'), 'passed');
  assert.equal(idea('4k3/8/8/8/4p3/5N2/8/4K3 w - - 0 1', 'f3d4'), 'rescue:n');
  assert.equal(idea('4k3/4r3/8/8/8/8/8/4K3 w - - 0 1', 'e1d1'), 'escape');
  assert.equal(idea(fenAfter(['f3', 'e5', 'g4']), 'd8h4'), 'mate');
  assert.equal(idea(fenAfter(['e4', 'd5']), 'e4d5'), 'capture:p');
  setLang('id');
  assert.equal(botLine(fenAfter(['d4', 'Nf6', 'c4', 'e6', 'Nc3']), 'f8b4'), 'Aku nge-pin kudamu. Susah gerak, kan?');
  assert.equal(botLine(fenAfter(['e4', 'd5']), 'e4d5'), 'Aku ambil pionmu.');
  assert.equal(botLine(fenAfter(['e4', 'e5']), 'a2a3'), 'Langkah tenang, nyiapin rencana.', 'every move gets a line');
  assert.match(hintNudge('2r1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5d6'), /garpu/);
  assert.doesNotMatch(hintNudge('2r1k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5d6'), /d6|Nd6/, 'the nudge never gives the move away');
}
console.log('ok: move ideas (bot plan lines, hint nudges)');

// the kinds of slips in imported games (src/mistakes.js)
import { slipKind } from '../src/grading.js';
{
  const kindOf = (sans, best, after) => {
    const c = new Chess();
    sans.forEach((s) => c.move(s));
    return slipKind(c.history({ verbose: true }).at(-1), [{ score: 50, pv: [best.move], ...best }], [{ score: 50, ...after }]);
  };
  assert.equal(kindOf(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6'], { move: 'd8e7' }, { move: 'h5f7', mate: 1, score: 99999, pv: ['h5f7'] }), 'mated');
  assert.equal(kindOf(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'd3'], { move: 'h5f7', mate: 1, score: 99999 }, { move: 'f6h5', pv: ['f6h5'] }), 'missedMate');
  assert.equal(kindOf(['e4', 'e5', 'Qh5', 'Nc6', 'Qg5'], { move: 'h5d1' }, { move: 'd8g5', pv: ['d8g5'] }), 'gave');
  assert.equal(kindOf(['e4', 'e5', 'a3'], { move: 'g1f3' }, { move: 'g8f6', pv: ['g8f6'] }), 'quiet');
  assert.equal(kindOf(['e4', 'd5', 'a3', 'Bh3', 'a4'], { move: 'g1h3', pv: ['g1h3', 'd5e4', 'b1c3', 'g8f6'] }, { move: 'g8f6', pv: ['g8f6'] }), 'missedPiece');
  // Noah's Ark trap: nothing hangs after Qxd4, but the pawns win the bishop
  const ark = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'd6', 'd4', 'b5', 'Bb3', 'Nxd4', 'Nxd4', 'exd4', 'Qxd4'];
  assert.equal(kindOf(ark, { move: 'c2c3' }, { move: 'c7c5', pv: ['c7c5', 'd4d5', 'c8e6', 'd5c6', 'e6d7', 'c6d5', 'c5c4', 'b3c4', 'b5c4', 'e1g1', 'g8f6'] }), 'tactic');
}
console.log('ok: kinds of slips in imported games');
