// Four-player chess on one 8x8 board, laid out like the old Indian game Chaturaji: four small armies
// (king, rook, knight, bishop, four pawns) in a pinwheel, one per corner, moving clockwise.
// No check: a king can be taken, and a player whose king is taken is out (their pieces leave the board).
// Free-for-all: last king standing. Teams: seats 0+2 against 1+3.
// Pure rules (no DOM) so scripts/check.mjs can test them.

export const SEATS = 4;
export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 5 };
// a game where nobody takes anything for this many plies (about 12 rounds) ends on points,
// and so does any game after ROUNDS rounds (a party game should fit in a sitting)
export const QUIET_LIMIT = 48;
export const ROUNDS = 30;

const sq = (f, r) => r * 8 + f;
export const fileOf = (s) => s % 8;
export const rankOf = (s) => Math.floor(s / 8);
export const sqName = (s) => 'abcdefgh'[fileOf(s)] + (rankOf(s) + 1);
// a quarter turn clockwise (rank 8 at the top): seat 0's corner becomes seat 1's, and so on
const turnSq = (s, k) => { let f = fileOf(s), r = rankOf(s); for (let i = 0; i < k; i++) [f, r] = [r, 7 - f]; return sq(f, r); };
const turnDir = ([df, dr], k) => { for (let i = 0; i < k; i++) [df, dr] = [dr, -df]; return [df, dr]; };

// seat 0 (south) sits at a1..d2 and moves up; the others are the same army turned 90, 180 and 270 degrees
const HOME = [[sq(0, 0), 'r'], [sq(1, 0), 'n'], [sq(2, 0), 'b'], [sq(3, 0), 'k'], [sq(0, 1), 'p'], [sq(1, 1), 'p'], [sq(2, 1), 'p'], [sq(3, 1), 'p']];
export const FORWARD = [0, 1, 2, 3].map((k) => turnDir([0, 1], k));

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const ROOK = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const BISHOP = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

export function newGame({ teams = false } = {}) {
  const board = Array(64).fill(null);
  for (let seat = 0; seat < SEATS; seat++) for (const [s, t] of HOME) board[turnSq(s, seat)] = { o: seat, t };
  return { board, turn: 0, alive: [true, true, true, true], score: [0, 0, 0, 0], teams, quiet: 0, ply: 0, last: null, over: null };
}

export const teamOf = (g, seat) => (g.teams ? seat % 2 : seat);
const foes = (g, a, b) => teamOf(g, a) !== teamOf(g, b);
const step = (s, [df, dr]) => { const f = fileOf(s) + df, r = rankOf(s) + dr; return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : sq(f, r); };
/** A pawn promotes on the far edge in its own direction. */
const lastRow = (seat, s) => { const [df, dr] = FORWARD[seat]; return step(s, [df, dr]) === -1; };

/** Squares a piece on `s` attacks (for pawns: the two forward diagonals), ignoring whose turn it is. */
export function attacks(g, s) {
  const pc = g.board[s];
  const out = [];
  const slide = (dirs) => { for (const d of dirs) for (let t = step(s, d); t !== -1; t = step(t, d)) { out.push(t); if (g.board[t]) break; } };
  const jump = (dirs) => { for (const d of dirs) { const t = step(s, d); if (t !== -1) out.push(t); } };
  if (pc.t === 'p') { const [df, dr] = FORWARD[pc.o]; jump([[df + dr, dr - df], [df - dr, dr + df]]); } // forward +- sideways
  if (pc.t === 'n') jump(KNIGHT);
  if (pc.t === 'k') jump(KING);
  if (pc.t === 'r' || pc.t === 'q') slide(ROOK);
  if (pc.t === 'b' || pc.t === 'q') slide(BISHOP);
  return out;
}

/** Legal moves of the seat to move (or `seat`): { from, to } with captures marked. */
export function moves(g, seat = g.turn) {
  const out = [];
  if (g.over || !g.alive[seat]) return out;
  for (let s = 0; s < 64; s++) {
    const pc = g.board[s];
    if (!pc || pc.o !== seat) continue;
    if (pc.t === 'p') {
      const ahead = step(s, FORWARD[seat]);
      if (ahead !== -1 && !g.board[ahead]) out.push({ from: s, to: ahead });
      for (const t of attacks(g, s)) if (g.board[t] && foes(g, seat, g.board[t].o)) out.push({ from: s, to: t, take: g.board[t].t });
      continue;
    }
    for (const t of attacks(g, s)) {
      const there = g.board[t];
      if (!there) out.push({ from: s, to: t });
      else if (foes(g, seat, there.o)) out.push({ from: s, to: t, take: there.t });
    }
  }
  return out;
}

/** Is square `s` attacked by any living enemy of `seat`? */
export function attacked(g, s, seat) {
  for (let f = 0; f < 64; f++) {
    const pc = g.board[f];
    if (pc && pc.o !== seat && g.alive[pc.o] && foes(g, seat, pc.o) && attacks(g, f).includes(s)) return true;
  }
  return false;
}
export const kingSq = (g, seat) => g.board.findIndex((pc) => pc && pc.o === seat && pc.t === 'k');

const sides = (g) => [...new Set([0, 1, 2, 3].filter((s) => g.alive[s]).map((s) => teamOf(g, s)))];
const sideScore = (g, side) => [0, 1, 2, 3].filter((s) => teamOf(g, s) === side).reduce((a, s) => a + g.score[s], 0);

/** Play a move (from moves()) for the seat to move. Mutates and returns the game. */
export function play(g, { from, to }) {
  const seat = g.turn;
  const pc = g.board[from];
  const took = g.board[to];
  g.board[to] = lastRow(seat, to) && pc.t === 'p' ? { o: seat, t: 'q' } : pc;
  g.board[from] = null;
  g.last = { from, to, seat, take: took?.t || null, out: null };
  g.ply++;
  g.quiet = took ? 0 : g.quiet + 1;
  if (took) {
    g.score[seat] += VALUE[took.t];
    if (took.t === 'k') knockOut(g, took.o);
  }
  settle(g);
  return g;
}

/** A seat gives up (online that can be out of turn): out of the game, which goes on without it. */
export function resign(g, seat = g.turn) {
  const mine = seat === g.turn;
  g.last = { from: -1, to: -1, seat, take: null, out: null };
  if (mine) g.ply++;
  knockOut(g, seat);
  settle(g, !mine);
  return g;
}

function knockOut(g, seat) {
  g.alive[seat] = false;
  g.last.out = seat;
  for (let s = 0; s < 64; s++) if (g.board[s]?.o === seat) g.board[s] = null;
}

// the game ends with one side left or on points; otherwise the turn moves on (or stays, after someone else resigned)
function settle(g, stay = false) {
  const left = sides(g);
  if (left.length === 1) g.over = { winner: left[0], why: 'king' };
  else if (g.quiet >= QUIET_LIMIT || g.ply >= ROUNDS * SEATS) {
    const best = Math.max(...left.map((x) => sideScore(g, x)));
    const top = left.filter((x) => sideScore(g, x) === best);
    g.over = { winner: top.length === 1 ? top[0] : null, why: 'points' };
  }
  if (!g.over) nextTurn(g, stay);
}

// the next living seat clockwise; a seat with no legal move is skipped
function nextTurn(g, stay) {
  for (let i = stay ? 0 : 1; i <= SEATS; i++) {
    const s = (g.turn + i) % SEATS;
    if (g.alive[s] && moves(g, s).length) { g.turn = s; return; }
  }
  g.over = { winner: null, why: 'stuck' };
}

/** Copy for search and saving: the board's pieces are small objects, so copy them too. */
export const clone = (g) => ({ ...g, board: g.board.map((pc) => pc && { ...pc }), alive: [...g.alive], score: [...g.score], last: g.last && { ...g.last } });

// ---------- bot ----------
const LEVELS = { easy: { noise: 4, care: 0.3 }, medium: { noise: 1.5, care: 0.8 }, hard: { noise: 0.4, care: 1 } };

/**
 * One-move lookahead with a sense of danger: grab material (kings most of all), don't leave the moved piece
 * or the own king hanging to any enemy, push pawns a little. `care` scales how much danger counts, `noise` adds whim.
 */
export function botMove(g, level = 'medium', rnd = Math.random) {
  const { noise, care } = LEVELS[level];
  const seat = g.turn;
  let best = null, bestScore = -Infinity;
  for (const m of moves(g)) {
    const after = clone(g);
    const mover = after.board[m.from];
    play(after, m);
    let v = m.take ? (m.take === 'k' ? 100 : VALUE[m.take]) : 0;
    if (after.over) v += after.over.winner === teamOf(g, seat) ? 1000 : 0;
    const k = kingSq(after, seat);
    if (k !== -1 && attacked(after, k, seat)) v -= 60 * care;
    else if (attacked(after, m.to, seat)) v -= VALUE[after.board[m.to]?.t || mover.t] * 0.9 * care;
    const kNow = kingSq(g, seat);
    if (kNow !== -1 && attacked(g, kNow, seat) && !(k !== -1 && attacked(after, k, seat))) v += 30 * care;
    // pressure: every enemy king the moved piece now hits
    for (const t of attacks(after, m.to)) if (after.board[t]?.t === 'k' && after.board[t].o !== seat && teamOf(after, after.board[t].o) !== teamOf(after, seat)) v += 1.5;
    if (mover.t === 'p') v += 0.15;
    if (mover.t === 'p' && after.board[m.to]?.t === 'q') v += 7;
    v += rnd() * noise;
    if (v > bestScore) { bestScore = v; best = m; }
  }
  return best;
}
