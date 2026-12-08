// Tactics puzzles from the Lichess puzzle database (CC0).
import { Chess } from 'chess.js';
import PUZZLES from './data/puzzles.json';
import { Board, gameHtml } from './board.js';
import { store, save } from './store.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { stamp, confetti, sfx, countUp } from './fx.js';

export const THEMES = {
  mix: { icon: 'dice', c: 'var(--yellow)', name: { id: 'Campur', en: 'Mixed' }, desc: { id: 'Semua tema diacak. Paling mirip game beneran.', en: 'Every theme, shuffled. Closest to a real game.' } },
  hangingPiece: { icon: 'target', c: 'var(--red)', name: { id: 'Bidak Menggantung', en: 'Hanging Pieces' }, desc: { id: 'Makan bidak lawan yang nggak dijaga.', en: 'Grab pieces nobody is defending.' } },
  mateIn1: { icon: 'king', c: 'var(--purple)', name: { id: 'Mat 1 Langkah', en: 'Mate in 1' }, desc: { id: 'Cari skakmat dalam satu langkah.', en: 'Find checkmate in one move.' } },
  fork: { icon: 'fork', c: 'var(--blue)', name: { id: 'Garpu (Fork)', en: 'Fork' }, desc: { id: 'Satu bidak nyerang dua sasaran sekaligus.', en: 'One piece hits two targets at once.' } },
  pin: { icon: 'pin', c: 'var(--orange)', name: { id: 'Pin', en: 'Pin' }, desc: { id: 'Kunci bidak lawan supaya nggak bisa gerak.', en: 'Freeze a piece in front of a bigger one.' } },
  skewer: { icon: 'skewer', c: 'var(--pink)', name: { id: 'Tusuk Sate (Skewer)', en: 'Skewer' }, desc: { id: 'Serang bidak besar, makan yang di belakangnya.', en: 'Hit the big piece, take the one behind it.' } },
  backRankMate: { icon: 'wall', c: 'var(--green)', name: { id: 'Mat Baris Belakang', en: 'Back-Rank Mate' }, desc: { id: 'Raja kekurung pionnya sendiri.', en: 'A king trapped behind its own pawns.' } },
  discoveredAttack: { icon: 'burst', c: 'var(--yellow)', name: { id: 'Serangan Tersingkap', en: 'Discovered Attack' }, desc: { id: 'Geser satu bidak, bidak di belakangnya ikut nyerang.', en: 'Move one piece to unleash the one behind it.' } },
  mateIn2: { icon: 'queen', c: 'var(--purple)', name: { id: 'Mat 2 Langkah', en: 'Mate in 2' }, desc: { id: 'Skakmat dalam dua langkah.', en: 'Checkmate in two moves.' } },
  trappedPiece: { icon: 'cage', c: 'var(--blue)', name: { id: 'Bidak Terjebak', en: 'Trapped Piece' }, desc: { id: 'Kurung bidak lawan sampai nggak bisa kabur.', en: "Box a piece in until it can't escape." } },
  opening: { icon: 'book', c: 'var(--green)', name: { id: 'Taktik Pembukaan', en: 'Opening Tactics' }, desc: { id: 'Jebakan dan taktik di awal game.', en: 'Traps and tricks in the first moves.' } },
  endgame: { icon: 'checkered', c: 'var(--orange)', name: { id: 'Akhir Permainan', en: 'Endgame' }, desc: { id: 'Selesaikan dengan teknik yang bersih.', en: 'Finish the job with clean technique.' } },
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

const sideName = (c) => (c === 'white' ? L('putih', 'White') : L('hitam', 'Black'));

/** #/puzzles and #/puzzles/<theme> */
export function puzzleScreen(app, theme) {
  if (!theme || !THEMES[theme]) {
    app.innerHTML = `<section class="page">
      <div class="page-head"><h1 class="grow">${L('Puzzle Taktik', 'Tactics Puzzles')}</h1>
        <span class="chip bulb">${icon('star')} ${L('Rating', 'Rating')} ${store.puzzleRating}</span></div>
      <div class="grid themes fill stagger">${Object.entries(THEMES).map(([k, t], i) => {
        const pool = poolFor(k);
        const solved = pool.filter((p) => store.solved[p.id]).length;
        return `<a class="tile" href="#/puzzles/${k}" style="--i:${i};--c:${t.c}"><span class="tile-ic">${icon(t.icon)}</span>
          <div class="txt"><h3>${L(t.name)}</h3><p>${L(t.desc)}</p><div class="progress"><div style="width:${(100 * solved) / pool.length}%"></div></div><small>${solved}/${pool.length}</small></div></a>`;
      }).join('')}</div></section>`;
    return null;
  }

  const t = THEMES[theme];
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head"><a href="#/puzzles" class="back">${icon('left')}</a><h2>${L(t.name)}</h2></div>
      <div class="stats"><span class="chip bulb">${icon('star')} <b class="pr">${store.puzzleRating}</b><span class="delta"></span></span><span class="chip fire">${icon('fire')} <b class="streak">0</b></span><span class="chip pinfo"></span></div>
      <div class="coach"></div>
      <div class="tools">
        <button data-a="hint">${icon('bulb')}<span>${L('Petunjuk', 'Hint')}</span></button>
        <button data-a="sol">${icon('eye')}<span>${L('Solusi', 'Solution')}</span></button>
        <button data-a="next" class="primary">${icon('right')}<span>${L('Berikutnya', 'Next')}</span></button>
      </div>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'));
  let run = null, streak = 0, current = null, recorded = false;

  function next() {
    run?.cancel();
    current = pickPuzzle(theme, store.puzzleRating, current ? [current.id] : []);
    recorded = false;
    $('.pinfo').innerHTML = `${icon('puzzle')} ${current.rating}`;
    run = startPuzzle(board, current, {
      onStart: (c) => say(coachEl, L(`Giliranmu, kamu pegang <b>${sideName(c)}</b>. Cari langkah terbaik!`, `Your move. You have <b>${sideName(c)}</b>. Find the best move!`), 'happy'),
      onRight: () => { sfx('good'); say(coachEl, L('Betul! Terus…', 'Correct! Keep going…'), 'happy'); },
      onWrong: () => {
        if (!recorded) { recorded = true; record(false); }
        stamp(board.wrap, L('SALAH!', 'WRONG!'), 'bad', { hold: 450 });
        sfx('bad');
        say(coachEl, L('Belum tepat. Coba lagi! Cek dulu: skak, makan, ancaman.', 'Not quite. Try again! Look at checks, captures, threats.'), 'worried', 'bad');
      },
      onSolved: (clean) => {
        if (!recorded) { recorded = true; record(clean); }
        if (clean && streak > 0 && streak % 5 === 0) { stamp(board.wrap, L(`${streak} BERUNTUN!`, `${streak} IN A ROW!`), 'gold', { big: true }); confetti(70); }
        else if (clean) stamp(board.wrap, L('BENAR!', 'SOLVED!'), 'good');
        say(coachEl, clean ? L('Mantap, beres! Rating naik.', 'Nailed it! Rating up.') : L('Selesai. Puzzle ini dihitung gagal, tapi polanya udah kamu lihat.', "Done. This one counts as a miss, but now you've seen the pattern."), clean ? 'wow' : 'think');
      },
    });
  }
  function record(ok) {
    const before = store.puzzleRating;
    const d = recordPuzzle(current, ok);
    streak = ok ? streak + 1 : 0;
    countUp($('.pr'), before, store.puzzleRating);
    $('.delta').textContent = ` ${d >= 0 ? '+' : ''}${d}`;
    $('.delta').className = `delta ${d >= 0 ? 'green' : 'red'}`;
    $('.streak').textContent = streak;
    $('.fire').classList.remove('bump'); void $('.fire').offsetWidth; $('.fire').classList.add('bump');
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
