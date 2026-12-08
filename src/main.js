import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import './style.css';
import { store, save, resetAll } from './store.js';
import { mascot } from './mascot.js';
import { BOTS, mountGame } from './play.js';
import { puzzleScreen, bumpDaily } from './puzzles.js';
import { learnScreen } from './learn.js';
import { climbScreen } from './climb.js';

const app = document.getElementById('app');

// Piece-named ranks, like ChessKid / chess.com "Learning Rank".
const RANKS = [[400, 'Pion', '♙'], [600, 'Kuda', '♘'], [750, 'Gajah', '♗'], [900, 'Benteng', '♖'], [1000, 'Ratu', '♕'], [1200, 'Raja', '♔']];
function skill() {
  const s = Math.round((store.puzzleRating + Math.max(store.bestBot, 400)) / 2);
  const i = Math.max(0, RANKS.findLastIndex(([min]) => s >= min));
  return { s, rank: RANKS[i], next: RANKS[i + 1] };
}

function home(el) {
  const { s, rank, next } = skill();
  const d = store.daily?.date === new Date().toISOString().slice(0, 10) ? store.daily : { puzzles: 0, games: 0, learn: 0 };
  const goal = (n, max, label, href) => `<a class="goal ${n >= max ? 'done' : ''}" href="${href}"><span>${n >= max ? '✅' : '◻️'}</span>${label}<b>${Math.min(n, max)}/${max}</b></a>`;
  const pct = next ? Math.max(4, Math.min(100, ((s - rank[0]) / (next[0] - rank[0])) * 100)) : 100;
  el.innerHTML = `<section class="page home">
    <div class="hero">
      ${mascot('happy', { crown: s >= 1000 })}
      <div>
        <h1>Halo! Aku Pino 👋</h1>
        <p>Pion kecil yang mau jadi ratu. Yuk naik bareng dari <b>400</b> ke <b>1000</b>.</p>
        <div class="rankbox">
          <span class="rank-icon">${rank[2]}</span>
          <div><b>Pangkat: ${rank[1]}</b> <small class="muted">skor latihan ${s}</small>
            <div class="progress"><div style="width:${pct}%"></div></div>
            <small class="muted">${next ? `Menuju ${next[1]} (${next[0]})` : 'Pangkat tertinggi!'}</small></div>
        </div>
      </div>
    </div>
    ${store.current ? `<a class="resume" href="#/play/game">♟ Lanjutkan game vs ${BOTS.find((b) => b.elo === store.current.elo)?.name} →</a>` : ''}
    <div class="daily">
      <h2>Latihan hari ini <small class="muted">±20 menit</small></h2>
      ${goal(d.puzzles, 10, '10 puzzle taktik', '#/puzzles/mix')}
      ${goal(d.learn, 1, '1 pelajaran / opening', '#/learn')}
      ${goal(d.games, 1, '1 game lawan bot + review', '#/play')}
    </div>
    <div class="grid modes">
      <a class="card mode climb" href="#/climb"><div class="icon">🏔</div><h3>Climb</h3><p>Mode roguelike: bawa Pino dari baris 2 ke 8. Puzzle + duel bot.</p>${store.climb ? `<small>Run aktif · baris ${store.climb.rank}</small>` : `<small>Run terbaik: baris ${store.bestFloor || 2}</small>`}</a>
      <a class="card mode" href="#/play"><div class="icon">🤖</div><h3>Main vs Bot</h3><p>7 bot dari 400 sampai 1500, dengan coach Pino.</p><small>Bot terkuat dikalahkan: ${store.bestBot || '-'}</small></a>
      <a class="card mode" href="#/puzzles"><div class="icon">🧩</div><h3>Puzzle</h3><p>1.000+ puzzle asli: fork, pin, mate, dll.</p><small>Rating puzzle: ${store.puzzleRating}</small></a>
      <a class="card mode" href="#/learn"><div class="icon">📚</div><h3>Belajar</h3><p>Pelajaran, opening, skakmat dasar, Kelas Master.</p><small>${Object.keys(store.lessons || {}).length}/10 pelajaran</small></a>
    </div>
    <p class="muted small center">Progres tersimpan di browser ini. <button class="link" data-reset>Reset progres</button></p>
  </section>`;
  el.querySelector('[data-reset]').onclick = () => confirm('Hapus semua progres?') && resetAll();
  return null;
}

function playSetup(el) {
  let color = 'white', assisted = true, elo = store.lastElo || 400;
  const crowns = store.crowns || {};
  el.innerHTML = `<section class="page">
    <h1>Main vs Bot</h1>
    <p class="muted">Menang tanpa bantuan apa pun = 👑. Dapat 👑 di satu bot? Naik ke bot berikutnya.</p>
    <div class="bots">${BOTS.map((b) => `<button class="bot ${b.elo === elo ? 'sel' : ''}" data-elo="${b.elo}">
      <span class="avatar big">${b.emoji}</span><b>${b.name}</b><span class="elo">${b.elo}</span><small>${b.bio}</small>
      <span class="crown">${crowns[b.elo] === 2 ? '👑' : crowns[b.elo] === 1 ? '⭐' : ''}</span></button>`).join('')}</div>
    <div class="opts">
      <div class="seg" data-k="color"><button data-v="white" class="on">♔ Putih</button><button data-v="black">♚ Hitam</button><button data-v="random">🎲 Acak</button></div>
      <div class="seg" data-k="help"><button data-v="1" class="on">🤝 Dibantu</button><button data-v="0">🔥 Tanpa bantuan</button></div>
    </div>
    <p class="muted small help-note">Dibantu: hint, undo, peringatan blunder, panah ancaman, eval bar & feedback tiap langkah.</p>
    <button class="btn primary big" data-go>Mulai main</button>
  </section>`;
  el.querySelector('.bots').onclick = (e) => {
    const b = e.target.closest('.bot');
    if (!b) return;
    elo = +b.dataset.elo;
    el.querySelectorAll('.bot').forEach((x) => x.classList.toggle('sel', x === b));
  };
  el.querySelectorAll('.seg').forEach((seg) => (seg.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    if (seg.dataset.k === 'color') color = b.dataset.v;
    else {
      assisted = b.dataset.v === '1';
      el.querySelector('.help-note').textContent = assisted
        ? 'Dibantu: hint, undo, peringatan blunder, panah ancaman, eval bar & feedback tiap langkah.'
        : 'Tanpa bantuan: seperti game asli. Pino diam sampai game selesai, lalu kasih review.';
    }
  }));
  el.querySelector('[data-go]').onclick = () => {
    const c = color === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : color;
    store.lastElo = elo;
    store.current = { elo, color: c, assisted, pgn: '' };
    save();
    location.hash = '#/play/game';
  };
  return null;
}

function playGame(el) {
  const cur = store.current;
  if (!cur) { location.hash = '#/play'; return null; }
  const bot = BOTS.find((b) => b.elo === cur.elo);
  const help = cur.assisted
    ? { warn: Infinity, hints: Infinity, undo: Infinity, threats: true, feedback: true }
    : { warn: 0, hints: 0, undo: 0, threats: false, feedback: false };
  return mountGame(el, {
    bot, color: cur.color, pgn: cur.pgn, help,
    onSave: (pgn) => { cur.pgn = pgn; save(); },
    onEnd: (result, { usedHelp }) => {
      store.current = null;
      store.games++;
      if (result === 'win') {
        store.wins++;
        store.bestBot = Math.max(store.bestBot, bot.elo);
        store.crowns = store.crowns || {};
        store.crowns[bot.elo] = Math.max(store.crowns[bot.elo] || 0, usedHelp ? 1 : 2);
      }
      save();
      bumpDaily('games');
    },
    endActions: [
      { label: 'Main lagi', fn: () => { store.current = { ...cur, pgn: '' }; save(); route(); } },
      { label: 'Ganti bot', href: '#/play' },
    ],
  });
}

const routes = {
  '': home,
  play: (el, sub) => (sub === 'game' ? playGame(el) : playSetup(el)),
  puzzles: puzzleScreen,
  learn: learnScreen,
  climb: climbScreen,
};

let cleanup = null;
function route() {
  cleanup?.();
  cleanup = null;
  const [name = '', ...args] = location.hash.replace(/^#\/?/, '').split('/');
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === name));
  app.innerHTML = '';
  window.scrollTo(0, 0);
  cleanup = (routes[name] || home)(app, ...args) || null;
}
window.addEventListener('hashchange', route);
route();
