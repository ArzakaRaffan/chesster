// End-to-end check of the API + game server on a temp database. Run: npm run test:server
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const ORIGIN = `http://localhost:${PORT}`;
Object.assign(process.env, { PORT, ORIGIN, HOST: '127.0.0.1', DB_PATH: join(mkdtempSync(join(tmpdir(), 'chesster-')), 'test.db'), NODE_ENV: 'test' });
const links = [];
const log = console.log;
console.log = (...a) => { const m = String(a.join(' ')).match(/https?:\/\/\S+verify\?t=[\w-]+/); if (m) links.push(m[0]); else log(...a); };
await import('../server/index.js');
await new Promise((r) => setTimeout(r, 200));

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
assert.ok(end2.ratings[0] > 800 && end2.ratings[1] < 800, `elo moved: ${end2.ratings}`);
const board = (await (await api('/api/leaderboard')).json()).players;
assert.equal(board[0].name, 'Alice_1');
const prof = await (await api('/api/u/Alice_1')).json();
assert.equal(prof.games[0].result, '1-0');

// rematch swaps colours
a.send({ t: 'rematch' }); await b.next('rematch');
b.send({ t: 'rematch' });
assert.equal((await a.next('game')).color, 'black');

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

// logout + delete
assert.equal((await api('/api/auth/logout', { method: 'POST', body: {}, cookie: cb })).status, 200);
assert.equal((await (await api('/api/me', { cookie: cb })).json()).user, null, 'logged out');
assert.equal((await api('/api/me/delete', { method: 'POST', body: {}, cookie: ca })).status, 200);
assert.equal((await api('/api/u/Alice_1')).status, 404, 'account deleted');

console.log = log;
console.log('ok: server security, email login, progress sync, matchmaking, legal-move checks, mate, invite, Elo, rematch, variants, delete');
process.exit(0);
