// Small alpha-beta bot for the party variants (Stockfish here only knows normal chess).
// Material + a few variant goals; strength comes from depth and some noise on the root moves.
import { makeUci, squareRank, squareFile } from 'chessops/util';
import { positionOf, legalMoves, resultOf, fogView, VARIANT } from './variants.js';

const VAL = { pawn: 100, knight: 300, bishop: 320, rook: 500, queen: 900, king: 0 };
const WIN = 100000;
export const LEVELS = {
  easy: { depth: 1, noise: 120 },
  medium: { depth: 2, noise: 35 },
  hard: { depth: 4, noise: 0 },
};

const centre = (sq) => 3.5 - Math.max(Math.abs(squareFile(sq) - 3.5), Math.abs(squareRank(sq) - 3.5)); // 0 at the edge, 3 in the middle

/** Score for `pos.turn`, in centipawns. */
function evaluate(id, pos) {
  const me = pos.turn;
  let score = 0;
  for (const [sq, p] of pos.board) {
    let v = VAL[p.role];
    if (p.role === 'pawn') {
      const steps = p.color === 'white' ? squareRank(sq) - 1 : 6 - squareRank(sq);
      v += id === 'pawnWars' ? steps * steps * 12 : steps * 6;
    } else if (p.role === 'knight' || p.role === 'bishop') v += centre(sq) * 8;
    if (p.role === 'king') {
      if (id === 'koth') v += centre(sq) * 60;
      if (id === 'racingKings') v += squareRank(sq) * 90;
      if (id === 'pawnWars') v += centre(sq) * 10;
    }
    score += p.color === me ? v : -v;
  }
  if (pos.pockets) {
    for (const [role, n] of Object.entries(pos.pockets[me])) score += n * VAL[role] * 0.9;
    for (const [role, n] of Object.entries(pos.pockets[me === 'white' ? 'black' : 'white'])) score -= n * VAL[role] * 0.9;
  }
  if (pos.remainingChecks) {
    const them = me === 'white' ? 'black' : 'white';
    score += (3 - pos.remainingChecks[me]) * 250 - (3 - pos.remainingChecks[them]) * 250;
  }
  return id === 'antichess' ? -score : score;
}

// Captures first (biggest victim), so alpha-beta cuts early.
function ordered(pos, moves) {
  const gain = (m) => ('from' in m ? (VAL[pos.board.get(m.to)?.role] || 0) * 10 - (VAL[pos.board.get(m.from)?.role] || 0) / 10 + (m.promotion ? 800 : 0) : 50);
  return moves.map((m) => [gain(m), m]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

function search(id, pos, depth, alpha, beta, ply, stop) {
  const moves = legalMoves(pos);
  if (!moves.length || depth === 0) {
    if (!moves.length) {
      const r = resultOf(id, pos, null);
      if (r) return r.winner === undefined ? 0 : r.winner === pos.turn ? WIN - ply : -WIN + ply;
    }
    return evaluate(id, pos);
  }
  for (const m of ordered(pos, moves)) {
    if (stop()) break;
    const next = pos.clone();
    next.play(m);
    const r = resultOf(id, next, m);
    const v = r ? (r.winner === undefined ? 0 : r.winner === pos.turn ? WIN - ply : -WIN + ply) : -search(id, next, depth - 1, -beta, -alpha, ply + 1, stop);
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return alpha;
}

/**
 * Pick a move. { variant, fen, level: 'easy'|'medium'|'hard', ms, role? } -> UCI string.
 * role ('knight', ...) keeps to moves of that piece type, for a Hand & Brain Hand.
 * Root moves get a little random noise per level so easy bots make human-looking slips.
 */
export function bestMove({ variant, fen, level = 'medium', ms = 2500, rand = Math.random, role }) {
  const real = positionOf(variant, fen);
  // Fog of War: think only with what this side can see, but play a move that is legal on the real board
  const fog = VARIANT[variant].fog;
  const pos = fog ? positionOf(variant, fogView(real, real.turn).fen) : real;
  const legal = new Set(legalMoves(real).filter((m) => !role || real.board.get(m.from)?.role === role).map(makeUci));
  const { depth, noise } = LEVELS[level];
  const moves = ordered(pos, legalMoves(pos).filter((m) => legal.has(makeUci(m))));
  if (moves.length === 1) return makeUci(moves[0]);
  const t0 = Date.now();
  const stop = () => Date.now() - t0 > ms;
  let best = moves[0], bestScore = -Infinity;
  for (const m of moves) {
    const next = pos.clone();
    next.play(m);
    const r = resultOf(variant, next, m);
    let v = r ? (r.winner === undefined ? 0 : r.winner === pos.turn ? WIN : -WIN) : -search(variant, next, depth - 1, -WIN * 2, WIN * 2, 1, stop);
    if (Math.abs(v) < WIN / 2) v += (rand() * 2 - 1) * noise;
    if (v > bestScore) { bestScore = v; best = m; }
    if (stop()) break;
  }
  return makeUci(best);
}
