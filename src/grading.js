// Game Review grading, pure (no DOM): move labels and accuracy from engine evals.
// an[i] = { s: [scores], m: [ucis], pv: [ucis], deep? } for position i, scores from the side to move,
// mate folded in as +-100000 (see engine.js). s[1]/m[1] is the engine's second choice.
import { Chess } from 'chess.js';
import { winChance, classify, hanging, explain, uciToMove, balance, VALUE } from './coach.js';
import { isBook } from './data/book.js';

export const uciOf = (m) => m.from + m.to + (m.promotion || '');
export const mateOf = (s) => (Math.abs(s) > 90000 ? Math.sign(s) * (100000 - Math.abs(s)) : undefined);

// Accuracy follows lichess: win% is capped at +-1000 cp, each move scores from the win% it gave away,
// and the game average weights every move by how swingy the eval was around it.
const wpct = (s) => 50 + 50 * winChance(Math.max(-1000, Math.min(1000, s)));
export const moveAcc = (sB, sA) => {
  const lost = wpct(sB) - wpct(sA);
  if (lost <= 0) return 100;
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * lost) - 3.1669 + 1)); // +1 for engine noise, as lichess does
};
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const stdev = (xs) => { const m = mean(xs); return Math.sqrt(mean(xs.map((x) => (x - m) ** 2))); };

/** Weight per move i (0..n-1): stdev of white win% in a small window around it, clamped to [0.5, 12]. */
export function volatility(whiteScores) {
  const wins = whiteScores.map(wpct);
  const n = wins.length - 1;
  const size = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const out = [];
  for (let i = 0; i < n; i++) {
    const from = Math.max(0, i - size + 2);
    out.push(Math.max(0.5, Math.min(12, stdev(wins.slice(from, from + size)))));
  }
  return out;
}

/** Average of the weighted mean and the harmonic mean, so one blunder still hurts. items: [{ acc, w }]. */
export function gameAcc(items) {
  if (!items.length) return null;
  const weighted = items.reduce((a, x) => a + x.acc * x.w, 0) / items.reduce((a, x) => a + x.w, 0);
  const harmonic = items.length / items.reduce((a, x) => a + 1 / Math.max(1, x.acc), 0);
  return (weighted + harmonic) / 2;
}

// ponytail: rough accuracy -> rating curve (vs bots, one game). Labelled an estimate in the UI.
const PERF = [[0, 100], [40, 250], [50, 400], [60, 650], [70, 950], [78, 1250], [85, 1600], [90, 1900], [94, 2250], [97, 2600], [100, 2900]];
export const perf = (acc) => {
  for (let i = 1; i < PERF.length; i++) {
    const [a0, r0] = PERF[i - 1], [a1, r1] = PERF[i];
    if (acc <= a1) return Math.round((r0 + ((acc - a0) / (a1 - a0)) * (r1 - r0)) / 50) * 50;
  }
  return 2900;
};

/** A piece (not pawn/king) left en prise on purpose, and the opponent really can take it. */
export function isSac(mv) {
  if ('pk'.includes(mv.piece)) return false;
  if (mv.captured && VALUE[mv.captured] >= VALUE[mv.piece]) return false;
  const c = new Chess(mv.after);
  if (c.isGameOver() || !hanging(c, mv.color).includes(mv.to)) return false;
  return c.moves({ verbose: true }).some((m) => m.to === mv.to);
}

/** Had a mate in 1-3 and played a move that no longer mates (mateOf 0 = the move itself was mate). */
export const missedMate = (sB, sA) => mateOf(sB) > 0 && mateOf(sB) <= 3 && !(mateOf(sA) >= 0);

/**
 * Label every ply: { k, drop, uci, best, acc, why }. why: 'mate' (missed a mate) or 'punish' (opponent's slip let go).
 * The engine's own best move always counts as a zero drop, so search noise never marks it down.
 */
export function judge(H, an) {
  const R = [];
  let bookTo = -1;
  for (let i = 0; i < H.length; i++) {
    const mv = H[i], uci = uciOf(mv);
    const { s, m } = an[i];
    const sB = s[0], best = m[0] ?? null;
    const sA = uci === best ? sB : -an[i + 1].s[0];
    const s2 = s[1] == null ? null : Math.min(s[1], sB);
    const wb = winChance(sB), wa = winChance(sA);
    const drop = Math.max(0, wb - wa);
    const prev = R[i - 1];
    const before = new Chess(mv.before);
    const forced = before.moves().length === 1;
    // taking back, or grabbing a knight or more that was simply hanging, is never "great"
    const grab = mv.captured && VALUE[mv.captured] >= 3 && hanging(before, before.turn() === 'w' ? 'b' : 'w').includes(mv.to);
    const easy = (i > 0 && H[i - 1].captured && H[i - 1].to === mv.to) || grab;
    let k, why = null;
    if (i < 30 && bookTo === i - 1 && drop < 0.1 && isBook(mv.after)) { k = 'book'; bookTo = i; }
    else if (!forced && drop < 0.03 && wb < 0.85 && wa > -0.2 && isSac(mv)) k = 'brilliant';
    else if (!forced && uci === best && s2 != null && wb - winChance(s2) >= 0.3 && Math.abs(wb) < 0.9 && !easy && !before.inCheck()) k = 'great';
    else if (uci === best || drop < 0.01) k = 'best';
    else if (prev && prev.drop >= 0.2 && drop >= 0.15 && wa > -0.3) { k = 'miss'; why = 'punish'; }
    else if (drop < 0.03) k = 'excellent';
    else if (drop < 0.1) k = 'good';
    else k = classify(drop);
    // still winning after it, so the drop looks small, but a short mate was right there
    if (missedMate(sB, sA) && ['best', 'excellent', 'good', 'inaccuracy'].includes(k)) { k = 'miss'; why = 'mate'; }
    R.push({ k, drop, uci, best, acc: uci === best ? 100 : moveAcc(sB, sA), why });
  }
  return { R, bookTo };
}

/** Engine entry for a finished position (no moves to search). */
export const terminal = (chess) => ({ s: [chess.isCheckmate() ? -100000 : 0], m: [], pv: [] });

/** A cached analysis is usable only if every entry has the shape judge() reads. */
export const validEntry = (e) => !!e && Array.isArray(e.s) && Number.isFinite(e.s[0]) && Array.isArray(e.m) && Array.isArray(e.pv);

/** Material the mover wins (or loses, below 0) in an engine line, counted at its last calm spot so half a trade never counts. */
function materialAfter(fen, line) {
  const c = new Chess(fen), me = c.turn(), start = balance(c, me);
  let calm = 0, net = 0;
  for (const uci of line) {
    const mv = c.move(uciToMove(uci));
    calm = mv.captured || mv.promotion || c.inCheck() ? 0 : calm + 1;
    if (calm >= 2) net = balance(c, me) - start;
  }
  return net;
}

/**
 * What kind of slip `mv` was, for the mistake finder: 'mated' | 'missedMate' | 'forked' | 'gave' | 'tactic' | 'missedPiece' | 'quiet'.
 * before/after = engine lines ({ move, score, mate, pv }) of the position it was played in and the one it led to.
 */
export function slipKind(mv, before, after) {
  const [best] = before, [reply] = after;
  if (reply?.mate > 0) return 'mated';
  if (reply && missedMate(best.score, -reply.score)) return 'missedMate';
  const { kind } = explain(mv.before, uciOf(mv), before, after);
  if (kind === 'fork') return 'forked';
  if (kind === 'capture') return 'gave';
  if (reply && materialAfter(mv.before, [uciOf(mv), ...reply.pv]) < 0) return 'tactic';
  return materialAfter(mv.before, best.pv) >= 2 ? 'missedPiece' : 'quiet';
}
