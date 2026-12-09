// Accounts: Google sign-in and passwordless email links. Sessions are random tokens in an HttpOnly
// cookie; only their SHA-256 is stored, so a leaked database can't be used to log in.
import { db, freeName, PUBLIC_USER, tx, botStanding } from './db.js';
import { rdNow, DRIFT, PROVISIONAL, HISTORY } from '../src/glicko.js';
import { env, ORIGIN, PROD, rand, sha, now, cookies, setCookie, send, redirect, readBody, limited, ipOf, HttpError, NAME_RE, nameForm, okName } from './util.js';

const DAY = 864e5;
const SESSION_DAYS = 30;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

export function userOf(req) {
  const sid = cookies(req).sid;
  if (!sid || sid.length > 100) return null;
  return db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires > ?`).get(sha(sid), now()) || null;
}
// bot ratings come from synced progress (see botStanding in db.js)
// (a subquery, so rating / rd below mean the bot columns and not the users table's own online ones)
const BOT_RATINGS = 'SELECT * FROM (SELECT id, name, bot_rating AS rating, bot_rd AS rd, bot_games AS games, bot_at AS at FROM users) WHERE rating IS NOT NULL';
const standing = (u, t) => ({ id: u.id, name: u.name, rating: u.rating, rd: rdNow(u.rd, u.at, t), games: u.games });
const me = (u) => (u ? { id: u.id, name: u.name, email: u.email, rating: u.rating, rd: rdNow(u.rd, u.rated_at), games: u.games, wins: u.wins, losses: u.losses, draws: u.draws, google: !!u.google_sub } : null);

function startSession(res, userId) {
  const token = rand();
  db.prepare('INSERT INTO sessions (hash, user_id, expires) VALUES (?, ?, ?)').run(sha(token), userId, now() + SESSION_DAYS * DAY);
  setCookie(res, 'sid', token, { maxAge: SESSION_DAYS * 86400 });
}
const createUser = (fields) => db.prepare('INSERT INTO users (email, google_sub, name, created) VALUES (?, ?, ?, ?)')
  .run(fields.email ?? null, fields.google_sub ?? null, freeName(fields.name), now()).lastInsertRowid;

async function turnstileOk(token, ip) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token), remoteip: ip }),
  }).then((x) => x.json()).catch(() => ({}));
  return !!r.success;
}

async function sendMail(to, subject, html) {
  if (!env.RESEND_API_KEY) {
    if (PROD) throw new HttpError(503, 'mail_not_configured');
    console.log(`[dev] mail to ${to}: ${subject}\n${html.match(/href="([^"]+)"/)?.[1]}`);
    return;
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM || 'Chesster <noreply@trackster.dev>', to: [to], subject, html }),
  });
  if (!r.ok) { console.error('resend failed', r.status); throw new HttpError(502, 'mail_failed'); }
}

const page = (title, body) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>body{font:17px/1.5 Georgia,serif;background:#f3ecdc;color:#1a1714;display:grid;place-items:center;min-height:100vh;margin:0}
main{max-width:420px;padding:24px;text-align:center}button{font:inherit;padding:12px 22px;background:#1a1714;color:#f9f5ea;border:0;cursor:pointer}a{color:#b3261e}</style><main>${body}</main>`;

/** Routes under /api/auth and /api/me. Returns true when handled. */
export async function authRoutes(req, res, url) {
  const p = url.pathname, m = req.method, ip = ipOf(req);

  if (p === '/api/me' && m === 'GET') return send(res, 200, { user: me(userOf(req)), google: !!env.GOOGLE_CLIENT_ID, turnstile: env.TURNSTILE_SITE_KEY || null }), true;

  if (p === '/api/me' && m === 'POST') {
    const u = userOf(req);
    if (!u) throw new HttpError(401, 'login');
    const name = nameForm((await readBody(req)).name);
    if (!okName(name)) throw new HttpError(400, 'bad_name');
    if (limited(`name:${u.id}`, 5, 3600_000)) throw new HttpError(429, 'slow_down');
    const taken = db.prepare('SELECT id FROM users WHERE name = ?').get(name);
    if (taken && taken.id !== u.id) throw new HttpError(409, 'name_taken');
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, u.id);
    return send(res, 200, { user: me({ ...u, name }) }), true;
  }

  if (p === '/api/me/delete' && m === 'POST') {
    const u = userOf(req);
    if (!u) throw new HttpError(401, 'login');
    db.prepare('DELETE FROM users WHERE id = ?').run(u.id); // sessions + progress cascade; finished games keep the old name
    setCookie(res, 'sid', '', { maxAge: 0 });
    return send(res, 200, { ok: true }), true;
  }

  if (p === '/api/auth/logout' && m === 'POST') {
    const sid = cookies(req).sid;
    if (sid) db.prepare('DELETE FROM sessions WHERE hash = ?').run(sha(sid));
    setCookie(res, 'sid', '', { maxAge: 0 });
    return send(res, 200, { ok: true }), true;
  }

  // ---- email link ----
  if (p === '/api/auth/email' && m === 'POST') {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, 'bad_email');
    if (limited(`mail-ip:${ip}`, 5, 15 * 60_000) || limited(`mail:${email}`, 3, 15 * 60_000)) throw new HttpError(429, 'slow_down');
    if (!(await turnstileOk(body.turnstile, ip))) throw new HttpError(403, 'captcha');
    const token = rand();
    db.prepare('INSERT INTO login_tokens (hash, email, expires) VALUES (?, ?, ?)').run(sha(token), email, now() + 15 * 60_000);
    const link = `${ORIGIN}/api/auth/email/verify?t=${token}`;
    await sendMail(email, 'Link masuk Chesster / Your Chesster sign-in link',
      `<p>Klik untuk masuk ke Chesster (berlaku 15 menit):<br>Click to sign in to Chesster (valid for 15 minutes):</p>
       <p><a href="${link}">${link}</a></p><p style="color:#666">Nggak minta link ini? Abaikan aja. / Didn't ask for this? Just ignore it.</p>`);
    return send(res, 200, { ok: true }), true; // same answer whether or not the address has an account
  }
  // GET only shows a button: mail scanners that prefetch links must not burn the token
  if (p === '/api/auth/email/verify' && m === 'GET') {
    const t = String(url.searchParams.get('t') || '').replace(/[^\w-]/g, '');
    return send(res, 200, page('Chesster', `<h1>Chesster</h1><form method="post"><input type="hidden" name="t" value="${t}"><button>Masuk / Sign in</button></form>`)), true;
  }
  if (p === '/api/auth/email/verify' && m === 'POST') {
    const { t } = await readBody(req);
    const row = t && db.prepare('DELETE FROM login_tokens WHERE hash = ? AND expires > ? RETURNING email').get(sha(String(t)), now());
    if (!row) return send(res, 400, page('Chesster', `<p>Link-nya udah kedaluwarsa atau udah dipakai. / This link expired or was already used.</p><p><a href="${ORIGIN}/#/account">Minta link baru / Get a new link</a></p>`)), true;
    const u = db.prepare('SELECT id FROM users WHERE email = ?').get(row.email);
    startSession(res, u ? u.id : createUser({ email: row.email, name: row.email.split('@')[0] }));
    return redirect(res, `${ORIGIN}/#/account`), true;
  }

  // ---- Google ----
  if (p === '/api/auth/google' && m === 'GET') {
    if (!env.GOOGLE_CLIENT_ID) throw new HttpError(404, 'google_off');
    if (limited(`g:${ip}`, 20, 15 * 60_000)) throw new HttpError(429, 'slow_down');
    const state = rand(16);
    setCookie(res, 'g_state', state, { maxAge: 600, path: '/api/auth/google' });
    const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${ORIGIN}/api/auth/google/callback`, response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account' });
    return redirect(res, `https://accounts.google.com/o/oauth2/v2/auth?${q}`), true;
  }
  if (p === '/api/auth/google/callback' && m === 'GET') {
    const state = cookies(req).g_state;
    setCookie(res, 'g_state', '', { maxAge: 0, path: '/api/auth/google' });
    if (!state || state !== url.searchParams.get('state') || !url.searchParams.get('code')) return redirect(res, `${ORIGIN}/#/account?err=google`), true;
    const tok = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: `${ORIGIN}/api/auth/google/callback`, grant_type: 'authorization_code' }),
    }).then((r) => r.json()).catch(() => ({}));
    const info = tok.access_token && await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${tok.access_token}` } }).then((r) => r.json()).catch(() => null);
    if (!info?.sub || !info.email_verified) return redirect(res, `${ORIGIN}/#/account?err=google`), true;
    const email = String(info.email).toLowerCase();
    let u = db.prepare('SELECT id FROM users WHERE google_sub = ?').get(info.sub);
    if (!u) {
      u = db.prepare('SELECT id FROM users WHERE email = ?').get(email); // same verified email: link the accounts
      if (u) db.prepare('UPDATE users SET google_sub = ? WHERE id = ?').run(info.sub, u.id);
    }
    startSession(res, u ? u.id : createUser({ email, google_sub: info.sub, name: info.given_name || info.name || email.split('@')[0] }));
    return redirect(res, `${ORIGIN}/#/account`), true;
  }

  // ---- progress sync (the whole localStorage blob) ----
  if (p === '/api/progress') {
    const u = userOf(req);
    if (!u) throw new HttpError(401, 'login');
    if (m === 'GET') {
      const row = db.prepare('SELECT data, updated FROM progress WHERE user_id = ?').get(u.id);
      return send(res, 200, row ? { data: JSON.parse(row.data), updated: row.updated } : { data: null }), true;
    }
    if (m === 'PUT') {
      if (limited(`prog:${u.id}`, 60, 60_000)) throw new HttpError(429, 'slow_down');
      const { data } = await readBody(req, 512 * 1024);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpError(400, 'bad_data');
      const t = now();
      const bot = botStanding(data.botRating) || [null, null, null, null];
      tx(() => {
        db.prepare('INSERT INTO progress (user_id, data, updated) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated = excluded.updated').run(u.id, JSON.stringify(data), t);
        db.prepare('UPDATE users SET bot_rating = ?, bot_rd = ?, bot_games = ?, bot_at = ? WHERE id = ?').run(...bot, u.id);
      });
      return send(res, 200, { updated: t }), true;
    }
  }

  // ---- public ----
  if (p === '/api/leaderboard' && m === 'GET') {
    // provisional ratings (rd today over 110, idle days included) rank below settled ones; rd^2 > 110^2 avoids sqrt in SQL
    const t = now(), provisional = `rd * rd + ${DRIFT} * (? - COALESCE(at, ?)) / 864e5 > ${PROVISIONAL * PROVISIONAL}`;
    const players = db.prepare(`SELECT *, rated_at AS at FROM users WHERE games > 0 ORDER BY ${provisional}, rating DESC LIMIT 50`).all(t, t);
    const bots = db.prepare(`${BOT_RATINGS} ORDER BY ${provisional}, rating DESC LIMIT 50`).all(t, t);
    return send(res, 200, { players: players.map((u) => standing(u, t)), bots: bots.map((u) => standing(u, t)) }), true;
  }
  const prof = p.match(/^\/api\/u\/([^/]{1,120})$/);
  if (prof && m === 'GET') {
    let name = '';
    try { name = decodeURIComponent(prof[1]); } catch { /* bad escape */ }
    if (!NAME_RE.test(name)) throw new HttpError(404, 'no_user');
    const u = db.prepare(`SELECT ${PUBLIC_USER}, rated_at FROM users WHERE name = ?`).get(name);
    if (!u) throw new HttpError(404, 'no_user');
    const { rated_at: at, ...pub } = u;
    const games = db.prepare(`SELECT id, white_name, black_name, tc, result, reason, rated, created, white_rating, black_rating, pgn LIKE '[Variant %' AS variant FROM games WHERE white = ? OR black = ? ORDER BY created DESC LIMIT 20`).all(u.id, u.id);
    // [time, rating after] for every rated game, oldest first, capped like the client's own history
    const history = db.prepare(`SELECT created, CASE WHEN white = ? THEN white_rating ELSE black_rating END AS r FROM games
      WHERE rated = 1 AND white_rating IS NOT NULL AND (white = ? OR black = ?) ORDER BY created DESC LIMIT ${HISTORY}`).all(u.id, u.id, u.id).reverse().map((h) => [h.created, h.r]);
    const bot = db.prepare(`${BOT_RATINGS} AND id = ?`).get(u.id);
    return send(res, 200, { user: { ...pub, rd: rdNow(u.rd, at) }, games, history, bot: bot ? standing(bot, now()) : null }), true;
  }
  // one finished game's moves, for the review screen; games are public like the profiles that list them
  const one = p.match(/^\/api\/games\/([\w-]{1,40})$/);
  if (one && m === 'GET') {
    const g = db.prepare('SELECT id, white_name, black_name, white_rating, black_rating, result, pgn FROM games WHERE id = ?').get(one[1]);
    if (!g) throw new HttpError(404, 'no_game');
    return send(res, 200, { game: g }), true;
  }
  return false;
}
