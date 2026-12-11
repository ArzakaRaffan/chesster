// Live games over WebSocket. The server is the referee: it checks every move with chess.js and owns
// the clocks, so a modified client can't play illegal moves or freeze its own time.
import { WebSocketServer } from 'ws';
import { Chess } from 'chess.js';
import { VariantGame, VARIANT, fogView } from '../src/variants.js';
import { Bughouse, seatOf, seatAt } from '../src/bughouse.js';
import { rate, rdNow } from '../src/glicko.js';
import { bestMove } from '../src/varbot.js';
import { newGame as newFour, moves as fourMoves, play as fourMove, resign as fourResign, botMove as fourBot, clone as fourClone } from '../src/four.js';
import { db, tx } from './db.js';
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
  const user = userOf(req), ip = ipOf(req);
  let me = null, count = 0, windowStart = now();
  ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('message', (raw) => {
    if (now() - windowStart > 10_000) { windowStart = now(); count = 0; }
    if (++count > 60) return ws.close(1008, 'rate');
    let m;
    try { m = JSON.parse(raw); } catch { return ws.close(1003, 'json'); }
    if (!m || typeof m !== 'object') return;
    if (!me) { if (m.t === 'hello') me = hello(ws, user, m, ip); else ws.close(1008, 'hello'); return; }
    try { handle(me, m); } catch (e) { console.error('ws handler', e); }
  });
  ws.on('close', () => {
    if (!me || me.ws !== ws) return;
    me.ws = null;
    queue = queue.filter((q) => q.pid !== me.pid);
    for (const [code, inv] of invites) if (inv.host === me.pid) invites.delete(code);
    if (me.bug) bugGone(me);
    if (me.game && !me.game.over) sendTo(other(me.game, me.pid), { t: 'opp', online: false });
    else if (!me.bug) players.delete(me.pid);
  });
}

const nameTaken = db.prepare('SELECT 1 FROM users WHERE name = ?');
// a guest can't borrow a registered player's name (the column compares case-insensitively)
function guestName(raw) {
  const name = cleanName(raw).slice(0, 14);
  return name && !nameTaken.get(name) ? name : 'Guest';
}

function hello(ws, user, m, ip) {
  let pid, name, rating = null, rd = null, guest = !user;
  if (user) { pid = `u${user.id}`; name = user.name; rating = user.rating; rd = rdNow(user.rd, user.rated_at); }
  else {
    const token = String(m.guest || '');
    if (token.length < 20 || token.length > 64) { ws.close(1008, 'guest'); return null; }
    pid = `g${sha(token).slice(0, 16)}`;
    name = guestName(m.name);
  }
  let p = players.get(pid);
  if (p?.ws && p.ws !== ws) p.ws.close(4000, 'replaced'); // newest tab wins
  p = Object.assign(p || { pid, game: null }, { name, rating, rd, guest, userId: user?.id || null, ws, ip });
  players.set(pid, p);
  sendTo(pid, { t: 'hello', me: { name, rating, rd, guest }, online: players.size });
  if (p.game) { sendTo(pid, state(p.game, pid)); if (!p.game.over) sendTo(other(p.game, pid), { t: 'opp', online: true }); }
  if (p.bug) bugBack(p);
  return p;
}

// quick reactions (src/react.js): an index into a fixed list, a few per player so nobody floods the others
const REACTIONS = 6;
const okReact = (r, pid) => Number.isInteger(r) && r >= 0 && r < REACTIONS && !limited(`react:${pid}`, 4, 8000);

function handle(me, m) {
  const g = me.game;
  if (String(m.t).startsWith('bug-')) return bugHandle(me, m);
  switch (m.t) {
    case 'seek': {
      if (!Object.hasOwn(TCS, m.tc) || (g && !g.over)) return;
      queue = queue.filter((q) => q.pid !== me.pid);
      queue.push({ pid: me.pid, tc: m.tc, at: now() });
      return sendTo(me.pid, { t: 'seeking', tc: m.tc });
    }
    case 'name':
      if (me.guest) me.name = guestName(m.name);
      return;
    case 'cancel':
      queue = queue.filter((q) => q.pid !== me.pid);
      for (const [code, inv] of invites) if (inv.host === me.pid) invites.delete(code);
      return sendTo(me.pid, { t: 'idle' });
    case 'invite': {
      if (!Object.hasOwn(TCS, m.tc) || (g && !g.over)) return;
      if (limited(`inv:${me.pid}`, 10, 600_000)) return sendTo(me.pid, { t: 'error', code: 'slow_down' });
      const code = rand(6);
      const variant = Object.hasOwn(VARIANT, m.variant) ? m.variant : 'standard';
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
    case 'react':
      // only while the other player is still on this game, not already in their next one
      if (!g || players.get(other(g, me.pid))?.game !== g || !okReact(m.r, me.pid)) return;
      return sendTo(other(g, me.pid), { t: 'react', r: m.r });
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

// Fog of War: while the game runs a player only ever receives what they can see, never the other side's moves
const fogged = (g) => !!(g.vg?.v.fog && !g.over);
function fogOf(g, pid) {
  const color = sideOf(g, pid) === 0 ? 'white' : 'black';
  const view = fogView(g.vg.pos, color);
  const lm = g.vg.lastMove();
  const last = g.vg.last && g.vg.last.before.turn !== color ? lm?.filter((k) => view.seen.includes(k)) : lm;
  return { view: { ...view, last }, sans: g.vg.sans.map((san, i) => ((i % 2 ? 'black' : 'white') === color ? san : null)) };
}

function state(g, pid) {
  return {
    t: 'game', id: g.id, color: sideOf(g, pid) === 0 ? 'white' : 'black', names: g.names, ratings: g.ratings, tc: g.tc, rated: g.rated,
    variant: g.variant, fen: g.vg?.startFen,
    ...(fogged(g) ? fogOf(g, pid) : {}),
    moves: fogged(g) ? [] : g.vg ? g.vg.ucis : g.chess.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion || '')),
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
  const msg = { t: 'move', uci: g.vg ? g.vg.ucis.at(-1) : uci, san, ply: ply(g), clock: g.clock, running: ply(g) >= 2 };
  if (g.vg?.v.fog) for (const p of [g.w, g.b]) sendTo(p, { t: 'move', ply: msg.ply, clock: msg.clock, running: msg.running, ...fogOf(g, p) });
  else both(g, msg);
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

function end(g, result, reason) {
  if (g.over) return;
  clearTimeout(g.timer);
  g.over = { result, reason };
  let ratings = null, rds = null;
  if (result !== 'aborted') {
    if (!g.vg) g.chess.setHeader('Result', result);
    const score = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5;
    const t = now();
    if (g.rated) {
      const rows = g.users.map((id) => db.prepare('SELECT rating, rd, rated_at FROM users WHERE id = ?').get(id));
      if (rows.every(Boolean)) {
        // both sides rated from the pre-game numbers, rd grown by the idle time first
        const pre = rows.map((u) => ({ r: u.rating, rd: rdNow(u.rd, u.rated_at, t) }));
        const post = [rate(pre[0], pre[1].r, pre[1].rd, score), rate(pre[1], pre[0].r, pre[0].rd, 1 - score)];
        ratings = post.map((x) => x.r);
        rds = post.map((x) => x.rd);
      }
    }
    // both ratings and the game row land together, or not at all
    tx(() => {
      if (ratings) {
        const upd = db.prepare('UPDATE users SET rating = ?, rd = ?, rated_at = ?, games = games + 1, wins = wins + ?, losses = losses + ?, draws = draws + ? WHERE id = ?');
        upd.run(ratings[0], rds[0], t, +(score === 1), +(score === 0), +(score === 0.5), g.users[0]);
        upd.run(ratings[1], rds[1], t, +(score === 0), +(score === 1), +(score === 0.5), g.users[1]);
      }
      db.prepare('INSERT INTO games (id, white, black, white_name, black_name, tc, pgn, result, reason, rated, created, white_rating, black_rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(g.id, g.users[0], g.users[1], g.names[0], g.names[1], g.tc, g.vg ? g.vg.pgn(...g.names, result) : g.chess.pgn(), result, reason, g.rated ? 1 : 0, t, ratings?.[0] ?? null, ratings?.[1] ?? null);
    });
    if (ratings) [g.w, g.b].forEach((pid, i) => { const p = players.get(pid); if (p) { p.rating = ratings[i]; p.rd = rds[i]; } });
  }
  // the fog lifts at the end: everyone gets the full game
  both(g, { t: 'end', result, reason, ratings, rds, before: g.ratings, clock: clocks(g), ...(g.vg?.v.fog ? { reveal: { fen: g.vg.startFen, moves: g.vg.ucis } } : {}) });
  setTimeout(() => {
    games.delete(g.id);
    for (const pid of [g.w, g.b]) { const p = players.get(pid); if (p?.game === g) { p.game = null; if (!p.ws) players.delete(pid); } }
  }, 10 * 60_000).unref();
}

// ---------- 2v2 rooms: four seats, seats nobody took are played by server bots ----------
// kind 'bug': bughouse on two boards. kind 'hb': Hand & Brain on one board. kind 'four': four-player chess.
// The last two have their own sections below.
const BUG_TCS = { '': null, '5+0': [5, 0], '3+2': [3, 2] };
const BUG_LEVELS = ['easy', 'medium', 'hard'];
const BUG_KINDS = ['bug', 'hb', 'four'];
const LEFT_MS = 60_000;       // a player gone this long loses the game for their team, or their lobby seat
const BOT_MS = 300;           // search budget per bot move, it runs on the server thread
// Bots think on the one server thread, so rooms are capped: past that the event loop lags and every clock
// on the server pays for it. A new guest id costs nothing, so the per-person cap counts by IP.
const ROOMS_PER_IP = 4;
const LIVE_ROOMS = 40;
const rooms = new Map();      // code -> room
const humans = (room) => room.seats.filter(Boolean);
const bugAll = (room, msg) => humans(room).forEach((pid) => sendTo(pid, msg));

function bugClocks(room) {
  if (room.kind === 'hb') return hbClocks(room);
  if (!room.clock) return null;
  const c = [...room.clock];
  if (room.match && !room.over) for (const b of [0, 1]) { const s = seatAt(b, room.match.boards[b].turn); c[s] = Math.max(0, c[s] - (now() - room.turnStart[b])); }
  return c;
}

const bugSeats = (room) => room.seats.map((p) => (p ? { name: players.get(p)?.name || 'Guest', online: !!players.get(p)?.ws } : room.match ? { bot: true } : null));
function bugState(room, pid) {
  return {
    t: 'bug', kind: room.kind, teams: room.teams, code: room.code, seat: room.seats.indexOf(pid), host: room.host === pid, tc: room.tc, level: room.level, started: !!room.match,
    seats: bugSeats(room), log: room.log, clock: bugClocks(room), over: room.over,
  };
}
const bugShow = (room) => humans(room).forEach((pid) => sendTo(pid, bugState(room, pid)));

function bugHandle(me, m) {
  const room = me.bug;
  const busy = me.game && !me.game.over;
  switch (m.t) {
    case 'bug-new': {
      if (room && !room.over) return sendTo(me.pid, bugState(room, me.pid));
      if (busy) return sendTo(me.pid, { t: 'error', code: 'in_game' });
      if (!Object.hasOwn(BUG_TCS, m.tc) || (m.kind === 'four' && m.tc)) return; // four-player is casual only
      if (limited(`inv:${me.pid}`, 10, 600_000)) return sendTo(me.pid, { t: 'error', code: 'slow_down' });
      const open = [...rooms.values()].filter((x) => !x.over);
      if (open.filter((x) => x.ip === me.ip).length >= ROOMS_PER_IP) return sendTo(me.pid, { t: 'error', code: 'slow_down' });
      if (open.filter((x) => x.match).length >= LIVE_ROOMS) return sendTo(me.pid, { t: 'error', code: 'busy' });
      const r = { code: rand(6), ip: me.ip, kind: BUG_KINDS.includes(m.kind) ? m.kind : 'bug', teams: m.kind === 'four' && m.teams === true, host: me.pid, tc: m.tc, level: BUG_LEVELS.includes(m.level) ? m.level : 'easy', seats: [null, null, null, null], match: null, log: [], clock: null, turnStart: [0, 0], timers: [0, 0], bots: [0, 0], left: new Map(), over: null };
      r.seats[m.color === 'black' ? 1 : 0] = me.pid;
      rooms.set(r.code, r);
      me.bug = r;
      return bugShow(r);
    }
    case 'bug-join': {
      const r = rooms.get(String(m.code || ''));
      if (!r) return sendTo(me.pid, { t: 'error', code: 'invite_gone' });
      if (r.seats.includes(me.pid)) { me.bug = r; return sendTo(me.pid, bugState(r, me.pid)); }
      if (r.match) return sendTo(me.pid, { t: 'error', code: 'bug_started' });
      if (busy || (room && room.match && !room.over)) return sendTo(me.pid, { t: 'error', code: 'in_game' });
      const hostSeat = r.seats.indexOf(r.host);
      const partner = r.kind === 'four' ? (hostSeat + 2) % 4 : 3 - hostSeat;
      const free = [partner, 0, 1, 2, 3].find((i) => !r.seats[i]); // the host's partner seat first
      if (free === undefined) return sendTo(me.pid, { t: 'error', code: 'bug_full' });
      if (room && !room.over) bugLeave(room, me.pid);
      r.seats[free] = me.pid;
      me.bug = r;
      return bugShow(r);
    }
    case 'bug-seat': {
      const i = Number(m.seat);
      if (!room || room.match || !Number.isInteger(i) || i < 0 || i > 3 || room.seats[i]) return;
      room.seats[room.seats.indexOf(me.pid)] = null;
      room.seats[i] = me.pid;
      return bugShow(room);
    }
    case 'bug-start':
      if (!room || room.match || room.host !== me.pid) return;
      if ([...rooms.values()].filter((x) => x.match && !x.over).length >= LIVE_ROOMS) return sendTo(me.pid, { t: 'error', code: 'busy' });
      return bugStart(room);
    case 'bug-leave': return room && !room.match && bugLeave(room, me.pid);
    case 'bug-move':
      if (!room?.match || room.over || typeof m.uci !== 'string' || !/^([a-h][1-8][a-h][1-8][qrbn]?|[PNBRQ]@[a-h][1-8])$/.test(m.uci)) return;
      if (!({ hb: hbPlay, four: fourPlay }[room.kind] || bugPlay)(room, room.seats.indexOf(me.pid), m.uci)) sendTo(me.pid, bugState(room, me.pid)); // illegal or not your turn: resync
      return;
    case 'bug-pick':
      if (room?.kind !== 'hb' || !room.match || room.over || !/^[pnbrqk]$/.test(m.role)) return;
      if (!hbPlay(room, room.seats.indexOf(me.pid), m.role)) sendTo(me.pid, bugState(room, me.pid));
      return;
    case 'bug-sync': return room && sendTo(me.pid, bugState(room, me.pid));
    case 'bug-react': {
      const seat = room?.match ? room.seats.indexOf(me.pid) : -1;
      if (seat < 0 || !okReact(m.r, me.pid)) return;
      return humans(room).forEach((pid) => pid !== me.pid && sendTo(pid, { t: 'bug-react', seat, r: m.r }));
    }
    case 'bug-resign':
      if (!room?.match || room.over) return;
      return room.kind === 'four' ? fourOut(room, room.seats.indexOf(me.pid)) : bugLose(room, room.seats.indexOf(me.pid), 'resign');
    default:
  }
}

function bugStart(room) {
  for (const pid of humans(room)) if (!players.get(pid)?.ws) bugLeave(room, pid); // gone at the start: a bot takes the seat
  if (room.kind === 'hb') return hbStart(room);
  if (room.kind === 'four') return fourStart(room);
  room.match = new Bughouse();
  if (room.tc) { const ms = BUG_TCS[room.tc][0] * 60_000; room.clock = [ms, ms, ms, ms]; }
  room.turnStart = [now(), now()];
  bugShow(room);
  bugArm(room, 0); bugArm(room, 1);
  bugBots(room);
}

// the flag timer of one board: whoever is to move there runs out of time
function bugArm(room, b) {
  clearTimeout(room.timers[b]);
  if (!room.tc || room.over) return;
  const s = seatAt(b, room.match.boards[b].turn);
  room.timers[b] = setTimeout(() => bugLose(room, s, 'time'), room.clock[s] - (now() - room.turnStart[b]));
}

/** Seat i plays uci on its own board. Returns false when the move doesn't count. */
function bugPlay(room, i, uci) {
  const [b, color] = seatOf(i);
  const g = room.match.boards[b];
  if (room.over || i < 0 || g.turn !== color) return false;
  const t = now();
  if (room.tc) {
    room.clock[i] -= t - room.turnStart[b];
    if (room.clock[i] <= 0) { bugLose(room, i, 'time'); return true; }
  }
  const san = room.match.play(b, uci);
  if (!san) { if (room.tc) room.clock[i] += t - room.turnStart[b]; return false; }
  if (room.tc) room.clock[i] += BUG_TCS[room.tc][1] * 1000;
  room.turnStart[b] = t;
  room.log.push([b, g.ucis.at(-1)]);
  bugAll(room, { t: 'bug-move', n: room.log.length, board: b, uci: g.ucis.at(-1), san, clock: bugClocks(room) });
  if (room.match.result) { bugEnd(room, room.match.result); return true; }
  bugArm(room, b);
  bugBots(room);
  return true;
}

// a bot to move on a board thinks for a human-ish while; a stuck one tries again after the other board moves
function bugBots(room) {
  for (const b of [0, 1]) {
    const i = seatAt(b, room.match.boards[b].turn);
    if (room.seats[i] || room.bots[b] || room.match.stuck(b)) continue;
    room.bots[b] = setTimeout(() => {
      room.bots[b] = 0;
      if (room.over) return;
      const g = room.match.boards[b];
      if (seatAt(b, g.turn) !== i || room.match.stuck(b)) return bugBots(room);
      bugPlay(room, i, bestMove({ variant: 'crazyhouse', fen: g.fen(), level: room.level, ms: BOT_MS }));
    }, 700 + Math.random() * 1500);
  }
}

function bugLose(room, i, reason) {
  if (room.over) return;
  if (room.kind === 'hb') return bugEnd(room, { winner: 1 - hbTeam(i), reason, color: hbTeam(i) ? 'black' : 'white' });
  const [b, color] = seatOf(i);
  room.match.lose(b, color, reason);
  bugEnd(room, room.match.result);
}

/** result: { winner: team 0 | 1 | undefined (draw), reason, ... } */
function bugEnd(room, result) {
  room.over = result;
  room.timers.forEach(clearTimeout); room.bots.forEach(clearTimeout);
  room.left.forEach(clearTimeout);
  bugAll(room, { t: 'bug-end', result: room.over, clock: bugClocks(room) });
  setTimeout(() => {
    rooms.delete(room.code);
    for (const pid of humans(room)) { const p = players.get(pid); if (p?.bug === room) { p.bug = null; if (!p.ws && !p.game) players.delete(pid); } }
  }, 10 * 60_000).unref();
}

// socket closed: phones drop sockets while the app is in the background (sending the link, say), so the seat
// waits LEFT_MS. Still gone by then: in a running game the team loses, in the lobby the seat frees up.
function bugGone(me) {
  const room = me.bug;
  if (room.over) return;
  room.left.set(me.pid, setTimeout(() => {
    room.left.delete(me.pid);
    if (players.get(me.pid)?.ws || room.over) return;
    if (room.match && room.kind === 'four') fourDrop(room, me.pid);
    else if (room.match) bugLose(room, room.seats.indexOf(me.pid), 'left');
    else bugLeave(room, me.pid);
  }, LEFT_MS));
  bugSeen(room);
}

function bugLeave(room, pid) {
  clearTimeout(room.left.get(pid));
  room.left.delete(pid);
  room.seats[room.seats.indexOf(pid)] = null;
  const p = players.get(pid);
  if (p?.bug === room) { p.bug = null; if (!p.ws && !p.game) players.delete(pid); }
  if (!humans(room).length) return rooms.delete(room.code);
  if (room.host === pid) room.host = humans(room)[0];
  bugShow(room);
}

function bugBack(p) {
  const room = p.bug;
  clearTimeout(room.left.get(p.pid));
  room.left.delete(p.pid);
  if (!room.over) bugSeen(room);
}

// who is online: the game screen only redraws names, the lobby gets the whole room
const bugSeen = (room) => (room.match ? bugAll(room, { t: 'bug-seats', seats: bugSeats(room) }) : bugShow(room));

// ---------- Hand & Brain online: one board, chess.js referee ----------
// Seats: 0 White Brain, 1 Black Brain, 2 Black Hand, 3 White Hand, so the partner is 3 - seat like bughouse
// and team 0 (seats 0 and 3) plays White. The Brain names a piece type, the Hand must move one of that type.
// room.log holds both, in order: a piece letter ('n') for a pick, a uci for a move.
const hbTeam = (i) => (i === 0 || i === 3 ? 0 : 1);
const hbSeatOf = (team, hand) => (team ? (hand ? 2 : 1) : (hand ? 3 : 0));
const ROLE_NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const hbTurn = (room) => (room.match.chess.turn() === 'w' ? 0 : 1);
// whoever acts next: the Brain before a pick, the Hand after
const hbActor = (room) => hbSeatOf(hbTurn(room), !!room.match.role);

function hbStart(room) {
  room.match = { chess: new Chess(), role: null };
  if (room.tc) { const ms = BUG_TCS[room.tc][0] * 60_000; room.clock = [ms, ms]; }
  room.turnStart = [now(), now()];
  bugShow(room);
  hbArm(room);
  hbBots(room);
}

// one clock per team, running through both the pick and the move
function hbClocks(room) {
  if (!room.clock) return null;
  const c = [...room.clock];
  if (room.match && !room.over) { const s = hbTurn(room); c[s] = Math.max(0, c[s] - (now() - room.turnStart[0])); }
  return c;
}

function hbArm(room) {
  clearTimeout(room.timers[0]);
  if (!room.tc || room.over) return;
  const s = hbTurn(room);
  room.timers[0] = setTimeout(() => bugLose(room, hbSeatOf(s, false), 'time'), room.clock[s] - (now() - room.turnStart[0]));
}

/** Seat i picks a piece letter (Brain) or plays a uci with it (Hand). Returns false when it doesn't count. */
function hbPlay(room, i, x) {
  const { chess } = room.match;
  if (room.over || i !== hbActor(room)) return false;
  const legal = chess.moves({ verbose: true });
  if (!room.match.role) {
    if (!legal.some((m) => m.piece === x)) return false;
    room.match.role = x;
    room.log.push(x);
    bugAll(room, { t: 'bug-pick', n: room.log.length, role: x });
    hbBots(room);
    return true;
  }
  const mv = legal.find((m) => m.piece === room.match.role && m.from + m.to + (m.promotion || '') === x);
  if (!mv) return false;
  const t = now(), s = hbTurn(room);
  if (room.tc) {
    room.clock[s] -= t - room.turnStart[0];
    if (room.clock[s] <= 0) { bugLose(room, i, 'time'); return true; }
    room.clock[s] += BUG_TCS[room.tc][1] * 1000;
  }
  chess.move(mv);
  room.match.role = null;
  room.turnStart[0] = t;
  room.log.push(x);
  bugAll(room, { t: 'bug-move', n: room.log.length, uci: x, san: mv.san, clock: hbClocks(room) });
  if (chess.isGameOver()) {
    const reason = chess.isCheckmate() ? 'mate' : chess.isStalemate() ? 'stalemate' : chess.isThreefoldRepetition() ? 'repetition' : chess.isInsufficientMaterial() ? 'material' : 'fifty';
    bugEnd(room, { winner: reason === 'mate' ? s : undefined, reason });
    return true;
  }
  hbArm(room);
  hbBots(room);
  return true;
}

// chessops (the bot) writes castling as king takes rook (e1h1); chess.js wants the king's square (e1g1)
function kingSquareCastle(chess, uci) {
  const p = chess.get(uci.slice(0, 2)), t = chess.get(uci.slice(2, 4));
  return p?.type === 'k' && t?.color === p.color ? `${uci.slice(0, 2)}${uci[2] > uci[0] ? 'g' : 'c'}${uci[1]}` : uci;
}

// a bot Brain names the piece of its own best move; a bot Hand finds the best move with the named piece
function hbBots(room) {
  const i = hbActor(room);
  if (room.seats[i] || room.bots[0]) return;
  room.bots[0] = setTimeout(() => {
    room.bots[0] = 0;
    if (room.over) return;
    if (hbActor(room) !== i) return hbBots(room);
    const { chess, role } = room.match;
    const uci = kingSquareCastle(chess, bestMove({ variant: 'chess960', fen: chess.fen(), level: room.level, ms: BOT_MS, role: role && ROLE_NAME[role] }));
    hbPlay(room, i, role ? uci : chess.get(uci.slice(0, 2)).type);
  }, 700 + Math.random() * 1500);
}

// ---------- four-player chess online: src/four.js referees, seat i plays army i ----------
// room.log holds moves as 'a2a3' and resignations as 'r' + seat, so a client rebuilds the game by replaying it.
// No clocks. A player who leaves mid-game hands the seat to a bot instead of losing it for everyone.
const fourUci = (s) => 'abcdefgh'[s % 8] + (Math.floor(s / 8) + 1);
const fourSq = (x) => (x.charCodeAt(1) - 49) * 8 + x.charCodeAt(0) - 97;

function fourStart(room) {
  room.match = newFour({ teams: room.teams });
  bugShow(room);
  fourBots(room);
}

// after a move or a resignation: tell everyone, then end the game or wake the bot to move
function fourNext(room, x) {
  room.log.push(x);
  bugAll(room, { t: 'bug-move', n: room.log.length, uci: x });
  const over = room.match.over;
  if (over) return bugEnd(room, { winner: over.winner ?? undefined, reason: over.why });
  fourBots(room);
}

/** Seat i plays uci. Returns false when it doesn't count. */
function fourPlay(room, i, uci) {
  const g = room.match;
  if (room.over || i !== g.turn || uci.length !== 4) return false;
  const from = fourSq(uci.slice(0, 2)), to = fourSq(uci.slice(2));
  const mv = fourMoves(g).find((x) => x.from === from && x.to === to);
  if (!mv) return false;
  fourMove(g, mv);
  fourNext(room, uci);
  return true;
}

function fourOut(room, i) {
  if (i < 0 || !room.match.alive[i]) return;
  fourResign(room.match, i);
  fourNext(room, `r${i}`);
}

// gone past the grace time: a bot takes the seat; with no one left the room just ends
function fourDrop(room, pid) {
  room.seats[room.seats.indexOf(pid)] = null;
  const p = players.get(pid);
  if (p?.bug === room) { p.bug = null; if (!p.ws && !p.game) players.delete(pid); }
  if (!humans(room).length) return bugEnd(room, { reason: 'left' });
  if (room.host === pid) room.host = humans(room)[0];
  bugSeen(room);
  fourBots(room);
}

function fourBots(room) {
  const i = room.match.turn;
  if (room.seats[i] || room.bots[0] || room.over) return;
  room.bots[0] = setTimeout(() => {
    room.bots[0] = 0;
    if (room.over) return;
    if (room.match.turn !== i || room.seats[i]) return fourBots(room);
    const mv = fourBot(fourClone(room.match), room.level);
    fourPlay(room, i, fourUci(mv.from) + fourUci(mv.to));
  }, 700 + Math.random() * 1500);
}
