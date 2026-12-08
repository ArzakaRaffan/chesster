// Tactics puzzles from the Lichess puzzle database (CC0).
import { Chess } from 'chess.js';
import PUZZLES from './data/puzzles.json';
import { Board } from './board.js';
import { store, save } from './store.js';
import { say } from './mascot.js';

export const THEMES = {
  mix: { name: 'Campur', icon: '🎲', desc: 'Semua tema, acak. Paling mirip game asli.' },
  hangingPiece: { name: 'Bidak Tergantung', icon: '🎯', desc: 'Makan bidak lawan yang tidak dilindungi.' },
  mateIn1: { name: 'Mate in 1', icon: '♚', desc: 'Temukan skakmat dalam satu langkah.' },
  fork: { name: 'Fork', icon: '🍴', desc: 'Serang dua bidak sekaligus.' },
  pin: { name: 'Pin', icon: '📌', desc: 'Kunci bidak lawan ke bidak yang lebih berharga.' },
  skewer: { name: 'Skewer', icon: '🍢', desc: 'Serang bidak berharga, makan yang di belakangnya.' },
  backRankMate: { name: 'Back-rank Mate', icon: '🧱', desc: 'Mate di baris belakang yang terkurung pion.' },
  discoveredAttack: { name: 'Discovered Attack', icon: '💥', desc: 'Buka jalur bidak di belakang untuk serangan ganda.' },
  mateIn2: { name: 'Mate in 2', icon: '♛', desc: 'Skakmat dalam dua langkah.' },
  trappedPiece: { name: 'Bidak Terjebak', icon: '🪤', desc: 'Kurung bidak lawan sampai tidak bisa kabur.' },
  opening: { name: 'Taktik Opening', icon: '📖', desc: 'Jebakan & taktik di awal game.' },
  endgame: { name: 'Endgame', icon: '🏁', desc: 'Selesaikan dengan teknik.' },
};

export const poolFor = (theme) => (theme === 'mix' ? PUZZLES : PUZZLES.filter((p) => p.themes.includes(theme)));

/** Unsolved puzzles nearest the target rating, picked at random from the closest few. */
export function pickPuzzle(theme, rating, exclude = []) {
  const pool = poolFor(theme).filter((p) => !exclude.includes(p.id));
  const fresh = pool.filter((p) => !(p.id in store.solved));
  const list = (fresh.length ? fresh : pool).slice().sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating));
  return list[Math.floor(Math.random() * Math.min(6, list.length))];
}

export function recordPuzzle(p, success) {
  const expected = 1 / (1 + 10 ** ((p.rating - store.puzzleRating) / 400));
  const delta = Math.round(24 * ((success ? 1 : 0) - expected));
  store.puzzleRating = Math.max(100, store.puzzleRating + delta);
  store.solved[p.id] = success;
  bumpDaily('puzzles');
  save();
  return delta;
}

export function bumpDaily(key) {
  const today = new Date().toISOString().slice(0, 10);
  if (store.daily?.date !== today) store.daily = { date: today, puzzles: 0, games: 0, learn: 0 };
  store.daily[key]++;
  save();
}

/**
 * Run one puzzle on `board`. cb: { onStart(color), onRight(), onWrong(), onSolved(cleanFirstTry) }.
 * Returns { hint(), solution(), cancel() }.
 */
export function startPuzzle(board, p, cb) {
  let i = 0, failed = false, done = false, cancelled = false;
  const userColor = new Chess(p.fen).turn() === 'w' ? 'black' : 'white';
  board.layers = {};
  board.cg.set({ orientation: userColor });
  board.load(p.fen);
  board.setUser(null);
  cb.onStart?.(userColor);

  const finish = () => { done = true; board.setUser(null); cb.onSolved(!failed); };
  const opponent = () => setTimeout(() => {
    if (cancelled) return;
    board.move(p.moves[i++]);
    if (i >= p.moves.length) return finish();
    board.setUser(userColor);
  }, 450);

  board.onMove = (mv) => {
    const want = p.moves[i];
    const uci = mv.from + mv.to;
    board.setLayer('hint', []);
    const ok = uci === want.slice(0, 4) || board.chess.isCheckmate();
    board.setUser(null);
    if (!ok) {
      failed = true;
      cb.onWrong();
      setTimeout(() => { if (!cancelled) { board.undo(); board.setUser(userColor); } }, 500);
      return;
    }
    if (want[4] && mv.promotion !== want[4]) { board.undo(); board.move(want); }
    i++;
    if (i >= p.moves.length || board.chess.isCheckmate()) return finish();
    cb.onRight();
    opponent();
  };
  opponent();

  return {
    hint() {
      if (done || i % 2 === 0) return;
      failed = true;
      board.setLayer('hint', [{ orig: p.moves[i].slice(0, 2), brush: 'green' }]);
    },
    solution() {
      if (done || i % 2 === 0) return;
      failed = true;
      board.setUser(null);
      const play = () => {
        if (cancelled) return;
        board.setLayer('hint', [{ orig: p.moves[i].slice(0, 2), dest: p.moves[i].slice(2, 4), brush: 'green' }]);
        board.move(p.moves[i++]);
        if (i >= p.moves.length) { board.setLayer('hint', []); return finish(); }
        setTimeout(play, 700);
      };
      play();
    },
    cancel() { cancelled = true; },
  };
}

/** #/puzzles and #/puzzles/<theme> */
export function puzzleScreen(app, theme) {
  if (!theme || !THEMES[theme]) {
    app.innerHTML = `<section class="page">
      <h1>Puzzle Taktik</h1>
      <p class="muted">Puzzle asli dari game manusia (database Lichess). Rating puzzle kamu: <b>${store.puzzleRating}</b></p>
      <div class="grid">${Object.entries(THEMES).map(([k, t]) => {
        const pool = poolFor(k);
        const solved = pool.filter((p) => store.solved[p.id]).length;
        return `<a class="card" href="#/puzzles/${k}"><div class="icon">${t.icon}</div><h3>${t.name}</h3><p>${t.desc}</p><div class="progress"><div style="width:${(100 * solved) / pool.length}%"></div></div><small class="muted">${solved}/${pool.length} selesai</small></a>`;
      }).join('')}</div></section>`;
    return null;
  }

  const t = THEMES[theme];
  app.innerHTML = `
  <div class="game">
    <div class="board-col"><div class="board-row"><div class="board"></div></div></div>
    <aside class="panel">
      <div class="panel-head"><a href="#/puzzles" class="back">←</a><h2>${t.icon} ${t.name}</h2></div>
      <div class="stats"><span>Rating: <b class="pr">${store.puzzleRating}</b></span><span>Streak: <b class="streak">0</b> 🔥</span><span class="muted pinfo"></span></div>
      <div class="coach"></div>
      <div class="tools">
        <button data-a="hint">💡 Petunjuk</button>
        <button data-a="sol">👁 Solusi</button>
        <button data-a="next" class="primary">Berikutnya →</button>
      </div>
    </aside>
  </div>`;
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'));
  let run = null, streak = 0, current = null, recorded = false;

  function next() {
    run?.cancel();
    current = pickPuzzle(theme, store.puzzleRating, current ? [current.id] : []);
    recorded = false;
    $('.pinfo').textContent = `Puzzle ${current.rating}`;
    run = startPuzzle(board, current, {
      onStart: (c) => say(coachEl, `Giliranmu, main <b>${c === 'white' ? 'putih' : 'hitam'}</b>. Temukan langkah terbaik!`, 'happy'),
      onRight: () => say(coachEl, 'Benar! Lanjutkan…', 'happy'),
      onWrong: () => {
        if (!recorded) { recorded = true; record(false); }
        say(coachEl, 'Belum tepat. Coba lagi! Cek dulu: skak, makan, ancaman.', 'worried');
      },
      onSolved: (clean) => {
        if (!recorded) { recorded = true; record(clean); }
        say(coachEl, clean ? `✅ Selesai! Rating naik.` : 'Selesai. Puzzle ini dihitung gagal, tapi polanya sudah kamu lihat 👍', clean ? 'wow' : 'think');
      },
    });
  }
  function record(ok) {
    const d = recordPuzzle(current, ok);
    streak = ok ? streak + 1 : 0;
    $('.pr').textContent = `${store.puzzleRating} (${d >= 0 ? '+' : ''}${d})`;
    $('.streak').textContent = streak;
  }

  $('.tools').onclick = (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'next') next();
    if (a === 'hint') { run.hint(); if (!recorded) { recorded = true; record(false); } }
    if (a === 'sol') { run.solution(); if (!recorded) { recorded = true; record(false); } }
  };
  next();
  return () => { run?.cancel(); board.destroy(); };
}
