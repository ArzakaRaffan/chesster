// Accounts on the client: who am I, login/logout, and syncing progress (the localStorage store) to the server.
import { store, save, onSave, replaceStore } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { confirmBox } from './ui.js';
import { sfx } from './fx.js';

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
/** Leaderboard, cached for 30 s so the lobby and account page don't refetch on every redraw. */
export async function leaders() {
  if (board && Date.now() - boardAt < 30e3) return board;
  board = (await api('/api/leaderboard')).players;
  boardAt = Date.now();
  return board;
}
/** Standings table like the sports page: rank, name, games, rating. */
export function standingsHtml(players, n = 50) {
  if (!players.length) return `<p class="muted small">${L('Belum ada yang main ranked. Jadilah yang pertama!', 'No rated games yet. Be the first!')}</p>`;
  return `<ol>${players.slice(0, n).map((p, i) => `<li class="${p.id === session.user?.id ? 'me' : ''} ${i < 3 ? 'top' : ''}">
    <span class="rk">${i + 1}</span><span class="nm">${esc(p.name)}</span><small>${p.games} ${L('game', 'games')}</small><b>${p.rating}</b></li>`).join('')}</ol>`;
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
          <div class="pc-rating"><small>${L('Rating', 'Rating')}</small><b data-count="${u.rating}">${u.rating}</b></div>
          ${u.games ? `<div class="wdl" title="${u.wins} / ${u.draws} / ${u.losses}"><i class="w" style="--p:${u.wins / u.games}"></i><i class="d" style="--p:${u.draws / u.games}"></i><i class="l" style="--p:${u.losses / u.games}"></i></div>` : ''}
          <div class="acct-stats"><span><b data-count="${u.games}">${u.games}</b>${L('game', 'games')}</span><span><b data-count="${u.wins}">${u.wins}</b>${L('menang', 'wins')}</span><span><b data-count="${u.draws}">${u.draws}</b>${L('remis', 'draws')}</span><span><b data-count="${u.losses}">${u.losses}</b>${L('kalah', 'losses')}</span></div>
          <label class="field"><span>${L('Ganti nama', 'Change name')}</span><span class="link-row"><input data-name maxlength="20" value="${esc(u.name)}"><button class="btn" data-save>${L('Simpan', 'Save')}</button></span></label>
          <p class="note-line" data-msg></p>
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
    try { const p = await leaders(); if (body.isConnected) body.innerHTML = standingsHtml(p); }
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
