// Chessground (lichess board UI) kept in sync with a chess.js game.
import { Chessground } from '@lichess-org/chessground';
import { Chess } from 'chess.js';

import { uciToMove } from './coach.js';
export { uciToMove };
const color = (c) => (c === 'w' ? 'white' : 'black');

export class Board {
  constructor(el, { orientation = 'white', fen, viewOnly = false } = {}) {
    this.chess = new Chess(fen);
    this.user = null;          // who may move: 'white' | 'black' | 'both' | null
    this.layers = {};          // named groups of arrows/circles
    this.onMove = () => {};    // called with the chess.js move after a legal user move
    this.onSync = () => {};
    this.cg = Chessground(el, {
      orientation,
      viewOnly,
      animation: { duration: 180 },
      premovable: { enabled: false },
      movable: { free: false, showDests: true, events: { after: (o, d) => this.userMove(o, d) } },
    });
    this.sync();
  }

  userMove(from, to) {
    const p = this.chess.get(from);
    // ponytail: auto-queen; under-promotion is almost never right below 1500
    const promotion = p?.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : undefined;
    const mv = this.move({ from, to, promotion });
    if (mv) this.onMove(mv);
  }

  move(m) {
    let mv;
    const isUci = typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m);
    try { mv = this.chess.move(isUci ? uciToMove(m) : m); } catch { mv = null; }
    this.sync();
    return mv;
  }

  undo(n = 1) { for (let i = 0; i < n; i++) this.chess.undo(); this.sync(); }
  load(fen) { this.chess.load(fen); this.sync(); }
  setUser(u) { this.user = u; this.sync(); }

  setLayer(name, shapes) {
    this.layers[name] = shapes;
    this.cg.setAutoShapes(Object.values(this.layers).flat());
  }

  sync() {
    const c = this.chess;
    const turn = color(c.turn());
    const last = c.history({ verbose: true }).at(-1);
    const can = this.user === 'both' || this.user === turn;
    const dests = new Map();
    if (can) for (const m of c.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    this.cg.set({
      fen: c.fen(),
      turnColor: turn,
      check: c.inCheck() ? turn : false,
      lastMove: last ? [last.from, last.to] : undefined,
      movable: { color: can ? turn : undefined, dests },
    });
    this.onSync();
  }

  destroy() { this.cg.destroy(); }
}
