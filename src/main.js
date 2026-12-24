import '@fontsource-variable/source-serif-4/opsz.css';
import '@fontsource-variable/source-serif-4/opsz-italic.css';
import '@fontsource/ibm-plex-mono/400.css';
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
    <nav>${NAV.map(([r, ic, label]) => `<a href="#/${r}" data-r="${r}"><i class="mk"></i>${icon(ic)}<span>${label()}</span></a>`).join('')}</nav>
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

const FLOAT = [['knight', 8, 12, 44], ['queen', 78, 8, 38], ['star', 88, 64, 26], ['crown', 60, 70, 34], ['pawn', 30, 74, 30], ['bishop', 46, 4, 28]];
const floaters = () => `<div class="floaters">${FLOAT.map(([n, x, y, s], i) => icon(n).replace('class="ic ', `style="left:${x}%;top:${y}%;--s:${s}px;--d:${5 + i}s;--dl:-${i * 1.3}s;--dx:${i % 2 ? 14 : -12}px;--dy:${i % 3 ? -16 : 12}px" class="ic `)).join('')}</div>`;

// Pino hopping up a staircase of board squares toward a crown.
const climbArt = () => {
  const steps = [0, 1, 2, 3, 4].map((i) => `<rect x="${12 + i * 36}" y="${130 - i * 22}" width="36" height="${30 + i * 22}" rx="3" fill="${i % 2 ? '#739552' : '#ebecd0'}" stroke="#0d0b13" stroke-width="3"/>`).join('');
  const pino = mascot('happy').replace(/^<svg[^>]*>|<\/svg>\s*$/g, '');
  return `<svg viewBox="0 0 200 170" aria-hidden="true">${steps}
    <g transform="translate(160 14) scale(1.4)">${icon('crown').replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/<path /g, '<path fill="#ffd24d" stroke="#0d0b13" stroke-width="2" ')}</g>
    <g transform="translate(46 62)"><g class="hop" transform-origin="20 58"><g transform="scale(.34)">${pino}</g></g></g></svg>`;
};

function home(el) {
  const { s, rank, next } = skill();
  const d = store.daily?.date === new Date().toISOString().slice(0, 10) ? store.daily : { puzzles: 0, games: 0, learn: 0 };
  const goal = (n, max, label, href) => `<a class="goal ${n >= max ? 'done' : ''}" href="${href}"><span class="tick">${icon('check')}</span><span>${label}</span><b>${Math.min(n, max)}/${max}</b></a>`;
  const pct = next ? Math.max(4, Math.min(100, ((s - rank[0]) / (next[0] - rank[0])) * 100)) : 100;
  const name = (r) => L(r[2], r[3]);
  const cur = store.current && findBot(store.current.bot, store.current.elo);
  const unit = currentUnit(), due = dueUnits().length + Math.min(2, dueRedo().length);
  const tile = (i, href, ic, c, title, desc, foot, extra = '', cls = '') => `<a class="tile ${cls}" href="${href}" style="--i:${i};--c:${c}">
    <span class="tile-ic">${icon(ic)}</span><h3>${title}</h3><p>${desc}</p>${extra}<small>${foot}</small></a>`;
  const art = (html) => `<div class="tile-art">${html}</div>`;
  const pz = samplePuzzle('mateIn1');
  const real = LESSONS.filter((l) => l.diagram && !l.diagram.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/'));
  const lesson = real.find((l) => !store.lessons[l.id]) || real[0];
  const today = new Date();
  const issue = Math.floor((today - new Date(2026, 0, 1)) / 864e5) + 1;
  const dateline = `${new Intl.DateTimeFormat(store.lang === 'en' ? 'en-GB' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(today)} · ${L('Edisi', 'No.')} ${issue} · ${L('Gratis', 'Free')}`;
  el.innerHTML = `<section class="home">
    <div class="home-left">
      <p class="dateline">${dateline}</p>
      <div class="hero">${floaters()}
        <div class="mute-m">${toolBtns()}</div>
        ${mascot('happy', { crown: s >= 1000 })}
        <div>
          <h1>${L('Halo, aku Pino!', "Hi, I'm Pino!")}</h1>
          <p class="intro">${L('Pion kecil yang pengin jadi ratu. Yuk, naik bareng dari <b>400</b> ke <b>1000</b>.', "A little pawn who wants to be a queen. Let's climb from <b>400</b> to <b>1000</b> together.")}</p>
          <div class="rankbox"><span class="rank-badge">${icon(rank[1])}</span>
            <div><b>Rank: ${name(rank)}</b> <small class="muted">· ${L('skor', 'score')} ${s}</small>
              <div class="progress"><div style="width:${pct}%"></div></div>
              <small class="muted">${next ? L(`Berikutnya: ${name(next)} (${next[0]})`, `Next: ${name(next)} (${next[0]})`) : L('Rank tertinggi!', 'Top rank!')}</small></div>
          </div>
        </div>
      </div>
      ${cur ? `<a class="resume" href="#/play/game">${avatar(cur.av)}<span>${L(`Lanjutkan game lawan <b>${cur.name}</b>`, `Continue your game vs <b>${cur.name}</b>`)}</span>${icon('right')}</a>` : ''}
      ${!cur && store.clips?.length ? clipCard(store.clips[0]) : ''}
      <div class="daily">
        <h2>${L('Target hari ini', "Today's plan")} <small class="muted">${L('±20 menit', '~20 min')}</small></h2>
        <div class="goals">
          ${due ? goal(0, due, L('Review dulu (ingat lagi yang kemarin)', 'Review first (recall the old stuff)'), '#/path/review') : goal(1, 1, L('Review: beres', 'Review: done'), '#/path')}
          ${unit ? goal(0, 1, `Unit ${UNITS.indexOf(unit) + 1}: ${L(unit.title)}`, '#/path') : goal(1, 1, L('Jalur tamat', 'Path complete'), '#/path')}
          ${goal(d.games, 1, L('1 game lawan bot', '1 game vs a bot'), '#/play')}
        </div>
      </div>
      ${session.user ? '' : `<p class="foot">${L('Progresmu baru tersimpan di browser ini.', 'Your progress only lives in this browser.')} <a href="#/account">${L('Bikin akun biar aman', 'Make an account to keep it safe')}</a></p>`}
    </div>
    <div class="modes stagger">
      ${tile(0, '#/climb', 'climb', 'var(--green)', 'Climb', L('Bawa Pino dari baris 2 ke baris 8: puzzle, duel bot, lalu promosi jadi ratu.', 'Take Pino from rank 2 to rank 8. Puzzles, bot duels, then promotion.'),
        store.climb ? L(`Run aktif · baris ${store.climb.rank}`, `Run in progress · rank ${store.climb.rank}`) : L(`Rekor: baris ${store.bestFloor || 2}`, `Best: rank ${store.bestFloor || 2}`), `<div class="climb-art">${climbArt()}</div>`, 'feature')}
      ${tile(1, '#/play', 'swords', 'var(--red)', L('Main vs Bot', 'Play a Bot'), L(`${BOTS.length} bot latihan dan ${LEGENDS.length} legenda, dari Jynxzi sampai Magnus.`, `${BOTS.length} training bots and ${LEGENDS.length} legends, from Jynxzi to Magnus.`), store.botRating ? L(`Rating bot: ${shown(botRating().r, botRating().rd)}`, `Bot rating: ${shown(botRating().r, botRating().rd)}`) : L(`Bot terkuat dikalahkan: ${store.bestBot || '-'}`, `Strongest bot beaten: ${store.bestBot || '-'}`),
        art(`<div class="lineup">${BOTS.slice(0, 6).map((b, k) => `<span style="--k:${k}">${avatar(b.av)}</span>`).join('')}</div>`))}
      ${tile(2, pz ? `#/puzzles/mateIn1/${pz.id}` : '#/puzzles', 'puzzle', 'var(--blue)', 'Puzzle', L('3.000 puzzle dari game asli. Bisa nemu mat di diagram ini?', '3,000 puzzles from real games. Can you find the mate here?'), L(`Rating puzzle: ${store.puzzleRating}`, `Puzzle rating: ${store.puzzleRating}`),
        pz ? art(miniBoard(pz.fen, { orientation: pz.side })) : '')}
      ${tile(3, '#/learn', 'book', 'var(--purple)', L('Belajar', 'Learn'), L('Pelajaran, opening, latihan mat, dan Kelas Master.', 'Lessons, openings, mate drills, master games.'), L(`${Object.keys(store.lessons).length}/${LESSONS.length} pelajaran`, `${Object.keys(store.lessons).length}/${LESSONS.length} lessons`),
        art(miniBoard(lesson.diagram.fen)))}
      ${tile(4, '#/archive', 'history', 'var(--yellow)', L('Game Legendaris', 'Legendary Games'), L('Tonton ulang game legendaris, lalu lanjutin versimu sendiri.', 'Replay legendary games, then play on yourself.'), L(`${ARCHIVE.length} game`, `${ARCHIVE.length} games`),
        art(miniBoard(fenAfter(ARCHIVE[0].pgn))))}
      ${tile(5, '#/party', 'dice', 'var(--pink)', L('Pesta Catur', 'Chess Party'), L('Main bareng teman: Atom, Titip Bidak, Raja Bukit, Hand &amp; Brain 2v2, dan lainnya.', 'Play with friends: Atomic, Crazyhouse, King of the Hill, Hand &amp; Brain 2v2 and more.'), L(`${VARIANTS.length} varian + 2v2`, `${VARIANTS.length} variants + 2v2`),
        `<div class="party-strip">${VARIANTS.map((v) => icon(v.ic)).join('')}</div>`, 'wide')}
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
