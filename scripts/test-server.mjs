// End-to-end check of the API + game server on a temp database. Run: npm run test:server
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import WebSocket from 'ws';
import { Chess } from 'chess.js';
import { DatabaseSync } from 'node:sqlite';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const ORIGIN = `http://localhost:${PORT}`;
Object.assign(process.env, { PORT, ORIGIN, HOST: '127.0.0.1', DB_PATH: join(mkdtempSync(join(tmpdir(), 'chesster-')), 'test.db'), NODE_ENV: 'test' });
const links = [];
const log = console.log;
console.log = (...a) => { const m = String(a.join(' ')).match(/https?:\/\/\S+verify\?t=[\w-]+/); if (m) links.push(m[0]); else log(...a); };
// a database from before Glicko (no rd column) must migrate on start
const old = new DatabaseSync(process.env.DB_PATH);
old.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, google_sub TEXT UNIQUE, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  rating INTEGER NOT NULL DEFAULT 800, games INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, draws INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
  INSERT INTO users (name, rating, created) VALUES ('Oldtimer', 1234, 1);
  CREATE TABLE progress (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data TEXT NOT NULL, updated INTEGER NOT NULL);`);
// its bot rating sits only in the progress blob, and must be copied into the new columns
old.prepare('INSERT INTO progress (user_id, data, updated) VALUES (1, ?, 1)').run(JSON.stringify({ botRating: { r: 1111, rd: 90, n: 4, at: Date.now() } }));
old.close();
await import('../server/index.js');
await new Promise((r) => setTimeout(r, 200));
// the start took a copy of the old database before migrating it
const dir = join(dirname(process.env.DB_PATH), 'backups');
const copies = readdirSync(dir);
assert.equal(copies.length, 1, 'one backup on start');
const copy = new DatabaseSync(join(dir, copies[0]));
assert.equal(copy.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'rd'), false, 'the backup is from before the migration');
assert.equal(copy.prepare('SELECT rating FROM users').get().rating, 1234);
copy.close();

const api = (path, { method = 'GET', body, cookie, origin = ORIGIN, form } = {}) => fetch(`http://127.0.0.1:${PORT}${path}`, {
  method, redirect: 'manual',
  headers: { ...(origin ? { Origin: origin } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
  body: body ? JSON.stringify(body) : form ? new URLSearchParams(form) : undefined,
});

// --- security basics ---
assert.equal((await api('/api/auth/email', { method: 'POST', body: { email: 'a@b.co' }, origin: 'https://evil.example' })).status, 403, 'CSRF: foreign origin');
assert.equal((await api('/api/auth/email', { method: 'POST', body: { email: 'not-an-email' } })).status, 400, 'bad email');
assert.equal((await api('/api/progress')).status, 401, 'progress needs login');

// --- email login ---
async function login(email) {
  assert.equal((await api('/api/auth/email', { method: 'POST', body: { email } })).status, 200);
  const t = new URL(links.at(-1)).searchParams.get('t');
  const page = await (await api(`/api/auth/email/verify?t=${t}`)).text();
  assert.match(page, /<form method="post">/, 'GET only shows a button (link scanners)');
  const r = await api('/api/auth/email/verify', { method: 'POST', form: { t } });
  assert.equal(r.status, 303);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  assert.match(r.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await api('/api/auth/email/verify', { method: 'POST', form: { t } })).status, 400, 'link is single use');
  return cookie;
}
const ca = await login('alice@example.com'), cb = await login('bob@example.com');
const meA = (await (await api('/api/me', { cookie: ca })).json()).user;
assert.equal(meA.email, 'alice@example.com');
assert.equal(meA.rating, 800);
assert.equal((await api('/api/me', { method: 'POST', body: { name: '<script>' }, cookie: ca })).status, 400, 'names are validated');
assert.equal((await api('/api/me', { method: 'POST', body: { name: 'Alice_1' }, cookie: ca })).status, 200);
assert.equal((await api('/api/me', { method: 'POST', body: { name: 'alice_1' }, cookie: cb })).status, 409, 'names are unique, case-insensitive');
assert.equal((await api('/api/me', { method: 'POST', body: { name: 'Ａlice_1' }, cookie: cb })).status, 409, 'full-width letters fold to the same name');
assert.equal((await api('/api/me', { method: 'POST', body: { name: 'Аlice_1' }, cookie: cb })).status, 400, 'a Cyrillic look-alike mixed into a Latin name is refused');
assert.equal((await api('/api/me', { method: 'POST', body: { name: 'Борис' }, cookie: cb })).status, 200, 'one script alone is fine');
assert.equal((await api('/api/progress', { method: 'PUT', body: { data: { puzzleRating: 777 } }, cookie: ca })).status, 200);
assert.equal((await (await api('/api/progress', { cookie: ca })).json()).data.puzzleRating, 777);

// --- live games ---
function client({ cookie, guest, name, origin = ORIGIN } = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) } });
  const inbox = [];
  const waiters = [];
  ws.on('message', (d) => { const m = JSON.parse(d); inbox.push(m); waiters.splice(0).forEach((w) => w()); });
  const next = async (t, ms = 4000) => {
    const end = Date.now() + ms;
    for (;;) {
      const i = inbox.findIndex((m) => m.t === t);
      if (i >= 0) return inbox.splice(i, 1)[0];
      if (Date.now() > end) throw new Error(`timeout waiting for ${t}; got ${inbox.map((m) => m.t)}`);
      await new Promise((r) => { waiters.push(r); setTimeout(r, 100); });
    }
  };
  const send = (m) => ws.send(JSON.stringify(m));
  const open = new Promise((res, rej) => { ws.on('open', () => { send({ t: 'hello', guest, name }); res(); }); ws.on('error', rej); });
  return { ws, send, next, open };
}

const evil = client({ origin: 'https://evil.example', guest: 'x'.repeat(24) });
await assert.rejects(evil.open, 'socket from another origin is refused');

const fake = client({ guest: 'guest-token-fake-123456', name: 'ALICE_1' });
await fake.open;
assert.equal((await fake.next('hello')).me.name, 'Guest', "a guest can't take a registered player's name");
fake.ws.close();

// guests: matchmaking + fool's mate, illegal + out-of-turn moves ignored
const g1 = client({ guest: 'guest-token-one-123456', name: 'Gina' }), g2 = client({ guest: 'guest-token-two-123456', name: 'Gus' });
await Promise.all([g1.open, g2.open]);
await g1.next('hello'); await g2.next('hello');
g1.send({ t: 'seek', tc: '1+0' }); g2.send({ t: 'seek', tc: '1+0' });
const [s1, s2] = await Promise.all([g1.next('game'), g2.next('game')]);
assert.equal(s1.id, s2.id);
assert.equal(s1.rated, false, 'guest games are unrated');
const W = s1.color === 'white' ? g1 : g2, B = W === g1 ? g2 : g1;
B.send({ t: 'move', uci: 'e7e5' }); // not Black's turn
W.send({ t: 'move', uci: 'e2e5' }); // illegal
assert.equal((await W.next('game')).moves.length, 0, 'illegal move -> resync, nothing played');
for (const [c, uci] of [[W, 'f2f3'], [B, 'e7e5'], [W, 'g2g4'], [B, 'd8h4']]) { c.send({ t: 'move', uci }); await W.next('move'); await B.next('move'); }
const end1 = await W.next('end');
assert.deepEqual([end1.result, end1.reason], ['0-1', 'mate']);

// accounts: invite link, resign, Elo moves both ways
const a = client({ cookie: ca }), b = client({ cookie: cb });
await Promise.all([a.open, b.open]);
assert.equal((await a.next('hello')).me.name, 'Alice_1');
await b.next('hello');
a.send({ t: 'invite', tc: '5+0', color: 'white' });
const { code } = await a.next('invite');
b.send({ t: 'join', code: 'nope' });
assert.equal((await b.next('error')).code, 'invite_gone');
b.send({ t: 'join', code });
const ga = await a.next('game');
await b.next('game');
assert.equal(ga.color, 'white');
assert.equal(ga.rated, true);
a.send({ t: 'move', uci: 'e2e4' }); await b.next('move');
b.send({ t: 'move', uci: 'e7e5' }); await a.next('move');
b.send({ t: 'resign' });
const end2 = await a.next('end');
assert.deepEqual([end2.result, end2.reason], ['1-0', 'resign']);
// Glicko: two fresh 800s (rd 350), one decisive game
assert.deepEqual([end2.ratings, end2.rds, end2.before], [[962, 638], [290, 290], [800, 800]]);
const board = (await (await api('/api/leaderboard')).json()).players;
assert.deepEqual(board.map((p) => [p.name, p.rating, p.rd]), [['Alice_1', 962, 290], [board[1].name, 638, 290]]);
assert.equal((await (await api('/api/me', { cookie: ca })).json()).user.rd, 290);
assert.deepEqual((({ rating, rd }) => [rating, rd])((await (await api('/api/u/Oldtimer')).json()).user), [1234, 350], 'old users keep rating, get rd 350');
assert.deepEqual((({ rating, games }) => [rating, games])((await (await api('/api/u/Oldtimer')).json()).bot), [1111, 4], 'old bot ratings move into their columns');
// bot standings come from synced progress; junk values stay off the list
await api('/api/progress', { method: 'PUT', body: { data: { botRating: { r: '9999', rd: 50, n: 3 } } }, cookie: ca });
await api('/api/progress', { method: 'PUT', body: { data: { botRating: { r: 1100, rd: 200, n: 3, at: Date.now() } } }, cookie: cb });
// Oldtimer (rd 90, settled) ranks above bob (rd 200, provisional) whatever the numbers
assert.deepEqual((await (await api('/api/leaderboard')).json()).bots.map((p) => [p.name, p.rating, p.rd, p.games]), [['Oldtimer', 1111, 90, 4], [board[1].name, 1100, 200, 3]]);
// idle time grows rd: a settled 962 untouched for a year is provisional again and drops below a fresh settled 638
const side = new DatabaseSync(process.env.DB_PATH);
side.prepare('UPDATE users SET rd = 50, rated_at = ? WHERE name = ?').run(Date.now() - 365 * 864e5, 'Alice_1');
side.prepare('UPDATE users SET rd = 60, rated_at = ? WHERE name = ?').run(Date.now(), board[1].name);
assert.deepEqual((await (await api('/api/leaderboard')).json()).players.map((p) => [p.name, p.rd]), [[board[1].name, 60], ['Alice_1', 350]]);
assert.equal((await (await api('/api/me', { cookie: ca })).json()).user.rd, 350);
side.close();
assert.deepEqual((await (await api(`/api/u/${board[1].name}`)).json()).bot, { id: board[1].id, name: board[1].name, rating: 1100, rd: 200, games: 3 });
const prof = await (await api('/api/u/Alice_1')).json();
assert.equal(prof.games[0].result, '1-0');
assert.deepEqual([prof.history.map((h) => h[1]), prof.games[0].white_rating, prof.games[0].black_rating, prof.bot], [[962], 962, 638, null]);
assert.equal(prof.games[0].variant, 0);
const one = (await (await api(`/api/games/${prof.games[0].id}`)).json()).game;
const fromApi = new Chess();
fromApi.loadPgn(one.pgn);
assert.deepEqual([one.white_name, fromApi.history()], ['Alice_1', ['e4', 'e5']], 'a listed game opens with its moves');
assert.equal((await api('/api/games/nope')).status, 404);

// rematch swaps colours
a.send({ t: 'rematch' }); await b.next('rematch');
b.send({ t: 'rematch' });
assert.equal((await a.next('game')).color, 'black');
await b.next('game');

// quick reactions: relayed to the opponent as an index; bad indexes and floods are dropped
a.send({ t: 'react', r: 9 }); a.send({ t: 'react', r: '1' });
for (let i = 0; i < 5; i++) a.send({ t: 'react', r: i });
const reacts = [];
for (let i = 0; i < 4; i++) reacts.push((await b.next('react')).r);
assert.deepEqual(reacts, [0, 1, 2, 3], 'four reactions arrive in order');
await assert.rejects(b.next('react', 600), 'the fifth within 8 s is dropped');

// party variants by invite: unrated, refereed with the variant's own rules
const h1 = client({ guest: 'guest-token-three-12345', name: 'Hana' }), h2 = client({ guest: 'guest-token-four-123456', name: 'Hugo' });
await Promise.all([h1.open, h2.open]);
await h1.next('hello'); await h2.next('hello');
h1.send({ t: 'invite', tc: '3+2', color: 'white', variant: 'threeCheck' });
const inv3 = await h1.next('invite');
assert.equal(inv3.variant, 'threeCheck');
h2.send({ t: 'join', code: inv3.code });
const [v1, v2] = await Promise.all([h1.next('game'), h2.next('game')]);
assert.deepEqual([v1.variant, v1.color, v2.color, v1.rated], ['threeCheck', 'white', 'black', false]);
assert.match(v1.fen, / 3\+3 /);
const play = async (moves) => { for (const [c, uci] of moves) { c.send({ t: 'move', uci }); await h1.next('move'); await h2.next('move'); } };
await play([[h1, 'e2e4'], [h2, 'e7e5'], [h1, 'f1c4'], [h2, 'd7d6'], [h1, 'c4f7'], [h2, 'e8f7'], [h1, 'd1h5'], [h2, 'g7g6'], [h1, 'h5f5']]);
const end3 = await h1.next('end');
assert.deepEqual([end3.result, end3.reason], ['1-0', 'checks'], 'third check wins');

h1.send({ t: 'invite', tc: '3+2', color: 'white', variant: 'crazyhouse' });
h2.send({ t: 'join', code: (await h1.next('invite')).code });
await Promise.all([h1.next('game'), h2.next('game')]);
h1.send({ t: 'move', uci: 'P@e4' });
assert.equal((await h1.next('game')).moves.length, 0, 'empty pocket: drop refused');
await play([[h1, 'e2e4'], [h2, 'd7d5'], [h1, 'e4d5'], [h2, 'd8d5'], [h1, 'P@c4']]);
h1.send({ t: 'move', uci: 'P@e4' }); // not White's turn: ignored
h2.send({ t: 'move', uci: 'P@e6' });
const drop = await h1.next('move');
assert.deepEqual([drop.uci, drop.ply], ['P@e6', 6], 'black drops its captured pawn, out-of-turn drop never landed');
await h2.next('move');
h2.send({ t: 'resign' });
assert.deepEqual([(await h1.next('end')).reason], ['resign']);
h1.send({ t: 'invite', tc: '3+2', variant: 'no-such-thing' });
assert.equal((await h1.next('invite')).variant, 'standard', 'unknown variant falls back to normal chess');
h1.send({ t: 'cancel' }); await h1.next('idle');

// Fog of War: each side only gets its own view, the game is revealed at the end
const f1 = client({ guest: 'guest-token-five-1234567', name: 'Fia' }), f2 = client({ guest: 'guest-token-six-12345678', name: 'Fox' });
await Promise.all([f1.open, f2.open]);
await f1.next('hello'); await f2.next('hello');
f1.send({ t: 'invite', tc: '3+2', color: 'white', variant: 'fog' });
f2.send({ t: 'join', code: (await f1.next('invite')).code });
const [fw, fb] = await Promise.all([f1.next('game'), f2.next('game')]);
assert.equal(fb.view.fen.split(' ')[0], 'rnbqkbnr/pppppppp/8/8/8/8/8/8', 'black cannot see the white army');
assert.equal(fw.view.fen.split(' ')[2], 'KQ', "white does not learn black's castling rights");
assert.deepEqual([fw.moves, fb.moves], [[], []]);
f1.send({ t: 'move', uci: 'e2e4' });
const [mw, mb] = await Promise.all([f1.next('move'), f2.next('move')]);
assert.deepEqual([mw.sans, mb.sans, mb.uci, mb.san], [['e4'], [null], undefined, undefined], "black is told a move happened, not which");
for (const [c, uci] of [[f2, 'f7f6'], [f1, 'd1h5'], [f2, 'e8f7']]) { c.send({ t: 'move', uci }); await f1.next('move'); await f2.next('move'); }
f1.send({ t: 'move', uci: 'h5f7' });
const fend = await f2.next('end');
assert.deepEqual([fend.result, fend.reason, fend.reveal.moves.length], ['1-0', 'king', 5], 'taking the king wins, then the fog lifts');

// Bughouse room: seats, bot fill, two boards in one move order, team result
const q1 = client({ guest: 'guest-token-bug-one-12345', name: 'Ana' }), q2 = client({ guest: 'guest-token-bug-two-12345', name: 'Bob' });
const q3 = client({ guest: 'guest-token-bug-three-1234', name: 'Cia' }), q4 = client({ guest: 'guest-token-bug-four-12345', name: 'Dio' });
await Promise.all([q1.open, q2.open, q3.open, q4.open]);
await Promise.all([q1, q2, q3, q4].map((c) => c.next('hello')));
q2.send({ t: 'bug-join', code: 'nope00' });
assert.equal((await q2.next('error')).code, 'invite_gone');
q1.send({ t: 'bug-new', tc: '3+2', color: 'white', level: 'easy' });
const room = await q1.next('bug');
assert.deepEqual([room.seat, room.host, room.started], [0, true, false]);
q2.send({ t: 'bug-join', code: room.code });
assert.equal((await q2.next('bug')).seat, 3, "first guest gets the host's partner seat");
q3.send({ t: 'bug-join', code: room.code });
assert.equal((await q3.next('bug')).seat, 1);
q3.send({ t: 'bug-seat', seat: 2 });
assert.equal((await q3.next('bug')).seat, 2, 'free seats can be swapped before the start');
const until = async (c, t, ok) => { for (;;) { const m = await c.next(t); if (ok(m)) return m; } };
q3.ws.close();
const away = await until(q1, 'bug', (m) => m.seats[2] && !m.seats[2].online);
assert.equal(away.seats[2].name, 'Cia', 'a dropped socket keeps its lobby seat for a while');
const q3b = client({ guest: 'guest-token-bug-three-1234', name: 'Cia' });
await q3b.open; await q3b.next('hello');
q3b.send({ t: 'bug-join', code: room.code });
assert.equal((await q3b.next('bug')).seat, 2, 'coming back gets the same seat');
q4.send({ t: 'bug-new', tc: 'toString' });
q4.send({ t: 'bug-join', code: room.code });
const q4in = await q4.next('bug');
assert.deepEqual([q4in.code, q4in.seat], [room.code, 1], "an inherited key is no time control, so no room was made");
q4.send({ t: 'bug-leave' });
await until(q1, 'bug', (m) => m.seats[1] === null && m.seats[2]?.online);
q3b.send({ t: 'bug-start' }); // only the host starts
q1.send({ t: 'bug-start' });
const [st1] = await Promise.all([q1, q2, q3b].map(async (c) => { for (;;) { const m = await c.next('bug'); if (m.started) return m; } }));
assert.deepEqual(st1.seats[1], { bot: true }, 'empty seat 1 became a bot');
// white's clocks already run when the start goes out, so a slow machine can lose a millisecond or two before it's sent
assert.ok(st1.clock.length === 4 && st1.clock.every((ms) => ms > 179_000 && ms <= 180_000), `full clocks at the start: ${st1.clock}`);
q4.send({ t: 'bug-join', code: room.code });
assert.equal((await q4.next('error')).code, 'bug_started');
const moveOn = async (c, board) => { for (;;) { const m = await c.next('bug-move'); if (m.board === board) return m; } };
q1.send({ t: 'bug-move', uci: 'e2e4' });
assert.equal((await moveOn(q2, 0)).uci, 'e2e4', 'board 0 moves reach the other board');
q1.send({ t: 'bug-move', uci: 'd2d4' }); // the bot is to move there now
assert.equal((await q1.next('bug')).log.length >= 1, true, 'out-of-turn move: resync');
const botMove = await moveOn(q1, 0);
assert.match(botMove.uci, /^[a-h][1-8][a-h][1-8]/, 'the bot answers on board 0');
for (const [c, uci] of [[q3b, 'e2e4'], [q2, 'd7d5'], [q3b, 'e4d5']]) { c.send({ t: 'bug-move', uci }); await moveOn(q1, 1); }
q2.send({ t: 'bug-move', uci: 'P@e6' }); // Bob's pawn was sent to the bot's pocket, Bob has none
const sync2 = await q2.next('bug');
assert.equal(sync2.log.filter(([b]) => b === 1).length, 3, 'drop from an empty pocket refused');
q3b.ws.close();
const seen = await q1.next('bug-seats');
assert.equal(seen.seats[2].online, false, 'teammates see who dropped out');
q2.send({ t: 'bug-resign' });
const bend = await q1.next('bug-end');
assert.deepEqual([bend.result.winner, bend.result.reason, bend.result.board], [1, 'resign', 1], 'resigning loses for the whole team');

// Hand & Brain room: Brain names the piece, Hand moves it, bots fill the other team
const hb1 = client({ guest: 'guest-token-hb-one-123456', name: 'Hana' }), hb2 = client({ guest: 'guest-token-hb-two-123456', name: 'Hadi' });
await Promise.all([hb1.open, hb2.open]);
await Promise.all([hb1.next('hello'), hb2.next('hello')]);
hb1.send({ t: 'bug-new', kind: 'hb', tc: '5+0', color: 'white', level: 'easy' });
const hroom = await hb1.next('bug');
assert.deepEqual([hroom.kind, hroom.seat], ['hb', 0], 'host is the White Brain');
hb2.send({ t: 'bug-join', code: hroom.code });
assert.equal((await hb2.next('bug')).seat, 3, 'partner seat is the White Hand');
hb1.send({ t: 'bug-start' });
const hst = await until(hb2, 'bug', (m) => m.started);
await until(hb1, 'bug', (m) => m.started);
assert.deepEqual([hst.clock, hst.seats[1], hst.seats[2]], [[300000, 300000], { bot: true }, { bot: true }]);
hb2.send({ t: 'bug-pick', role: 'p' });
assert.equal((await hb2.next('bug')).log.length, 0, 'only the Brain picks');
hb1.send({ t: 'bug-pick', role: 'q' });
assert.equal((await hb1.next('bug')).log.length, 0, 'a piece with no legal move cannot be named');
hb1.send({ t: 'bug-pick', role: 'n' });
assert.equal((await hb2.next('bug-pick')).role, 'n');
hb2.send({ t: 'bug-move', uci: 'e2e4' });
assert.equal((await hb2.next('bug')).log.join(), 'n', 'the Hand must move the named piece');
hb1.send({ t: 'bug-move', uci: 'g1f3' });
assert.equal((await hb1.next('bug')).log.join(), 'n', 'only the Hand moves');
hb2.send({ t: 'bug-move', uci: 'g1f3' });
assert.deepEqual(((m) => [m.uci, m.san, m.n])(await hb1.next('bug-move')), ['g1f3', 'Nf3', 2]);
const botPick = await until(hb1, 'bug-pick', (m) => m.n === 3);
const botReply = await until(hb1, 'bug-move', (m) => m.n === 4);
assert.ok('pnbrqk'.includes(botPick.role) && botReply.n === 4, 'the bot Brain names a piece, the bot Hand moves it');
const replay = new Chess();
replay.move('Nf3');
assert.equal(replay.move(botReply.san).piece, botPick.role, 'with the named piece');
hb1.send({ t: 'bug-resign' });
const hend = await hb2.next('bug-end');
assert.deepEqual([hend.result.winner, hend.result.reason], [1, 'resign'], 'White resigned: team 1 wins');

// four-player room: the server referees, bots move the empty seats, a resignation can come out of turn
const fp1 = client({ guest: 'guest-token-four-one-123456', name: 'Fani' }), fp2 = client({ guest: 'guest-token-four-two-123456', name: 'Fadil' });
await Promise.all([fp1.open, fp2.open]);
await Promise.all([fp1.next('hello'), fp2.next('hello')]);
fp1.send({ t: 'bug-new', kind: 'four', tc: '5+0' });
fp1.send({ t: 'bug-new', kind: 'four', tc: '', teams: true, level: 'easy' });
const froom = await fp1.next('bug');
assert.deepEqual([froom.kind, froom.teams, froom.seat], ['four', true, 0], 'four-player is casual only, the host plays Red');
fp2.send({ t: 'bug-join', code: froom.code });
assert.equal((await fp2.next('bug')).seat, 2, 'the partner seat is across the board');
fp1.send({ t: 'bug-start' });
await until(fp1, 'bug', (m) => m.started);
const fst = await until(fp2, 'bug', (m) => m.started);
assert.deepEqual([fst.seats[1], fst.seats[3], fst.log], [{ bot: true }, { bot: true }, []]);
fp2.send({ t: 'bug-move', uci: 'h7h6' });
assert.equal((await fp2.next('bug')).log.length, 0, 'not your turn');
fp1.send({ t: 'bug-move', uci: 'a2a4' });
assert.equal((await fp1.next('bug')).log.length, 0, 'pawns step one square');
fp1.send({ t: 'bug-move', uci: 'a2a3' });
assert.deepEqual(((m) => [m.uci, m.n])(await fp2.next('bug-move')), ['a2a3', 1]);
const fbot = await until(fp2, 'bug-move', (m) => m.n === 2);
assert.match(fbot.uci, /^[a-h][1-8][a-h][1-8]$/, 'the bot plays Blue');
fp2.send({ t: 'bug-move', uci: 'h7h6' });
assert.equal((await until(fp1, 'bug-move', (m) => m.n === 3)).uci, 'h7h6');
fp2.send({ t: 'bug-react', r: 0 });
assert.deepEqual(((m) => [m.seat, m.r])(await fp1.next('bug-react')), [2, 0], 'a reaction reaches the room with the seat');
await assert.rejects(fp2.next('bug-react', 400), 'no echo to the sender');
fp1.send({ t: 'bug-resign' });
assert.equal((await until(fp2, 'bug-move', (m) => m.uci === 'r0')).uci, 'r0', 'Red resigns, out of turn too');
fp2.send({ t: 'bug-resign' });
const fourEnd = await fp1.next('bug-end');
assert.deepEqual([fourEnd.result.winner, fourEnd.result.reason], [1, 'king'], 'both of team 1 left: team 2 wins');

// a new guest id is free, so open rooms are capped per IP (bots think on the server thread)
const crowd = Array.from({ length: 5 }, (_, i) => client({ guest: `guest-token-crowd-${i}-123456`, name: `C${i}` }));
await Promise.all(crowd.map((c) => c.open));
await Promise.all(crowd.map((c) => c.next('hello')));
for (const c of crowd.slice(0, 4)) { c.send({ t: 'bug-new', tc: '' }); await c.next('bug'); }
crowd[4].send({ t: 'bug-new', tc: '' });
assert.equal((await crowd[4].next('error')).code, 'slow_down', 'fifth open room from one IP is refused');
crowd.forEach((c) => c.send({ t: 'bug-leave' }));

// keys from Object.prototype are not time controls or variants: two such seeks used to crash the pairing loop
const [pr1, pr2] = crowd;
for (const c of [pr1, pr2]) c.send({ t: 'seek', tc: 'constructor' });
pr1.send({ t: 'invite', tc: 'toString', variant: '__proto__' });
await new Promise((r) => setTimeout(r, 1500)); // the pairing loop runs every second
assert.equal((await api('/api/leaderboard')).status, 200, 'server still up');
pr1.send({ t: 'seek', tc: '3+2' });
assert.equal((await pr1.next('seeking')).tc, '3+2', 'only real time controls are queued');
pr1.send({ t: 'cancel' });

// --- games from Lichess and Chess.com (the sites answer from here, the rest is real) ---
{
  const real = globalThis.fetch, asked = [];
  const sites = {
    'https://api.chess.com/pub/player/dina/games/archives': { archives: ['2026/09', '2026/10', '2026/11', '2026/12'].map((m) => `https://api.chess.com/pub/player/dina/games/${m}`) },
    'https://api.chess.com/pub/player/dina/games/2026/12': { games: [1, 2].map((n) => ({ url: `https://www.chess.com/game/live/${n}`, pgn: '1. e4 {[%clk 0:03:00]} 1... e5 0-1', rules: 'chess', time_class: 'blitz', end_time: n, white: { username: 'Dina', rating: 700 }, black: { username: 'Opp', rating: 710 } })) },
    'https://api.chess.com/pub/player/dina/games/2026/11': { games: [{ url: 'x', pgn: '1. e4 e5 0-1', rules: 'bughouse', white: { username: 'Dina' }, black: { username: 'Opp' } }] },
    'https://api.chess.com/pub/player/dina/games/2026/10': { games: [] },
  };
  globalThis.fetch = async (url, init) => {
    const { hostname, pathname, href } = new URL(url);
    if (hostname === '127.0.0.1') return real(url, init);
    asked.push(href);
    if (hostname === 'lichess.org') {
      if (pathname.endsWith('/nobody')) return new Response('', { status: 404 });
      return new Response(['standard', 'atomic'].map((variant, i) => JSON.stringify({ id: `g${i}`, variant, speed: 'rapid', createdAt: 5, moves: 'd4 d5', players: { white: { aiLevel: 3 }, black: { user: { name: 'Dina' }, rating: 900 } } })).join('\n'));
    }
    return Response.json(sites[href]);
  };
  const get = async (query) => { const r = await api(`/api/import?${query}`); return [r.status, await r.json()]; };
  const [status, { games }] = await get('site=chesscom&player=Dina');
  assert.equal(status, 200);
  assert.deepEqual(games.map((g) => [g.url.at(-1), g.color, g.opp, g.elo, g.at]), [['2', 'white', 'Opp', 710, 2000], ['1', 'white', 'Opp', 710, 1000]], 'newest first, no variants');
  assert.equal(asked.length, 4, 'the list and three months, not the fourth');
  await get('site=chesscom&player=DINA');
  assert.equal(asked.length, 4, 'the second time comes from memory');
  assert.deepEqual((await get('site=lichess&player=dina'))[1].games, [{ pgn: 'd4 d5', color: 'black', opp: 'Stockfish 3', elo: '', speed: 'rapid', at: 5, url: 'https://lichess.org/g0' }]);
  assert.deepEqual(await get('site=lichess&player=nobody'), [404, { error: 'no_player' }]);
  for (const bad of ['site=constructor&player=dina', 'site=lichess&player=..%2F..%2Fx', 'site=lichess&player=a%3Fb', 'site=lichess', '']) assert.equal((await get(bad))[0], 400, `refused: ${bad}`);
  let last;
  for (let i = 0; i < 9; i++) last = await get(`site=lichess&player=player${i}`);
  assert.deepEqual(last, [429, { error: 'slow_down' }], 'ten lookups in ten minutes per visitor');
  globalThis.fetch = real;
}

// logout + delete
assert.equal((await api('/api/auth/logout', { method: 'POST', body: {}, cookie: cb })).status, 200);
assert.equal((await (await api('/api/me', { cookie: cb })).json()).user, null, 'logged out');
assert.equal((await api('/api/me/delete', { method: 'POST', body: {}, cookie: ca })).status, 200);
assert.equal((await api('/api/u/Alice_1')).status, 404, 'account deleted');

console.log = log;
console.log('ok: server security, email login, progress sync, matchmaking, legal-move checks, mate, invite, Elo, rematch, variants, fog of war, bughouse, hand & brain, four-player, room caps, game import, delete');
process.exit(0);
