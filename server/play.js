// Live games over WebSocket. The server is the referee: it checks every move with chess.js and owns
// the clocks, so a modified client can't play illegal moves or freeze its own time.
import { WebSocketServer } from 'ws';
import { Chess } from 'chess.js';
import { VariantGame, VARIANT } from '../src/variants.js';
import { db } from './db.js';
import { userOf } from './auth.js';
import { ORIGIN, rand, sha, limited, ipOf, cleanName, now } from './util.js';

export const TCS = { '1+0': [1, 0], '2+1': [2, 1], '3+2': [3, 2], '5+0': [5, 0], '10+0': [10, 0], '15+10': [15, 10] };
const FIRST_MOVE_MS = 30_000;   // each side gets 30 s for its first move, else the game is aborted
const GUEST_RATING = 800;
const players = new Map();      // pid -> { pid, name, rating, userId, guest, ws, game }
const games = new Map();        // id -> game
const invites = new Map();      // code -> { host, tc, color, expires }
let queue = [];                 // { pid, tc, at }

// ponytail: all live state is in memory, so a server restart ends running games. Persist if that matters.

const sendTo = (pid, msg) => { const ws = players.get(pid)?.ws; if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };
const both = (g, msg) => { sendTo(g.w, msg); sendTo(g.b, msg); };
const sideOf = (g, pid) => (g.w === pid ? 0 : g.b === pid ? 1 : -1);
const other = (g, pid) => (g.w === pid ? g.b : g.w);
// standard games run on chess.js (g.chess), party variants on chessops (g.vg); invites only, always unrated
const ply = (g) => (g.vg ? g.vg.ucis.length : g.chess.history().length);
const turn = (g) => ((g.vg ? g.vg.turn === 'white' : g.chess.turn() === 'w') ? 0 : 1);

/** Clocks right now (the side to move is ticking once both sides have made their first move). */
function clocks(g) {
  const c = [...g.clock];
  if (!g.over && ply(g) >= 2) c[turn(g)] = Math.max(0, c[turn(g)] - (now() - g.turnStart));
  return c;
}

export function attach(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  server.on('upgrade', (req, socket, head) => {
    const path = req.url.split('?')[0];
    // Origin check stops other sites from opening sockets with the visitor's cookie
    if (path !== '/ws' || req.headers.origin !== ORIGIN || limited(`ws:${ipOf(req)}`, 30, 60_000)) { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => connect(ws, req));
  });
  // keep-alive through proxies + drop dead sockets
  setInterval(() => { for (const ws of wss.clients) { if (ws.alive === false) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25_000).unref();
  setInterval(match, 1000).unref();
}

function connect(ws, req) {
  const user = userOf(req);
  let me = null, count = 0, windowStart = now();
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('message', (raw) => {
    if (now() - windowStart > 10_000) { windowStart = now(); count = 0; }
    if (++count > 60) return ws.close(1008, 'rate');
    let m;
    try { m = JSON.parse(raw); } catch { return ws.close(1003, 'json'); }
    if (!m || typeof m !== 'object') return;
    if (!me) { if (m.t === 'hello') me = hello(ws, user, m); else ws.close(1008, 'hello'); return; }
    try { handle(me, m); } catch (e) { console.error('ws handler', e); }
  });
  ws.on('close', () => {
    if (!me || me.ws !== ws) return;
    me.ws = null;
    queue = queue.filter((q) => q.pid !== me.pid);
    for (const [code, inv] of invites) if (inv.host === me.pid) invites.delete(code);
    if (me.game && !me.game.over) sendTo(other(me.game, me.pid), { t: 'opp', online: false });
    else players.delete(me.pid);
  });
}

function hello(ws, user, m) {
  let pid, name, rating = null, guest = !user;
  if (user) { pid = `u${user.id}`; name = user.name; rating = user.rating; }
  else {
    const token = String(m.guest || '');
    if (token.length < 20 || token.length > 64) { ws.close(1008, 'guest'); return null; }
    pid = `g${sha(token).slice(0, 16)}`;
    name = `${cleanName(m.name).slice(0, 14) || 'Guest'}`;
  }
  let p = players.get(pid);
  if (p?.ws && p.ws !== ws) p.ws.close(4000, 'replaced'); // newest tab wins
  p = Object.assign(p || { pid, game: null }, { name, rating, guest, userId: user?.id || null, ws });
  players.set(pid, p);
  sendTo(pid, { t: 'hello', me: { name, rating, guest }, online: players.size });
  if (p.game) { sendTo(pid, state(p.game, pid)); if (!p.game.over) sendTo(other(p.game, pid), { t: 'opp', online: true }); }
  return p;
}

function handle(me, m) {
  const g = me.game;
  switch (m.t) {
    case 'seek': {
      if (!TCS[m.tc] || (g && !g.over)) return;
      queue = queue.filter((q) => q.pid !== me.pid);
      queue.push({ pid: me.pid, tc: m.tc, at: now() });
      return sendTo(me.pid, { t: 'seeking', tc: m.tc });
    }
    case 'name':
      if (me.guest) me.name = cleanName(m.name).slice(0, 14) || 'Guest';
      return;
    case 'cancel':
      queue = queue.filter((q) => q.pid !== me.pid);
      for (const [code, inv] of invites) if (inv.host === me.pid) invites.delete(code);
      return sendTo(me.pid, { t: 'idle' });
    case 'invite': {
      if (!TCS[m.tc] || (g && !g.over)) return;
      if (limited(`inv:${me.pid}`, 10, 600_000)) return sendTo(me.pid, { t: 'error', code: 'slow_down' });
      const code = rand(6);
      const variant = VARIANT[m.variant] ? m.variant : 'standard';
      invites.set(code, { host: me.pid, tc: m.tc, variant, color: ['white', 'black'].includes(m.color) ? m.color : 'random', expires: now() + 30 * 60_000 });
      return sendTo(me.pid, { t: 'invite', code, tc: m.tc, variant });
    }
    case 'join': {
      const inv = invites.get(String(m.code || ''));
      if (!inv || inv.expires < now() || !players.get(inv.host)?.ws) return sendTo(me.pid, { t: 'error', code: 'invite_gone' });
      if (inv.host === me.pid) return sendTo(me.pid, { t: 'error', code: 'own_invite' });
      if (g && !g.over) return sendTo(me.pid, { t: 'error', code: 'in_game' });
      invites.delete(String(m.code));
      const hostWhite = inv.color === 'white' || (inv.color === 'random' && Math.random() < 0.5);
      return hostWhite ? start(inv.host, me.pid, inv.tc, inv.variant) : start(me.pid, inv.host, inv.tc, inv.variant);
    }
    case 'move': return g && move(g, me.pid, m.uci);
    case 'resign':
      if (!g || g.over) return;
      return ply(g) < 2 ? end(g, 'aborted', 'abort') : end(g, sideOf(g, me.pid) ? '1-0' : '0-1', 'resign');
    case 'abort': return g && !g.over && ply(g) < 2 && end(g, 'aborted', 'abort');
    case 'draw':
      if (!g || g.over || sideOf(g, me.pid) < 0) return;
      if (g.drawOffer === other(g, me.pid)) return end(g, '1/2-1/2', 'agreement');
      if ((g.offers[me.pid] = (g.offers[me.pid] || 0) + 1) > 3) return; // no spamming offers
      g.drawOffer = me.pid;
      return sendTo(other(g, me.pid), { t: 'draw' });
    case 'decline':
      if (!g || g.drawOffer !== other(g, me.pid)) return;
      g.drawOffer = null;
      return sendTo(other(g, me.pid), { t: 'declined' });
    case 'rematch': {
      if (!g?.over || g.next) return;
      g.rematch.add(me.pid);
      if (g.rematch.size < 2) return sendTo(other(g, me.pid), { t: 'rematch' });
      g.next = true;
      return start(g.b, g.w, g.tc, g.variant); // colours swap (Chess960 rolls a new setup)
    }
    default:
  }
}

// ---------- pairing ----------
function match() {
  const t = now();
  queue = queue.filter((q) => players.get(q.pid)?.ws && t - q.at < 15 * 60_000);
  const used = new Set();
  const rating = (q) => players.get(q.pid).rating ?? GUEST_RATING;
  for (const a of queue) {
    if (used.has(a.pid)) continue;
    let best = null, bestDiff = Infinity;
    for (const b of queue) {
      if (b === a || used.has(b.pid) || b.tc !== a.tc) continue;
      const diff = Math.abs(rating(a) - rating(b));
      const window = Math.min(1000, 100 + 25 * Math.min(t - a.at, t - b.at) / 1000); // widens the longer both wait
      if (diff <= window && diff < bestDiff) { best = b; bestDiff = diff; }
    }
    if (best) { used.add(a.pid); used.add(best.pid); Math.random() < 0.5 ? start(a.pid, best.pid, a.tc) : start(best.pid, a.pid, a.tc); }
  }
  queue = queue.filter((q) => !used.has(q.pid));
}

// ---------- game ----------
function start(wPid, bPid, tc, variant = 'standard') {
  const [base, inc] = TCS[tc];
  const w = players.get(wPid), b = players.get(bPid);
  if (!w || !b) return;
  queue = queue.filter((q) => q.pid !== wPid && q.pid !== bPid);
  const g = {
    id: rand(9), w: wPid, b: bPid, tc, inc, variant,
    names: [w.name, b.name], ratings: [w.rating, b.rating], users: [w.userId, b.userId],
    rated: !!(w.userId && b.userId && w.userId !== b.userId) && variant === 'standard',
    chess: new Chess(), vg: variant === 'standard' ? null : new VariantGame(variant), clock: [base * 60_000, base * 60_000], turnStart: now(),
    timer: null, over: null, drawOffer: null, offers: {}, rematch: new Set(), next: false,
  };
  g.chess.setHeader('White', w.name); g.chess.setHeader('Black', b.name);
  g.chess.setHeader('TimeControl', `${base * 60}+${inc}`); g.chess.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
  games.set(g.id, g);
  w.game = g; b.game = g;
  arm(g);
  sendTo(wPid, state(g, wPid)); sendTo(bPid, state(g, bPid));
}

function state(g, pid) {
  return {
    t: 'game', id: g.id, color: sideOf(g, pid) === 0 ? 'white' : 'black', names: g.names, ratings: g.ratings, tc: g.tc, rated: g.rated,
    variant: g.variant, fen: g.vg?.startFen,
    moves: g.vg ? g.vg.ucis : g.chess.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || '')),
    clock: clocks(g), turnStart: ply(g) >= 2, over: g.over, drawOffer: g.drawOffer && g.drawOffer !== pid,
    oppOnline: !!players.get(other(g, pid))?.ws,
  };
}

function arm(g) {
  clearTimeout(g.timer);
  if (g.over) return;
  const side = turn(g), spent = now() - g.turnStart;
  g.timer = ply(g) < 2
    ? setTimeout(() => end(g, 'aborted', 'no_move'), FIRST_MOVE_MS - spent)
    : setTimeout(() => flag(g, side), g.clock[side] - spent);
}

function move(g, pid, uci) {
  const side = turn(g);
  if (g.over || (side ? g.b : g.w) !== pid) return;
  if (typeof uci !== 'string' || !/^([a-h][1-8][a-h][1-8][qrbnk]?|[PNBRQ]@[a-h][1-8])$/.test(uci)) return;
  const t = now();
  if (ply(g) >= 2) {
    g.clock[side] -= t - g.turnStart;
    if (g.clock[side] <= 0) return flag(g, side);
  }
  let san = null;
  if (g.vg) san = g.vg.play(uci);
  else { try { san = g.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })?.san; } catch { san = null; } }
  if (!san) { if (ply(g) >= 2) g.clock[side] += t - g.turnStart; return sendTo(pid, state(g, pid)); } // illegal: resync that client
  if (ply(g) > 2) g.clock[side] += g.inc * 1000;
  g.turnStart = t;
  g.drawOffer = null;
  both(g, { t: 'move', uci: g.vg ? g.vg.ucis.at(-1) : uci, san, ply: ply(g), clock: g.clock, running: ply(g) >= 2 });
  if (g.vg) {
    const r = g.vg.result;
    if (r) return end(g, r.winner === 'white' ? '1-0' : r.winner === 'black' ? '0-1' : '1/2-1/2', r.reason);
    return arm(g);
  }
  const c = g.chess;
  if (c.isCheckmate()) return end(g, side ? '0-1' : '1-0', 'mate');
  if (c.isDraw()) return end(g, '1/2-1/2', c.isStalemate() ? 'stalemate' : c.isThreefoldRepetition() ? 'repetition' : c.isInsufficientMaterial() ? 'material' : 'fifty');
  arm(g);
}

/** Can `color` still deliver mate? (lone king or king + one minor can't) */
function canMate(chess, color) {
  const pieces = chess.board().flat().filter((p) => p && p.color === color && p.type !== 'k');
  return !(pieces.length === 0 || (pieces.length === 1 && 'nb'.includes(pieces[0].type)));
}
function flag(g, side) {
  if (g.over) return;
  g.clock[side] = 0;
  const winner = side ? 'w' : 'b';
  end(g, g.vg || canMate(g.chess, winner) ? (side ? '1-0' : '0-1') : '1/2-1/2', 'time');
}

const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
function end(g, result, reason) {
  if (g.over) return;
  clearTimeout(g.timer);
  g.over = { result, reason };
  let ratings = null;
  if (result !== 'aborted') {
    if (!g.vg) g.chess.setHeader('Result', result);
    const score = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5;
    if (g.rated) {
      const rows = g.users.map((id) => db.prepare('SELECT rating, games FROM users WHERE id = ?').get(id));
      if (rows.every(Boolean)) {
        const k = (r) => (r.games < 30 ? 40 : 20); // provisional players move faster
        const e = expected(rows[0].rating, rows[1].rating);
        ratings = [Math.round(rows[0].rating + k(rows[0]) * (score - e)), Math.round(rows[1].rating + k(rows[1]) * ((1 - score) - (1 - e)))].map((r) => Math.max(100, r));
        const upd = db.prepare('UPDATE users SET rating = ?, games = games + 1, wins = wins + ?, losses = losses + ?, draws = draws + ? WHERE id = ?');
        upd.run(ratings[0], +(score === 1), +(score === 0), +(score === 0.5), g.users[0]);
        upd.run(ratings[1], +(score === 0), +(score === 1), +(score === 0.5), g.users[1]);
        [g.w, g.b].forEach((pid, i) => { const p = players.get(pid); if (p) p.rating = ratings[i]; });
      }
    }
    db.prepare('INSERT INTO games (id, white, black, white_name, black_name, tc, pgn, result, reason, rated, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(g.id, g.users[0], g.users[1], g.names[0], g.names[1], g.tc, g.vg ? g.vg.pgn(...g.names, result) : g.chess.pgn(), result, reason, g.rated ? 1 : 0, now());
  }
  both(g, { t: 'end', result, reason, ratings, before: g.ratings, clock: clocks(g) });
  setTimeout(() => {
    games.delete(g.id);
    for (const pid of [g.w, g.b]) { const p = players.get(pid); if (p?.game === g) { p.game = null; if (!p.ws) players.delete(pid); } }
  }, 10 * 60_000).unref();
}
