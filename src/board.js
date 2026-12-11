// Chessground (lichess board UI) kept in sync with a chess.js game, plus juice on every move.
import { Chessground } from '@lichess-org/chessground';
import { Chess } from 'chess.js';
import { uciToMove } from './coach.js';
import { store } from './store.js';
import { moveSound, burst, land, topple, shake, badge, later, clearLayer } from './fx.js';
import { L } from './i18n.js';

export { uciToMove };
const color = (c) => (c === 'w' ? 'white' : 'black');

const BRUSH = { green: '#15781B', red: '#882020', blue: '#003088', yellow: '#e68f00' };
/** Knight-jump arrows become an L (two squares, then one), like chess.com. Other shapes pass through. */
export function lShapes(shapes, orientation = 'white') {
  return shapes.map((s) => {
    if (!s.dest || !BRUSH[s.brush]) return s;
    let dx = s.dest.charCodeAt(0) - s.orig.charCodeAt(0), dy = -(s.dest[1] - s.orig[1]);
    if (orientation === 'black') { dx = -dx; dy = -dy; }
    if (!((Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1))) return s;
    const [cx, cy] = Math.abs(dx) === 2 ? [dx * 100, 0] : [0, dy * 100]; // corner after the long leg
    const ux = Math.sign(dx * 100 - cx), uy = Math.sign(dy * 100 - cy);   // direction of the short leg
    const ex = dx * 100 - ux * 30, ey = dy * 100 - uy * 30;               // stop short for the head
    const c = BRUSH[s.brush];
    const head = `M${dx * 100 - ux * 6} ${dy * 100 - uy * 6} L${ex + uy * 22} ${ey - ux * 22} L${ex - uy * 22} ${ey + ux * 22}Z`;
    return { orig: s.orig, customSvg: { html: `<g opacity=".8" transform="translate(50 50)"><path d="M0 0 L${cx} ${cy} L${ex} ${ey}" fill="none" stroke="${c}" stroke-width="15" stroke-linejoin="miter"/><path d="${head}" fill="${c}"/></g>` } };
  });
}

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

/** Box for typing moves ("e4", "Nf3", "e7e8q"), like lichess. Shown only with a mouse; phones keep tapping. */
export const moveInputHtml = () => `<input class="kbd-move" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"
  aria-label="${L('Ketik langkah', 'Type a move')}" placeholder="${L('Ketik langkah, misal e4 atau Nf3', 'Type a move, e.g. e4 or Nf3')}">`;
export function wireMoveInput(input, board) {
  input.onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    const ok = board.typed(input.value);
    input.classList.toggle('bad', !ok);
    if (ok) input.value = '';
  };
  input.oninput = () => input.classList.remove('bad');
}

export class Board {
  constructor(el, { orientation = 'white', fen, viewOnly = false, premove = false } = {}) {
    this.chess = new Chess(fen);
    this.user = null;          // who may move: 'white' | 'black' | 'both' | null
    this.only = null;          // Hand & Brain: only this piece type ('n', 'q', ...) may move
    this.premove = premove;
    this.layers = {};          // named groups of arrows/circles
    this.onMove = () => {};    // called with the chess.js move after a legal user move
    this.onSync = () => {};
    this.el = el;
    el.board = this; // console/QA handle: document.querySelector('.board').board
    this.wrap = el.closest('.board-wrap') || el.parentElement;
    this.fx = document.createElement('div');
    this.fx.className = 'fx cg-wrap';
    this.wrap.append(this.fx);
    this.cg = Chessground(el, {
      orientation,
      viewOnly,
      animation: { duration: store.motion === 'calm' ? 80 : 220 },
      coordinates: store.coords !== false,
      premovable: { enabled: premove, showDests: store.dests !== false },
      movable: { free: false, showDests: store.dests !== false, events: { after: (o, d) => this.userMove(o, d) } },
      drawable: { onChange: (shapes) => this.userDrew(shapes) },
    });
    // a left click wipes your own drawings, including the knight Ls chessground doesn't know about
    el.addEventListener('pointerdown', (e) => { if (e.button === 0 && this.layers.drawn?.length) { this.layers.drawn = []; this.drawShapes(); } });
    this.sync();
  }

  /** Right-click arrows: chessground draws them straight, so knight jumps move to our own L layer (same toggle rules). */
  userDrew(shapes) {
    const isL = (s) => !!lShapes([s], this.orientation)[0].customSvg;
    const knights = shapes.filter(isL);
    if (!knights.length) return;
    this.cg.state.drawable.shapes = shapes.filter((s) => !isL(s));
    let mine = this.layers.drawn || [];
    for (const k of knights) {
      const same = mine.find((m) => m.orig === k.orig && m.dest === k.dest);
      mine = mine.filter((m) => m !== same);
      if (!same || same.brush !== k.brush) mine.push(k);
    }
    this.layers.drawn = mine;
    this.drawShapes();
  }

  get orientation() { return this.cg.state.orientation; }

  async userMove(from, to) {
    const p = this.chess.get(from);
    const promo = p?.type === 'p' && (to[1] === '8' || to[1] === '1');
    const promotion = promo ? await this.pickPromotion(to, p.color) : undefined;
    if (promo && !promotion) return this.sync(); // cancelled: put the pawn back
    const mv = this.move({ from, to, promotion });
    if (mv) this.onMove(mv);
  }

  /** A typed move (SAN or UCI, any case chess.js accepts) played as the user's own move. Returns it, or null if not allowed. */
  typed(text) {
    if (this.user !== 'both' && this.user !== color(this.chess.turn())) return null;
    // "nf3" means Nf3; a pawn reading wins first, so "bxc3" stays a pawn capture when one exists
    const raw = text.trim();
    const tries = [raw, /^[nbrqk]/.test(raw) ? raw[0].toUpperCase() + raw.slice(1) : null].filter(Boolean);
    const want = tries.map((t) => { try { return new Chess(this.chess.fen()).move(t, { strict: false }); } catch { return null; } }).find(Boolean);
    if (!want) return null;
    if (this.only && want.piece !== this.only) return null;
    const mv = this.move({ from: want.from, to: want.to, promotion: want.promotion });
    if (mv) this.onMove(mv);
    return mv;
  }

  /** Queen/knight/rook/bishop column over the promotion square (like lichess). Resolves the letter, or null. */
  pickPromotion(sq, c) {
    return new Promise((resolve) => {
      const w = this.el.clientWidth / 8;
      let f = sq.charCodeAt(0) - 97;
      if (this.orientation === 'black') f = 7 - f;
      const top = (sq[1] === '8') === (this.orientation === 'white');
      const side = c === 'w' ? 'white' : 'black';
      const el = document.createElement('div');
      el.className = 'promo cg-wrap';
      el.innerHTML = ['queen', 'knight', 'rook', 'bishop'].map((t, i) => `<button data-p="${t === 'knight' ? 'n' : t[0]}" aria-label="${t}"
        style="left:${f * w}px;${top ? 'top' : 'bottom'}:${i * w}px;width:${w}px;height:${w}px"><piece class="${t} ${side}"></piece></button>`).join('');
      const done = (v) => { el.remove(); resolve(v); };
      el.onclick = (e) => done(e.target.closest('[data-p]')?.dataset.p || null);
      this.wrap.append(el);
    });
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
      later(this.fx, 300, () => badge(this.fx, this.el, mv.to, o, 'mate', '#'));
    } else if (c.inCheck()) shake(this.wrap, 5, 300);
  }

  undo(n = 1) { this.cg.cancelPremove(); this.clearFx(); for (let i = 0; i < n; i++) this.chess.undo(); this.sync(); }
  /** A new position: no slide from the old one, where pieces would fly all over the board, and no verdict stamp left from it. */
  load(fen) {
    this.cg.cancelPremove();
    this.clearFx();
    this.wrap.querySelectorAll('.stamp').forEach((e) => e.remove());
    this.chess.load(fen);
    this.cg.set({ animation: { enabled: false } });
    this.sync();
    this.cg.set({ animation: { enabled: true } });
  }
  /** Jump to the start position plus `sans`, keeping history (no effects). */
  setMoves(sans) { this.cg.cancelPremove(); this.clearFx(); this.chess.reset(); for (const s of sans) this.chess.move(s); this.sync(); }
  setUser(u) { this.user = u; if (!u) this.cg.cancelPremove(); this.sync(); }
  playPremove() { return this.premove && this.cg.playPremove(); }
  clearFx() { clearLayer(this.fx); this.el.querySelectorAll('piece').forEach((p) => (p.style.visibility = '')); }

  setLayer(name, shapes) {
    this.layers[name] = shapes;
    this.drawShapes();
  }
  drawShapes() { this.cg.setAutoShapes(lShapes(Object.values(this.layers).flat(), this.orientation)); }

  sync() {
    const c = this.chess;
    const turn = color(c.turn());
    const last = c.history({ verbose: true }).at(-1);
    const can = this.user === 'both' || this.user === turn;
    const dests = new Map();
    if (can) for (const m of c.moves({ verbose: true })) if (!this.only || m.piece === this.only) dests.set(m.from, [...(dests.get(m.from) || []), m.to]);
    const mine = this.user === 'both' ? turn : this.user;
    this.cg.set({
      fen: c.fen(),
      turnColor: turn,
      check: c.inCheck() ? turn : false,
      lastMove: last ? [last.from, last.to] : undefined,
      movable: { color: can || (this.premove && mine && !c.isGameOver()) ? mine : undefined, dests },
    });
    this.drawShapes(); // callers reset `layers = {}` before load(); without this the old arrows linger
    this.onSync();
  }

  destroy() { this.cg.destroy(); this.fx.remove(); }
}
