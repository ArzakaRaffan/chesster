// Accounts on the client: who am I, login/logout, and syncing progress (the localStorage store) to the server.
import { store, save, onSave, replaceStore } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { confirmBox } from './ui.js';
import { sfx } from './fx.js';
import { shown, rdNow, PROVISIONAL, RD_START } from './glicko.js';
import { ratingChart, wireCharts } from './chart.js';
import { botRating } from './play.js';

export const session = { user: null, google: false, ready: false, offline: false };

export async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || `http_${r.status}`), { status: r.status, code: data.error });
  return data;
}

// What to keep when the server copy and this device disagree on the very first sync: the one with more done.
const amount = (s) => (s?.games || 0) + Object.keys(s?.solved || {}).length + 5 * Object.keys(s?.lessons || {}).length + 5 * Object.keys(s?.path || {}).length;
const SYNC_KEYS_SKIP = ['lang', 'muted', 'syncedUser', 'syncedAt'];
const payload = () => Object.fromEntries(Object.entries(store).filter(([k]) => !SYNC_KEYS_SKIP.includes(k)));

let timer = 0, pushing = false;
function push() {
  if (!session.user) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    if (pushing) return push();
    pushing = true;
    try { const r = await api('/api/progress', { method: 'PUT', body: { data: payload() } }); store.syncedAt = r.updated; localStorage.setItem('chesster.v1', JSON.stringify(store)); } catch { /* offline: next save retries */ }
    pushing = false;
  }, 2000);
}
onSave(push);

/** Ask the server who we are, then pull/merge progress. Returns true when the local store changed. */
export async function initAccount() {
  try {
    const r = await api('/api/me');
    Object.assign(session, { user: r.user, google: r.google, turnstile: r.turnstile, ready: true });
  } catch { Object.assign(session, { ready: true, offline: true }); return false; }
  if (!session.user) return false;
  try {
    const { data, updated } = await api('/api/progress');
    const keep = { lang: store.lang, muted: store.muted };
    if (!data) { store.syncedUser = session.user.id; save(); return false; }
    const firstTime = store.syncedUser !== session.user.id;
    if ((firstTime && amount(data) >= amount(store)) || (!firstTime && updated > (store.syncedAt || 0))) {
      replaceStore({ ...data, ...keep, syncedUser: session.user.id, syncedAt: updated });
      return true;
    }
    store.syncedUser = session.user.id;
    save(); // this device has more: upload it
  } catch { /* keep playing locally */ }
  return false;
}

const ERR = () => ({
  bad_email: L('Alamat emailnya kayaknya salah.', "That email address doesn't look right."),
  slow_down: L('Kebanyakan percobaan. Tunggu beberapa menit.', 'Too many tries. Wait a few minutes.'),
  captcha: L('Verifikasi gagal, coba lagi.', 'Verification failed, try again.'),
  mail_failed: L('Email gagal dikirim. Coba lagi sebentar lagi.', "Couldn't send the email. Try again shortly."),
  mail_not_configured: L('Login email belum diaktifkan di server.', 'Email sign-in is not set up on this server.'),
  bad_name: L('Nama 3–20 karakter: huruf, angka, _ atau -.', 'Names are 3–20 characters: letters, digits, _ or -.'),
  name_taken: L('Nama itu sudah dipakai.', 'That name is taken.'),
});
const errText = (e) => ERR()[e.code] || L('Ada yang error. Coba lagi.', 'Something went wrong. Try again.');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let board = null, boardAt = 0;
/** { players, bots } leaderboards, cached for 30 s so the lobby and account page don't refetch on every redraw. */
export async function leaders() {
  if (board && Date.now() - boardAt < 30e3) return board;
  board = await api('/api/leaderboard');
  boardAt = Date.now();
  return board;
}
/** Standings table like the sports page: rank, name (links to the profile), games, rating. */
export function standingsHtml(players, n = 50, empty = L('Belum ada yang main ranked. Jadilah yang pertama!', 'No rated games yet. Be the first!')) {
  if (!players.length) return `<p class="muted small">${empty}</p>`;
  return `<ol>${players.slice(0, n).map((p, i) => `<li class="${p.id === session.user?.id ? 'me' : ''} ${i < 3 ? 'top' : ''}">
    <span class="rk">${i + 1}</span><a class="nm" href="#/u/${esc(p.name)}">${esc(p.name)}</a><small>${p.games} ${L('game', 'games')}</small><b>${shown(p.rating, p.rd)}</b></li>`).join('')}</ol>`;
}

const loadFail = () => `<p class="muted small">${L('Nggak bisa dimuat.', "Couldn't load.")}</p>`;
const ratingCard = (label, val, sub, chart) => `<div class="lb-mine"><small>${label}</small><b>${val}</b><span class="muted small">${sub}</span><div class="lb-chart">${chart}</div></div>`;

/** #/leaderboard: your three ratings with their history, then online (rated by the server) and vs bots (synced from each account). */
export function leaderboardScreen(app) {
  const br = botRating(), u = session.user;
  const pr = { r: store.puzzleRating, rd: store.puzzleRd ? rdNow(store.puzzleRd, store.puzzleAt) : RD_START };
  app.innerHTML = `<section class="page account"><div class="page-head"><h1 class="grow">${L('Klasemen', 'Standings')}</h1></div>
    <div class="lb">
      <div class="lb-head">
        ${ratingCard(L('Rating bot kamu', 'Your bot rating'), store.botRating ? shown(br.r, br.rd) : '-',
          store.botRating ? `${br.n} ${L('game tanpa bantuan', 'no-help games')}` : `<a class="link" href="#/play">${L('Main tanpa bantuan buat mulai', 'Play a no-help game to start')}</a>`,
          store.botHistory.length ? ratingChart(store.botHistory, L('Rating bot', 'Bot rating')) : '')}
        ${ratingCard(L('Rating puzzle', 'Puzzle rating'), shown(pr.r, pr.rd), `${Object.keys(store.solved).length} puzzle`,
          store.puzzleHistory.length ? ratingChart(store.puzzleHistory, L('Rating puzzle', 'Puzzle rating'), 'puzzle') : '')}
        ${ratingCard(L('Rating online', 'Online rating'), u ? shown(u.rating, u.rd) : '-',
          u ? `<a class="link" href="#/u/${esc(u.name)}">${u.games} ${L('game ranked', 'rated games')}</a>` : `<a class="link" href="#/account">${L('Masuk buat dapat rating', 'Sign in to get one')}</a>`,
          u ? `<p class="muted small dots" data-online>${L('Memuat', 'Loading')}</p>` : '')}
        <p class="muted small lb-how">${L('Semua pakai Glicko kayak chess.com: tiap rating punya tingkat keyakinan. Tanda <b>?</b> artinya masih sementara, naik-turunnya masih gede sampai game-mu cukup banyak. Game dibantu (hint, undo) dan puzzle yang dibuka hint-nya nggak nambah rating.', 'All use Glicko like chess.com: every rating carries a confidence level. A <b>?</b> means it is still provisional and moves a lot until you have played enough. Assisted games (hints, undo) and puzzles where you took a hint never add rating.')}</p>
      </div>
      <div class="standings"><h3>${icon('user')} Online</h3><div data-b="players"><p class="muted small dots">${L('Memuat', 'Loading')}</p></div></div>
      <div class="standings"><h3>${icon('swords')} ${L('Lawan bot', 'Vs bots')}</h3><div data-b="bots"><p class="muted small dots">${L('Memuat', 'Loading')}</p></div>
        <p class="muted small">${u ? '' : `${L('Masuk biar namamu ikut di sini.', 'Sign in to appear here.')} `}${L('Dari game tanpa bantuan, dilaporkan HP/laptop masing-masing.', 'From no-help games, reported by each device.')}</p></div>
    </div></section>`;
  wireCharts(app);
  leaders().then((b) => {
    const fill = (k, empty) => { const el = app.querySelector(`[data-b="${k}"]`); if (el) el.innerHTML = standingsHtml(b[k], 50, empty); };
    fill('players');
    fill('bots', L('Belum ada. Main tanpa bantuan lawan bot, namamu nongol di sini.', 'Nobody yet. Play a bot with no help and your name shows up here.'));
  }).catch(() => app.querySelectorAll('[data-b]').forEach((el) => (el.innerHTML = loadFail())));
  if (u) {
    api(`/api/u/${encodeURIComponent(u.name)}`).then((r) => {
      const el = app.querySelector('[data-online]');
      if (!el) return;
      el.outerHTML = ratingChart(r.history, L('Rating online', 'Online rating'));
      wireCharts(app);
    }).catch(() => { const el = app.querySelector('[data-online]'); if (el) el.outerHTML = loadFail(); });
  }
  return null;
}

/** #/u/name: a player's public page (online rating and history, bot rating, last games). */
export function profileScreen(app, name = '') {
  app.innerHTML = `<section class="page account"><div class="page-head"><h1 class="grow">${esc(name)}</h1><a class="link" href="#/leaderboard">${icon('trophy')} ${L('Klasemen', 'Standings')}</a></div>
    <div class="prof"><p class="muted small dots">${L('Memuat', 'Loading')}</p></div></section>`;
  const body = app.querySelector('.prof');
  api(`/api/u/${encodeURIComponent(name)}`).then(({ user: p, games, history, bot }) => {
    if (!body.isConnected) return;
    const date = (t) => new Intl.DateTimeFormat(store.lang === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short' }).format(t);
    const row = (g) => {
      const white = g.white_name === p.name;
      const score = g.result === '1/2-1/2' ? 'd' : (g.result === '1-0') === white ? 'w' : 'l';
      const after = white ? g.white_rating : g.black_rating;
      const vs = esc(white ? g.black_name : g.white_name);
      const nm = g.variant ? `${L('lawan', 'vs')} ${vs}` : `<a href="#/review/game/${g.id}/${white ? 'white' : 'black'}" title="${L('Analisis', 'Review')}">${L('lawan', 'vs')} ${vs}</a>`;
      return `<li><span class="res ${score}">${{ w: L('M', 'W'), d: L('R', 'D'), l: L('K', 'L') }[score]}</span><span class="nm">${nm}</span>
        <small>${g.tc}${g.rated ? '' : ' · unrated'} · ${date(g.created)}</small><b>${after ?? ''}</b></li>`;
    };
    body.innerHTML = `<div class="prof-top">
        ${ratingCard(L('Rating online', 'Online rating'), shown(p.rating, p.rd), `${p.games} ${L('game ranked', 'rated games')}`, ratingChart(history, L('Rating online', 'Online rating')))}
        <div class="prof-side">
          ${p.games ? `<div class="wdl" title="${p.wins} / ${p.draws} / ${p.losses}"><i class="w" style="--p:${p.wins / p.games}"></i><i class="d" style="--p:${p.draws / p.games}"></i><i class="l" style="--p:${p.losses / p.games}"></i></div>` : ''}
          <div class="acct-stats"><span><b>${p.wins}</b>${L('menang', 'wins')}</span><span><b>${p.draws}</b>${L('remis', 'draws')}</span><span><b>${p.losses}</b>${L('kalah', 'losses')}</span></div>
          ${ratingCard(L('Rating lawan bot', 'Bot rating'), bot ? shown(bot.rating, bot.rd) : '-', bot ? `${bot.games} ${L('game tanpa bantuan', 'no-help games')}` : L('Belum main tanpa bantuan', 'No no-help games yet'), '')}
          <p class="muted small">${L('Main di Chesster sejak', 'On Chesster since')} ${new Intl.DateTimeFormat(store.lang === 'en' ? 'en-GB' : 'id-ID', { month: 'long', year: 'numeric' }).format(p.created)}</p>
        </div></div>
      <div class="standings prof-games" tabindex="0"><h3>${icon('history')} ${L('Game terakhir', 'Recent games')}</h3>${games.length ? `<ol>${games.map(row).join('')}</ol>` : `<p class="muted small">${L('Belum ada game online.', 'No online games yet.')}</p>`}</div>`;
    wireCharts(body);
  }).catch((e) => {
    if (body.isConnected) body.innerHTML = e.status === 404 ? `<p class="muted">${L('Pemain itu nggak ada.', 'No such player.')}</p>` : loadFail();
  });
  return null;
}

/** #/account */
export function accountScreen(app) {
  const draw = () => {
    const u = session.user;
    const left = session.offline
      ? `<p class="bad-note">${L('Server akun belum jalan di sini, jadi login dan main online belum bisa. Progresmu tetap tersimpan di browser ini.', "The account server isn't running here, so sign-in and online play are off. Your progress is still saved in this browser.")}</p>`
      : u ? `<div class="acct-card press">
          <p class="kicker">${L('Kartu pemain', 'Player card')} · Chesster</p>
          <div class="pc-head"><span class="pc-av">${esc(u.name[0]?.toUpperCase())}</span><div><h2>${esc(u.name)}</h2><p class="muted small">${esc(u.email || '')}</p></div></div>
          <div class="pc-rating"><small>${L('Rating', 'Rating')}</small><b data-count="${u.rating}">${u.rating}</b>${u.rd > PROVISIONAL ? '<b>?</b>' : ''}</div>
          ${u.games ? `<div class="wdl" title="${u.wins} / ${u.draws} / ${u.losses}"><i class="w" style="--p:${u.wins / u.games}"></i><i class="d" style="--p:${u.draws / u.games}"></i><i class="l" style="--p:${u.losses / u.games}"></i></div>` : ''}
          <div class="acct-stats"><span><b data-count="${u.games}">${u.games}</b>${L('game', 'games')}</span><span><b data-count="${u.wins}">${u.wins}</b>${L('menang', 'wins')}</span><span><b data-count="${u.draws}">${u.draws}</b>${L('remis', 'draws')}</span><span><b data-count="${u.losses}">${u.losses}</b>${L('kalah', 'losses')}</span></div>
          <label class="field"><span>${L('Ganti nama', 'Change name')}</span><span class="link-row"><input data-name maxlength="20" value="${esc(u.name)}"><button class="btn" data-save>${L('Simpan', 'Save')}</button></span></label>
          <p class="note-line" data-msg></p>
          <a class="link" href="#/u/${esc(u.name)}">${L('Lihat profil publik & grafik rating', 'Public profile & rating chart')}</a>
          <p class="muted small">${icon('check')} ${L('Progres (puzzle, pelajaran, kurikulum, bot) disinkron otomatis ke akun ini.', 'Progress (puzzles, lessons, path, bots) syncs to this account automatically.')}</p>
          <div class="row"><a class="btn primary" href="#/online">${icon('swords')} ${L('Main online', 'Play online')}</a><button class="btn" data-logout>${L('Keluar', 'Sign out')}</button></div>
          <button class="link danger-link" data-delete>${L('Hapus akun', 'Delete account')}</button>
        </div>`
        : `<div class="acct-card">
          <p class="kicker">${L('Gratis, tanpa password', 'Free, no password')}</p>
          <h2 class="big-h">${L('Jadi pemain tetap Chesster', 'Become a Chesster regular')}</h2>
          <ol class="perks"><li><b>${L('Rating', 'A rating')}</b>${L('Main ranked lawan pemain lain, naik di klasemen.', 'Play rated games and climb the standings.')}</li>
            <li><b>${L('Satu progres', 'One progress')}</b>${L('Puzzle, pelajaran, dan mahkota bot ikut ke HP dan laptop.', 'Puzzles, lessons and bot crowns follow you to any device.')}</li>
            <li><b>${L('Tanpa password', 'No password')}</b>${L('Masuk pakai Google atau link sekali pakai di email.', 'Sign in with Google or a one-time email link.')}</li></ol>
          ${session.google ? `<a class="btn big google" href="/api/auth/google">${L('Masuk dengan Google', 'Continue with Google')}</a><p class="or">${L('atau', 'or')}</p>` : ''}
          <form class="mail-form"><label class="field"><span>Email</span><input type="email" name="email" required autocomplete="email" placeholder="kamu@email.com"></label>
            ${session.turnstile ? `<div class="ts" data-sitekey="${esc(session.turnstile)}"></div>` : ''}
            <button class="btn primary">${L('Kirim link masuk', 'Email me a sign-in link')}</button></form>
          <p class="note-line" data-msg>${/err=google/.test(location.hash) ? L('Login Google gagal. Coba lagi.', 'Google sign-in failed. Try again.') : ''}</p>
          <p class="muted small">${L('Tanpa akun juga tetap bisa main semuanya, termasuk online sebagai tamu (unrated).', 'You can still play everything without one, including online as a guest (unrated).')}</p>
        </div>`;
    app.innerHTML = `<section class="page account"><div class="page-head"><h1 class="grow">${L('Akun', 'Account')}</h1></div>
      <div class="acct-grid">${left}<div class="standings"><h3>${icon('trophy')} ${L('Klasemen', 'Standings')}</h3><div class="st-body"><p class="muted small dots">${L('Memuat', 'Loading')}</p></div></div></div></section>`;
    wire();
    loadLeaders();
  };
  const msg = (t, bad = false) => { const m = app.querySelector('[data-msg]'); if (m) { m.textContent = t; m.classList.toggle('bad-note', bad); } };
  async function loadLeaders() {
    const body = app.querySelector('.st-body');
    try { const p = await leaders(); if (body.isConnected) body.innerHTML = standingsHtml(p.players); }
    catch { body.innerHTML = `<p class="muted small">${L('Nggak bisa dimuat.', "Couldn't load.")}</p>`; }
  }
  function wire() {
    // Cloudflare Turnstile (bot check) on the email form, only when the server has a site key
    const ts = app.querySelector('.ts');
    if (ts) {
      const render = () => window.turnstile.render(ts, { sitekey: ts.dataset.sitekey });
      if (window.turnstile) render();
      else if (!document.querySelector('script[data-ts]')) {
        const s = Object.assign(document.createElement('script'), { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true });
        s.dataset.ts = '1';
        s.onload = () => app.querySelector('.ts') && window.turnstile.render(app.querySelector('.ts'), { sitekey: ts.dataset.sitekey });
        document.head.append(s);
      }
    }
    app.querySelector('.mail-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = e.target.querySelector('button');
      b.disabled = true;
      try {
        await api('/api/auth/email', { method: 'POST', body: { email: e.target.email.value, turnstile: e.target.querySelector('[name="cf-turnstile-response"]')?.value } });
        msg(L('Cek email-mu (juga folder spam). Link-nya berlaku 15 menit.', 'Check your inbox (and spam). The link works for 15 minutes.'));
        sfx('good');
      } catch (err) { msg(errText(err), true); b.disabled = false; window.turnstile?.reset(); }
    });
    app.querySelector('[data-save]')?.addEventListener('click', async () => {
      try { const r = await api('/api/me', { method: 'POST', body: { name: app.querySelector('[data-name]').value.trim() } }); session.user = r.user; draw(); msg(L('Tersimpan.', 'Saved.')); }
      catch (err) { msg(errText(err), true); }
    });
    app.querySelector('[data-logout]')?.addEventListener('click', async () => {
      await api('/api/auth/logout', { method: 'POST', body: {} }).catch(() => {});
      session.user = null; store.syncedUser = null; save(); draw();
    });
    app.querySelector('[data-delete]')?.addEventListener('click', async () => {
      const ok = await confirmBox({ title: L('Hapus akun?', 'Delete account?'), text: L('Akun, rating, dan progres yang tersimpan di server dihapus permanen. Progres di browser ini tetap ada. Nggak bisa dibatalkan.', 'Your account, rating and server-side progress are deleted for good. Progress in this browser stays. This cannot be undone.'), ok: L('Hapus permanen', 'Delete forever'), cancel: L('Batal', 'Cancel'), danger: true, icon: 'x', mood: 'sad' });
      if (!ok) return;
      await api('/api/me/delete', { method: 'POST', body: {} }).catch(() => {});
      session.user = null; store.syncedUser = null; save(); draw();
    });
  }
  draw();
  if (!session.ready) initAccount().then(draw);
  return null;
}
