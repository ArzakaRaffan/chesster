// Chessground (lichess board UI) kept in sync with a chess.js game, plus juice on every move.
import { Chessground } from '@lichess-org/chessground';
import { Chess } from 'chess.js';
import { uciToMove } from './coach.js';
import { moveSound, burst, land, topple, shake, badge } from './fx.js';

export { uciToMove };
const color = (c) => (c === 'w' ? 'white' : 'black');

/** Markup for a board slot: wrap (for stamps/fx) + board. */
export const boardSlot = () => '<div class="board-wrap"><div class="board"></div></div>';

/** Board + side panel screen. top/bottom: player bars, ev: eval bar. */
export const gameHtml = ({ top = '', bottom = '', ev = false, panel = '', cls = '' }) => `
  <div class="game ${top ? 'pb' : ''} ${ev ? 'ev' : ''} ${cls}">
    <div class="stage"><div class="board-col">${top}
      <div class="board-row">${ev ? '<div class="evalbar"><div></div></div>' : ''}${boardSlot()}</div>${bottom}
    </div></div>
    <aside class="panel">${panel}</aside>
  </div>`;

export class Board {
  constructor(el, { orientation = 'white', fen, viewOnly = false, premove = false } = {}) {
    this.chess = new Chess(fen);
    this.user = null;          // who may move: 'white' | 'black' | 'both' | null
    this.premove = premove;
    this.layers = {};          // named groups of arrows/circles
    this.onMove = () => {};    // called with the chess.js move after a legal user move
    this.onSync = () => {};
    this.el = el;
    this.wrap = el.closest('.board-wrap') || el.parentElement;
    this.fx = document.createElement('div');
    this.fx.className = 'fx cg-wrap';
    this.wrap.append(this.fx);
    this.cg = Chessground(el, {
      orientation,
      viewOnly,
      animation: { duration: 220 },
      premovable: { enabled: premove, showDests: true },
      movable: { free: false, showDests: true, events: { after: (o, d) => this.userMove(o, d) } },
    });
    this.sync();
  }

  get orientation() { return this.cg.state.orientation; }

  userMove(from, to) {
    const p = this.chess.get(from);
    // ponytail: auto-queen; under-promotion is almost never right below 1500
    const promotion = p?.type === 'p' && (to[1] === '8' || to[1] === '1') ? 'q' : undefined;
    const mv = this.move({ from, to, promotion });
    if (mv) this.onMove(mv);
  }

  move(m, { quiet = false } = {}) {
    let mv;
    const isUci = typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m);
    try { mv = this.chess.move(isUci ? uciToMove(m) : m); } catch { mv = null; }
    this.sync();
    if (mv && !quiet) this.juice(mv);
    return mv;
  }

  /** Sound + particles for a move that just happened. */
  juice(mv) {
    const c = this.chess, o = this.orientation;
    moveSound(mv, c);
    if (mv.captured) burst(this.fx, this.el, mv.to, o, mv.color === 'w' ? ['#2b2533', '#5a4f6b', '#ffd24d', '#fff'] : ['#fff', '#f1ead8', '#ffd24d', '#ff6b6b']);
    else land(this.fx, this.el, mv.to, o);
    if (c.isCheckmate()) {
      const k = c.findPiece({ type: 'k', color: c.turn() })[0];
      topple(this.fx, this.el, k, o, color(c.turn()));
      setTimeout(() => badge(this.fx, this.el, mv.to, o, 'mate', '#'), 300);
    } else if (c.inCheck()) shake(this.wrap, 5, 300);
  }

  undo(n = 1) { this.cg.cancelPremove(); this.clearFx(); for (let i = 0; i < n; i++) this.chess.undo(); this.sync(); }
  load(fen) { this.cg.cancelPremove(); this.clearFx(); this.chess.load(fen); this.sync(); }
  /** Jump to the start position plus `sans`, keeping history (no effects). */
  setMoves(sans) { this.cg.cancelPremove(); this.clearFx(); this.chess.reset(); for (const s of sans) this.chess.move(s); this.sync(); }
  setUser(u) { this.user = u; if (!u) this.cg.cancelPremove(); this.sync(); }
  playPremove() { return this.premove && this.cg.playPremove(); }
  clearFx() { this.fx.replaceChildren(); this.el.querySelectorAll('piece').forEach((p) => (p.style.visibility = '')); }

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
    const mine = this.user === 'both' ? turn : this.user;
    this.cg.set({
      fen: c.fen(),
      turnColor: turn,
      check: c.inCheck() ? turn : false,
      lastMove: last ? [last.from, last.to] : undefined,
      movable: { color: can || (this.premove && mine && !c.isGameOver()) ? mine : undefined, dests },
    });
    this.onSync();
  }

  destroy() { this.cg.destroy(); this.fx.remove(); }
}
