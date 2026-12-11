// Chessground driven by a VariantGame (chessops) instead of chess.js: drops, explosions, hill squares.
import { Chessground } from '@lichess-org/chessground';
import { makeSquare, parseSquare } from 'chessops/util';
import { makeBoardFen } from 'chessops/fen';
import { fogSquares } from './variants.js';
import { store } from './store.js';
import { sfx, burst, land, shake, clearLayer } from './fx.js';

const CHAR = { pawn: 'P', knight: 'N', bishop: 'B', rook: 'R', queen: 'Q', king: 'K' };

export class VarBoard {
  constructor(el, game, { orientation = 'white' } = {}) {
    this.game = game;
    this.user = null;        // who may move: 'white' | 'black' | 'both' | null
    this.dropRole = null;    // crazyhouse: pocket piece picked, waiting for a square
    this.viewer = null;      // Fog of War: whose eyes the board shows ('white' | 'black'), null = everything
    this.seen = null;        // Fog of War online: visible squares as the server sent them
    this.fogLast = null;     // ...and the last move's squares you were allowed to see
    this.onMove = () => {};  // called with the SAN after a legal user move
    this.onSync = () => {};
    this.el = el;
    el.board = this;
    this.wrap = el.closest('.board-wrap') || el.parentElement;
    this.fx = document.createElement('div');
    this.fx.className = 'fx cg-wrap';
    this.wrap.append(this.fx);
    this.cg = Chessground(el, {
      orientation,
      animation: { duration: store.motion === 'calm' ? 80 : 220 },
      coordinates: store.coords !== false,
      movable: { free: false, showDests: store.dests !== false, events: { after: (o, d) => this.userMove(o, d), afterNewPiece: (role, key) => this.userDrop(role, key) } },
    });
    // tap-to-drop: pocket piece picked first, then a highlighted square
    el.addEventListener('click', (e) => {
      if (!this.dropRole) return;
      const key = this.cg.getKeyAtDomPos([e.clientX, e.clientY]);
      if (key && this.game.dropSquares(this.dropRole).includes(key)) this.userDrop(this.dropRole, key);
    });
    this.sync();
  }

  get orientation() { return this.cg.state.orientation; }
  get myTurn() { return !this.game.result && (this.user === 'both' || this.user === this.game.turn); }

  async userMove(from, to) {
    const pos = this.game.pos;
    const sq = parseSquare(from);
    const promo = pos.board.pawn.has(sq) && (to[1] === '8' || to[1] === '1');
    let p = '';
    if (promo) {
      const roles = pos.rules === 'antichess' ? ['queen', 'knight', 'rook', 'bishop', 'king'] : ['queen', 'knight', 'rook', 'bishop'];
      p = await this.pickPromotion(to, pos.turn, roles);
      if (!p) return this.sync();
    }
    this.userPlay(`${from}${to}${p}`);
  }

  userDrop(role, key) { this.userPlay(`${CHAR[role]}@${key}`); }

  userPlay(uci) {
    if (!this.myTurn) return this.sync();
    const san = this.move(uci);
    if (san) this.onMove(san);
  }

  /** Play a move (from anyone). Returns SAN or null; the board is redrawn either way. */
  move(uci, { quiet = false } = {}) {
    const san = this.game.play(uci);
    this.dropRole = null;
    this.sync();
    if (san && !quiet) this.juice();
    return san;
  }

  pickPromotion(sq, color, roles) {
    return new Promise((resolve) => {
      const w = this.el.clientWidth / 8;
      let f = sq.charCodeAt(0) - 97;
      if (this.orientation === 'black') f = 7 - f;
      const top = (sq[1] === '8') === (this.orientation === 'white');
      const el = document.createElement('div');
      el.className = 'promo cg-wrap';
      el.innerHTML = roles.map((t, i) => `<button data-p="${t === 'knight' ? 'n' : t[0]}" aria-label="${t}"
        style="left:${f * w}px;${top ? 'top' : 'bottom'}:${i * w}px;width:${w}px;height:${w}px"><piece class="${t} ${color}"></piece></button>`).join('');
      el.onclick = (e) => { el.remove(); resolve(e.target.closest('[data-p]')?.dataset.p || null); };
      this.wrap.append(el);
    });
  }

  /** Squares the viewer sees in Fog of War, or null when the whole board shows. */
  visible() {
    if (!this.game.v.fog || !this.viewer) return null;
    return new Set(this.seen || [...fogSquares(this.game.pos, this.viewer)].map(makeSquare));
  }

  /** Sounds + particles. Atomic: every square that lost a piece gets its own blast. */
  juice() {
    const { move, before } = this.game.last;
    const pos = this.game.pos, o = this.orientation;
    const to = makeSquare(move.to);
    if (this.visible() && !this.visible().has(to)) return sfx('move'); // no sparks where the fog hides it
    const captured = 'from' in move && (before.board.has(move.to) || (before.board.pawn.has(move.from) && move.to === before.epSquare));
    if (pos.rules === 'atomic' && captured) {
      const gone = [...before.board.occupied].filter((s) => s !== move.from && !pos.board.has(s));
      gone.forEach((s) => burst(this.fx, this.el, makeSquare(s), o, ['#ff6b2b', '#ffd24d', '#2b2533', '#fff']));
      shake(this.wrap, 12, 480);
      sfx('capture');
      setTimeout(() => sfx('stamp'), 120);
      return;
    }
    const check = pos.isCheck();
    if (captured) burst(this.fx, this.el, to, o, before.turn === 'white' ? ['#2b2533', '#5a4f6b', '#ffd24d', '#fff'] : ['#fff', '#f1ead8', '#ffd24d', '#ff6b6b']);
    else land(this.fx, this.el, to, o);
    if (check) shake(this.wrap, 5, 300);
    sfx(check ? 'check' : move.promotion ? 'promote' : 'role' in move ? 'pop' : /O-O/.test(this.game.last.san) ? 'castle' : captured ? 'capture' : 'move');
  }

  selectDrop(role) {
    this.dropRole = this.dropRole === role ? null : role;
    this.sync();
  }

  setUser(u) { this.user = u; this.sync(); }
  clearFx() { clearLayer(this.fx); }

  sync() {
    const g = this.game, pos = g.pos;
    const can = this.myTurn;
    const custom = new Map();
    for (const s of g.v.hill || []) custom.set(s, 'hill');
    if (can && this.dropRole) for (const s of g.dropSquares(this.dropRole)) custom.set(s, 'drop');
    const vis = this.visible();
    let shown = pos.board;
    if (vis) {
      shown = pos.board.clone();
      for (let sq = 0; sq < 64; sq++) {
        if (vis.has(makeSquare(sq))) continue;
        shown.take(sq);
        custom.set(makeSquare(sq), 'fog');
      }
    }
    this.cg.set({
      fen: makeBoardFen(shown),
      turnColor: pos.turn,
      check: pos.isCheck() ? pos.turn : false,
      lastMove: this.seen ? g.lastMove() || this.fogLast || undefined : vis ? g.lastMove()?.filter((k) => vis.has(k)) : g.lastMove(),
      highlight: { custom },
      movable: { color: can ? (this.user === 'both' ? pos.turn : this.user) : undefined, dests: can ? g.dests() : new Map() },
    });
    this.onSync();
  }

  destroy() { this.cg.destroy(); this.fx.remove(); }
}
