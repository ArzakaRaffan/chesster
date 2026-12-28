import '@fontsource-variable/plus-jakarta-sans/wght.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import './style.css';
import './motion.css';
import { store } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { avatar } from './avatars.js';
import { mascot } from './mascot.js';
import { initMotion, toggleMute, sfx } from './fx.js';
import { settingsScreen, applyPrefs } from './settings.js';
import { paperScreen, clipCard } from './paper.js';
import { maybeTour } from './onboard.js';
import { playScreen, findBot, botRating, BOTS } from './play.js';
import { shown } from './glicko.js';
import { LEGENDS } from './data/legends.js';
import { puzzleScreen } from './puzzles.js';
import { onlineScreen } from './online.js';
import { accountScreen, leaderboardScreen, profileScreen, initAccount, session } from './account.js';
import { learnScreen } from './learn.js';
import { climbScreen } from './climb.js';
import { partyScreen } from './party.js';
import { bugScreen } from './bugscreen.js';
import { VARIANTS } from './variants.js';
import { archiveScreen } from './watch.js';
import { reviewScreen } from './review.js';
import { analysisScreen } from './analysis.js';
import { mistakesScreen } from './mistakes.js';
import { pathScreen, currentUnit, dueUnits, dueRedo } from './path.js';
import { UNITS } from './data/curriculum.js';
import { ARCHIVE } from './data/archive.js';
import { LESSONS } from './data/content.js';
import { initMotion as initPrint, transition } from './motion.js';
import { miniBoard, fenAfter } from './mini.js';
import { samplePuzzle } from './puzzles.js';

applyPrefs();
initMotion();
const app = document.getElementById('app');
const rail = document.getElementById('rail');
initPrint(app);

const NAV = [
  ['', 'home', () => L('Beranda', 'Home')],
  ['path', 'path', () => L('Jalur', 'Path')],
  ['climb', 'climb', () => 'Climb'],
  ['play', 'swords', () => L('Main', 'Play')],
  ['party', 'dice', () => L('Pesta', 'Party')],
  ['puzzles', 'puzzle', () => 'Puzzle'],
  ['learn', 'book', () => L('Belajar', 'Learn')],
  ['archive', 'history', () => L('Arsip', 'Archive')],
];

const toolBtns = () => `<a class="iconbtn acct ${session.user ? 'in' : ''}" href="#/account" title="${session.user ? session.user.name.replace(/[<>"&]/g, '') : L('Masuk', 'Sign in')}">${icon('user')}</a>
  <a class="iconbtn" href="#/settings" title="${L('Pengaturan', 'Settings')}">${icon('gear')}</a>
  <button class="iconbtn" data-mute title="${L('Suara', 'Sound')}">${icon(store.muted ? 'mute' : 'sound')}</button>`;

function renderRail() {
  rail.setAttribute('aria-label', L('Menu', 'Menu'));
  rail.innerHTML = `<a href="#/" class="logo">${mascot('happy')}<b>Chesster</b></a>
    <nav>${NAV.map(([r, ic, label]) => `<a href="#/${r}" data-r="${r}">${icon(ic)}<span>${label()}</span></a>`).join('')}</nav>
    <div class="tools-r">${toolBtns()}</div>`;
  markNav();
}
function markNav() {
  let name = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (name === 'online') name = 'play';
  if (name === 'paper') name = 'archive';
  if (name === 'review' || name === 'analysis' || name === 'leaderboard' || name === 'u') name = 'play';
  if (name === 'bug') name = 'party';
  if (name === 'mistakes') name = 'puzzles';
  rail.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === name));
}
// Mute lives in the rail (and on the home hero on phones); everything else is in #/settings.
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-mute]')) {
    const m = toggleMute();
    document.querySelectorAll('[data-mute]').forEach((b) => (b.innerHTML = icon(m ? 'mute' : 'sound')));
    if (!m) sfx('pop');
  }
});

// Piece-named ranks, like ChessKid / chess.com "Learning Rank".
const RANKS = [[400, 'pawn', 'Pion', 'Pawn'], [600, 'knight', 'Kuda', 'Knight'], [750, 'bishop', 'Gajah', 'Bishop'], [900, 'rook', 'Benteng', 'Rook'], [1000, 'queen', 'Ratu', 'Queen'], [1200, 'king', 'Raja', 'King']];
function skill() {
  const s = Math.round((store.puzzleRating + Math.max(store.bestBot, 400)) / 2);
  const i = Math.max(0, RANKS.findLastIndex(([min]) => s >= min));
  return { s, rank: RANKS[i], next: RANKS[i + 1] };
}

function home(el) {
  const { s, rank, next } = skill();
  const d = store.daily?.date === new Date().toISOString().slice(0, 10) ? store.daily : { puzzles: 0, games: 0, learn: 0 };
  const goal = (n, max, label, href) => `<a class="goal ${n >= max ? 'done' : ''}" href="${href}"><span class="goal-top"><span class="tick">${icon('check')}</span><b>${Math.min(n, max)}/${max}</b></span><span>${label}</span></a>`;
  const pct = next ? Math.max(4, Math.min(100, ((s - rank[0]) / (next[0] - rank[0])) * 100)) : 100;
  const name = (r) => L(r[2], r[3]);
  const cur = store.current && findBot(store.current.bot, store.current.elo);
  const unit = currentUnit(), due = dueUnits().length + Math.min(2, dueRedo().length);
  const pz = samplePuzzle('mateIn1');
  const hour = new Date().getHours();
  const hello = hour < 11 ? L('Selamat pagi', 'Good morning') : hour < 15 ? L('Selamat siang', 'Good afternoon') : hour < 18 ? L('Selamat sore', 'Good afternoon') : L('Selamat malam', 'Good evening');
  // the one thing to do next, shown on a real position: the unfinished game, else a mate-in-1 to warm up
  const nextUp = cur
    ? `<a class="next-up" href="#/play/game">${miniBoard(fenAfter(store.current.pgn || ''), { orientation: store.current.color })}
        <span class="next-txt"><span class="kicker">${L('Game kamu belum selesai', 'Your game is still on')}</span>
          <span class="next-who">${avatar(cur.av)}<h2>${L(`Lanjut lawan ${cur.name}`, `Back to ${cur.name}`)}</h2></span>
          <p>${L(`Bot ${cur.elo} · kamu main ${store.current.color === 'black' ? 'hitam' : 'putih'}`, `${cur.elo} bot · you play ${store.current.color === 'black' ? 'black' : 'white'}`)}</p>
          <span class="btn primary">${icon('play')} ${L('Lanjut main', 'Resume')}</span></span></a>`
    : pz ? `<a class="next-up" href="#/puzzles/mateIn1/${pz.id}">${miniBoard(pz.fen, { orientation: pz.side, mark: pz.mark })}
        <span class="next-txt"><span class="kicker">${L('Pemanasan', 'Warm-up')}</span>
          <h2>${pz.side === 'black' ? L('Hitam jalan. Ada mat dalam 1, ketemu?', 'Black to move. Mate in one, can you see it?') : L('Putih jalan. Ada mat dalam 1, ketemu?', 'White to move. Mate in one, can you see it?')}</h2>
          <p>${L(`Rating puzzle kamu ${store.puzzleRating}`, `Your puzzle rating is ${store.puzzleRating}`)}</p>
          <span class="btn primary">${icon('puzzle')} ${L('Coba', 'Solve it')}</span></span></a>`
    : '';
  const mode = (href, ic, c, title, desc, meta) => `<a class="mode" href="${href}" style="--c:${c}"><span class="mode-ic">${icon(ic)}</span>
    <span class="mode-txt"><b>${title}</b><small>${desc}</small></span><span class="mode-meta">${meta}${icon('right')}</span></a>`;
  el.innerHTML = `<section class="home">
    <div class="home-main">
      <div class="greet">${mascot('happy', { crown: s >= 1000 })}
        <div class="greet-txt"><p class="kicker">${hello}</p><h1>${L('Mau main apa hari ini?', 'What are we playing today?')}</h1></div>
        <div class="mute-m">${toolBtns()}</div>
      </div>
      ${nextUp}
      <div class="daily">
        <h2>${L('Target hari ini', "Today's plan")} <small class="muted">${L('±20 menit', '~20 min')}</small></h2>
        <div class="goals">
          ${due ? goal(0, due, L('Review yang kemarin', 'Review old lessons'), '#/path/review') : goal(1, 1, L('Review beres', 'Review done'), '#/path')}
          ${unit ? goal(0, 1, `Unit ${UNITS.indexOf(unit) + 1}: ${L(unit.title)}`, '#/path') : goal(1, 1, L('Jalur tamat', 'Path complete'), '#/path')}
          ${goal(d.games, 1, L('1 game lawan bot', '1 game vs a bot'), '#/play')}
        </div>
      </div>
      ${!cur && store.clips?.length ? clipCard(store.clips[0]) : ''}
      ${session.user ? '' : `<p class="foot">${L('Progresmu baru tersimpan di browser ini.', 'Your progress only lives in this browser.')} <a href="#/account">${L('Bikin akun biar aman', 'Make an account to keep it safe')}</a></p>`}
    </div>
    <div class="home-side">
      <div class="rankbox"><span class="rank-badge">${icon(rank[1])}</span>
        <div><span class="rank-top"><b>${L('Rank', 'Rank')}: ${name(rank)}</b><small class="muted">${L('skor', 'score')} ${s}</small></span>
          <div class="progress"><div style="width:${pct}%"></div></div>
          <small class="muted">${next ? L(`Berikutnya ${name(next)} di ${next[0]}`, `Next: ${name(next)} at ${next[0]}`) : L('Rank tertinggi!', 'Top rank!')}</small></div>
      </div>
      <nav class="modes stagger" aria-label="${L('Mode', 'Modes')}"><h2 class="modes-head">${L('Semua mode', 'Everything')}</h2>
        ${mode('#/climb', 'climb', 'var(--green)', 'Climb', L('Bawa Pino dari baris 2 ke 8: puzzle, duel bot, promosi.', 'Take Pino from rank 2 to 8: puzzles, duels, promotion.'), store.climb ? L(`baris ${store.climb.rank}`, `rank ${store.climb.rank}`) : L(`rekor ${store.bestFloor || 2}`, `best ${store.bestFloor || 2}`))}
        ${mode('#/play', 'swords', 'var(--red)', L('Main vs Bot', 'Play a Bot'), L(`${BOTS.length} bot latihan dan ${LEGENDS.length} legenda.`, `${BOTS.length} training bots and ${LEGENDS.length} legends.`),
          `<span class="lineup">${BOTS.slice(0, 4).map((b) => avatar(b.av)).join('')}</span>${store.botRating ? shown(botRating().r, botRating().rd) : ''}`)}
        ${mode('#/play/stream', 'live', 'var(--orange)', L('Mode Streamer', 'Streamer Mode'), L('Main live, chat ngasih saran. Siapa yang bisa dipercaya?', 'Play live while chat backseats. Who can you trust?'), store.streamPeak ? `${store.streamPeak} ${L('penonton', 'viewers')}` : L('baru', 'new'))}
        ${mode('#/puzzles', 'puzzle', 'var(--blue)', 'Puzzle', L('Ribuan posisi dari game asli.', 'Thousands of positions from real games.'), store.puzzleRating)}
        ${mode('#/learn', 'book', 'var(--purple)', L('Belajar', 'Learn'), L('Pelajaran, opening, latihan mat, Kelas Master.', 'Lessons, openings, mate drills, master games.'), `${Object.keys(store.lessons).length}/${LESSONS.length}`)}
        ${mode('#/archive', 'history', 'var(--yellow)', L('Game Legendaris', 'Legendary Games'), L('Tonton ulang, lalu lanjutin versimu sendiri.', 'Replay them, then play on yourself.'), `${ARCHIVE.length}`)}
        ${mode('#/party', 'dice', 'var(--pink)', L('Pesta Catur', 'Chess Party'), L('Varian dan 2v2 bareng teman.', 'Variants and 2v2 with friends.'), `${VARIANTS.length}`)}
      </nav>
    </div>
  </section>`;
  maybeTour();
  return null;
}

const routes = { '': home, path: pathScreen, play: playScreen, party: partyScreen, bug: bugScreen, online: onlineScreen, account: accountScreen, leaderboard: leaderboardScreen, u: profileScreen, puzzles: puzzleScreen, learn: learnScreen, climb: climbScreen, archive: archiveScreen, paper: paperScreen, review: reviewScreen, analysis: analysisScreen, mistakes: mistakesScreen,
  settings: (el) => settingsScreen(el, (k) => { if (k === 'lang') { renderRail(); route(); } }) };

// the browser percent-encodes the hash (a name like Андрей arrives as %D0%90...); a broken escape stays as typed
const arg = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
let cleanup = null;
export function route() {
  transition(() => {
    cleanup?.();
    cleanup = null;
    const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/').map(arg);
    markNav();
    app.innerHTML = '';
    cleanup = (Object.hasOwn(routes, name) ? routes[name] : home)(app, ...args) || null;
  });
}
window.addEventListener('hashchange', route);
// offline play (sw.js is only emitted by the production build)
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
renderRail();
route();
// account + progress pull happen in the background; redraw if the server had newer progress
initAccount().then((changed) => {
  if (changed) { applyPrefs(); route(); }
  renderRail();
});
