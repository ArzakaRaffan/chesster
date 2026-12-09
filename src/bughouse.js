// Bughouse: two crazyhouse boards played at once by two teams of two. Pure JS: browser, bots and server share it.
// Team 0 = White on board 0 + Black on board 1, team 1 = the other two. A piece you take lands in your
// partner's pocket (they play the colour it belongs to), and they may drop it on their board.
import { makeSanAndPlay } from 'chessops/san';
import { makeUci } from 'chessops/util';
import { between } from 'chessops/attacks';
import { VariantGame, legalMoves } from './variants.js';
import { L } from './i18n.js';

export const BUG_RULES = () => [
  L('Dua papan, dua tim. Kamu dan partnermu main <b>warna yang beda</b> di papan masing-masing.', 'Two boards, two teams. You and your partner play <b>opposite colours</b> on your own boards.'),
  L('Bidak yang kamu makan <b>dikirim ke kantong partnermu</b>, dan dia boleh naruh bidak itu di papannya (kayak Titip Bidak).', 'Every piece you take <b>goes to your partner\'s pocket</b>, and they may drop it on their board (like Crazyhouse).'),
  L('Dua papan jalan barengan, nggak nunggu-nungguan. Skakmat di <b>papan mana aja</b> menang buat timnya.', 'Both boards run at the same time. Mate on <b>either board</b> wins for that team.'),
  L('Kena skak yang masih bisa ditutup pakai bidak titipan? Itu belum mat: kamu <b>nunggu kiriman partner</b>.', 'In check, but a dropped piece could block it? Not mate yet: you <b>wait for your partner</b> to send one.'),
];

export const teamOf = (board, color) => ((board === 0) === (color === 'white') ? 0 : 1);
// online seats 0..3: seat i sits on board i >> 1, White on even seats, so the partner of seat i is 3 - i
export const seatOf = (i) => [i >> 1, i % 2 ? 'black' : 'white'];
export const seatAt = (board, color) => board * 2 + (color === 'black' ? 1 : 0);

/** What `move` takes from `before` (a promoted piece goes back as a pawn), or null. */
function takenBy(before, move) {
  if (!('from' in move)) return null;
  const p = before.board.get(move.to);
  if (p && p.color !== before.turn) return { color: p.color, role: before.board.promoted.has(move.to) ? 'pawn' : p.role };
  if (before.board.pawn.has(move.from) && move.to === before.epSquare) return { color: before.turn === 'white' ? 'black' : 'white', role: 'pawn' };
  return null;
}

/**
 * Mate only counts when no drop could block it: a sliding check with a gap might be answered by a piece
 * the partner hasn't sent yet, so that player just waits (their clock runs).
 */
export function bugMated(pos) {
  if (!pos.isCheck() || legalMoves(pos).length) return false;
  const { checkers, king } = pos.ctx();
  if (checkers.moreThanOne()) return true;
  return between(checkers.first(), king).isEmpty();
}

/** One board: a VariantGame whose captures feed the partner board and whose result is the match's. */
class BugBoard extends VariantGame {
  constructor(match, i) {
    super('crazyhouse');
    this.match = match;
    this.i = i;
  }

  play(uci) {
    const move = this.legal(uci);
    if (!move) return null;
    const before = this.pos.clone();
    const taken = takenBy(before, move);
    const raw = makeSanAndPlay(this.pos, move);
    if (taken) { // chessops put it in our pocket; bughouse hands it to the partner instead
      this.pos.pockets[taken.color === 'white' ? 'black' : 'white'][taken.role]--;
      this.match.boards[1 - this.i].pos.pockets[taken.color][taken.role]++;
    }
    this.ucis.push(makeUci(move));
    this.last = { move, before, san: raw };
    this.match.update(this.i);
    // chessops marks "#" with the current pocket in mind; only a real bughouse mate keeps it
    const san = (raw.startsWith('@') ? `P${raw}` : raw).replace('#', this.match.result?.reason === 'mate' ? '#' : '+');
    this.sans.push(san);
    this.last.san = san;
    return san;
  }
}

export class Bughouse {
  constructor() {
    this.result = null; // { winner: team | undefined, reason, board, color }
    this.boards = [new BugBoard(this, 0), new BugBoard(this, 1)];
  }

  play(board, uci) { return this.result ? null : this.boards[board].play(uci); }

  /** Nobody to move can move: a waiting player only gets unstuck by the other board. */
  stuck(board) { return !this.result && legalMoves(this.boards[board].pos).length === 0; }

  update(board) {
    const pos = this.boards[board].pos;
    if (bugMated(pos)) return this.end({ winner: 1 - teamOf(board, pos.turn), reason: 'mate', board, color: pos.turn });
    if (this.stuck(0) && this.stuck(1)) this.end({ winner: undefined, reason: 'stuck' });
  }

  /** Resignation or a flag: the team of the seat at (board, color) loses. */
  lose(board, color, reason) { this.end({ winner: 1 - teamOf(board, color), reason, board, color }); }

  end(result) {
    if (this.result) return;
    this.result = result;
    for (const b of this.boards) b.result = result;
  }
}
