// Roguelike run: Pino marches from rank 2 to rank 8 (promotion). Each rank = puzzle room + bot battle.
import { BOTS, mountGame } from './play.js';
import { Board } from './board.js';
import { pickPuzzle, recordPuzzle, startPuzzle, bumpDaily } from './puzzles.js';
import { store, save } from './store.js';
import { mascot, say } from './mascot.js';

const FLOORS = BOTS.slice(0, 6); // rank 2 -> 3 vs 400 ... rank 7 -> 8 vs 1200
const PUZZLES_PER_ROOM = 2;
const newRun = () => ({ rank: 2, hearts: 3, shields: 2, hints: 2, stage: 'puzzle', pi: 0, pgn: null, color: 'white' });

const hud = (r) => `<div class="hud"><span title="Nyawa">❤️ ${r.hearts}</span><span title="Blunder shield">🛡 ${r.shields}</span><span title="Hint">💡 ${r.hints}</span><span>Baris ${r.rank}/8</span></div>`;

export function climbScreen(app, sub) {
  const r = store.climb;
  if (sub === 'play' && r && r.rank < 8 && r.hearts > 0) return r.stage === 'puzzle' ? puzzleRoom(app, r) : battle(app, r);

  if (!r) {
    app.innerHTML = `<section class="page climb-intro">
      <div class="hero">${mascot('happy')}<div>
        <h1>Climb: Perjalanan Pion</h1>
        <p>Setiap pion bisa jadi ratu. Bawa Pino dari <b>baris 2</b> ke <b>baris 8</b> untuk promosi!</p>
        <ul>
          <li>Tiap baris: <b>ruang puzzle</b> (${PUZZLES_PER_ROOM} puzzle) lalu <b>duel</b> lawan bot yang makin kuat (400 → 1200).</li>
          <li>Puzzle benar di percobaan pertama = hadiah <b>🛡 shield</b> atau <b>💡 hint</b>.</li>
          <li>🛡 Shield: Pino memperingatkan saat kamu blunder dan kamu bisa tarik langkah.</li>
          <li>Kalah duel = −1 ❤️. Nyawa habis = run selesai. Remis = ulang duel.</li>
        </ul>
        <p class="muted">Run terbaik: baris ${store.bestFloor || 2}</p>
        <button class="btn primary big" data-start>Mulai Run</button>
      </div></div></section>`;
    app.querySelector('[data-start]').onclick = () => { store.climb = newRun(); save(); climbScreen(app); };
    return null;
  }

  const finished = r.rank >= 8 || r.hearts <= 0;
  const squares = [8, 7, 6, 5, 4, 3, 2, 1].map((rank) => {
    const foe = FLOORS[rank - 3];
    const here = rank === r.rank;
    return `<div class="sq ${rank % 2 ? 'dark' : 'light'} ${here ? 'here' : ''} ${rank < r.rank ? 'past' : ''}">
      <span class="rk">${rank}</span>
      ${here ? `<span class="pino">${mascot(r.hearts <= 0 ? 'sad' : 'happy', { crown: rank === 8 })}</span>` : ''}
      ${foe && rank > r.rank ? `<span class="foe">${foe.emoji}<small>${rank === 8 ? '👑 ' : ''}${foe.elo}</small></span>` : ''}
    </div>`;
  }).join('');

  const foe = FLOORS[r.rank - 2];
  let action = '';
  if (r.rank >= 8) action = `<h2>👑 PROMOSI!</h2><p>Pino jadi ratu. Kamu mengalahkan semua lawan sampai 1200. Target 1000 sudah lewat. Waktunya main di chess.com/lichess!</p>`;
  else if (r.hearts <= 0) action = `<h2>Run selesai</h2><p>Pino sampai baris ${r.rank}. Lihat review game terakhir, latih temanya, lalu coba lagi!</p>`;
  else action = `<h2>Baris ${r.rank}: ${r.stage === 'puzzle' ? `Ruang Puzzle (${r.pi}/${PUZZLES_PER_ROOM})` : `Duel vs ${foe.emoji} ${foe.name} (${foe.elo})`}</h2>
    <p class="muted">${r.stage === 'puzzle' ? 'Pemanasan dulu. Kumpulkan shield & hint untuk duel.' : foe.bio}</p>
    <a class="btn primary big" href="#/climb/play">${r.stage === 'puzzle' ? 'Masuk ruang puzzle' : r.pgn ? 'Lanjutkan duel' : 'Mulai duel'} →</a>`;

  app.innerHTML = `<section class="page climb">
    <div class="climb-wrap">
      <div class="file">${squares}</div>
      <div class="climb-side">${hud(r)}${action}
        ${finished ? '<button class="btn primary big" data-new>Run baru</button>' : '<button class="btn subtle" data-quit>Akhiri run</button>'}
      </div>
    </div></section>`;
  app.querySelector('[data-new]')?.addEventListener('click', () => { store.climb = newRun(); save(); climbScreen(app); });
  app.querySelector('[data-quit]')?.addEventListener('click', () => { if (confirm('Akhiri run ini?')) { store.climb = null; save(); climbScreen(app); } });
  return null;
}

function puzzleRoom(app, r) {
  const foe = FLOORS[r.rank - 2];
  app.innerHTML = `
  <div class="game">
    <div class="board-col"><div class="board-row"><div class="board"></div></div></div>
    <aside class="panel">
      <div class="panel-head"><a href="#/climb" class="back">←</a><h2>Ruang Puzzle · Baris ${r.rank}</h2></div>
      ${hud(r)}
      <div class="coach"></div>
      <div class="tools"><button data-a="sol">👁 Solusi</button><button data-a="next" class="primary" disabled>Lanjut →</button></div>
    </aside>
  </div>`;
  const coachEl = app.querySelector('.coach');
  const nextBtn = app.querySelector('[data-a=next]');
  const board = new Board(app.querySelector('.board'));
  let run = null, recorded = false;

  function load() {
    const p = pickPuzzle('mix', foe.elo);
    recorded = false;
    nextBtn.disabled = true;
    run = startPuzzle(board, p, {
      onStart: (c) => say(coachEl, `Puzzle ${r.pi + 1}/${PUZZLES_PER_ROOM}. Main <b>${c === 'white' ? 'putih' : 'hitam'}</b>. Benar sekali coba = hadiah!`, 'happy'),
      onRight: () => say(coachEl, 'Benar! Lanjutkan…', 'happy'),
      onWrong: () => {
        if (!recorded) { recorded = true; recordPuzzle(p, false); }
        say(coachEl, 'Belum tepat, tapi selesaikan dulu ya.', 'worried');
      },
      onSolved: (clean) => {
        if (!recorded) { recorded = true; recordPuzzle(p, clean); }
        let msg = 'Selesai, tanpa hadiah kali ini.';
        if (clean) {
          const shield = (r.pi + r.rank) % 2 === 0;
          if (shield) r.shields++; else r.hints++;
          msg = `Hadiah: ${shield ? '🛡 +1 shield' : '💡 +1 hint'}!`;
        }
        r.pi++;
        if (r.pi >= PUZZLES_PER_ROOM) { r.stage = 'battle'; r.pi = 0; r.color = r.rank % 2 ? 'black' : 'white'; }
        save();
        app.querySelector('.hud').outerHTML = hud(r);
        nextBtn.disabled = false;
        nextBtn.textContent = r.stage === 'battle' ? `Duel vs ${foe.name} →` : 'Puzzle berikutnya →';
        say(coachEl, msg, clean ? 'wow' : 'think');
      },
    });
  }
  app.querySelector('[data-a=sol]').onclick = () => run?.solution();
  nextBtn.onclick = () => { if (r.stage === 'battle') { run?.cancel(); board.destroy(); battleSwap(); } else load(); };
  const battleSwap = () => { cleanup = battle(app, r); };
  let cleanup = () => { run?.cancel(); board.destroy(); };
  load();
  return () => cleanup();
}

function battle(app, r) {
  const foe = FLOORS[r.rank - 2];
  const help = { warn: r.shields, hints: r.hints, undo: 0, threats: true, feedback: true };
  return mountGame(app, {
    bot: foe,
    color: r.color,
    pgn: r.pgn,
    help,
    onSave: (pgn) => { r.pgn = pgn; save(); },
    onHelp: (h) => { r.shields = h.warn; r.hints = h.hints; save(); },
    onEnd: (result) => {
      r.pgn = null;
      store.games++;
      if (result === 'win') {
        store.wins++;
        store.bestBot = Math.max(store.bestBot, foe.elo);
        r.rank++;
        r.stage = 'puzzle';
        if (foe.elo === 1000) r.hearts = Math.min(5, r.hearts + 1);
      } else if (result === 'loss') r.hearts--;
      store.bestFloor = Math.max(store.bestFloor, r.rank);
      save();
      bumpDaily('games');
    },
    endActions: [{ label: 'Kembali ke peta', href: '#/climb' }],
  });
}
