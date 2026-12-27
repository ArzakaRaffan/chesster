// Tactics puzzles from the Lichess puzzle database (CC0).
import { Chess } from 'chess.js';
import PUZZLES from './data/puzzles.json';
import { Board, gameHtml } from './board.js';
import { store, save } from './store.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { stamp, confetti, sfx, countUp } from './fx.js';
import { motif, explain, uciToMove } from './coach.js';
import { analyse } from './engine.js';
import { miniBoard } from './mini.js';
import { rate, rdNow, keepRecent, RD_START, RD_MIN } from './glicko.js';

export const THEMES = {
  mix: { icon: 'dice', c: 'var(--yellow)', name: { id: 'Campur', en: 'Mixed' }, desc: { id: 'Semua tema diacak. Paling mirip game beneran.', en: 'Every theme, shuffled. Closest to a real game.' } },
  hangingPiece: { icon: 'target', c: 'var(--red)', name: { id: 'Bidak Nggak Dijaga', en: 'Hanging Pieces' }, desc: { id: 'Makan bidak lawan yang nggak dijaga.', en: 'Grab pieces nobody is defending.' } },
  mateIn1: { icon: 'king', c: 'var(--purple)', name: { id: 'Mat 1 Langkah', en: 'Mate in 1' }, desc: { id: 'Cari skakmat dalam satu langkah.', en: 'Find checkmate in one move.' } },
  fork: { icon: 'fork', c: 'var(--blue)', name: { id: 'Garpu (Fork)', en: 'Fork' }, desc: { id: 'Satu bidak nyerang dua sasaran sekaligus.', en: 'One piece hits two targets at once.' } },
  pin: { icon: 'pin', c: 'var(--orange)', name: { id: 'Pin', en: 'Pin' }, desc: { id: 'Kunci bidak lawan supaya nggak bisa gerak.', en: 'Freeze a piece in front of a bigger one.' } },
  skewer: { icon: 'skewer', c: 'var(--pink)', name: { id: 'Tusuk Sate (Skewer)', en: 'Skewer' }, desc: { id: 'Serang bidak besar, makan yang di belakangnya.', en: 'Hit the big piece, take the one behind it.' } },
  backRankMate: { icon: 'wall', c: 'var(--green)', name: { id: 'Mat Baris Belakang', en: 'Back-Rank Mate' }, desc: { id: 'Raja kekurung pionnya sendiri.', en: 'A king trapped behind its own pawns.' } },
  discoveredAttack: { icon: 'burst', c: 'var(--yellow)', name: { id: 'Serangan Terbuka', en: 'Discovered Attack' }, desc: { id: 'Geser satu bidak, bidak di belakangnya ikut nyerang.', en: 'Move one piece to unleash the one behind it.' } },
  mateIn2: { icon: 'queen', c: 'var(--purple)', name: { id: 'Mat 2 Langkah', en: 'Mate in 2' }, desc: { id: 'Skakmat dalam dua langkah.', en: 'Checkmate in two moves.' } },
  trappedPiece: { icon: 'cage', c: 'var(--blue)', name: { id: 'Bidak Terjebak', en: 'Trapped Piece' }, desc: { id: 'Kurung bidak lawan sampai nggak bisa kabur.', en: "Box a piece in until it can't escape." } },
  opening: { icon: 'book', c: 'var(--green)', name: { id: 'Taktik Opening', en: 'Opening Tactics' }, desc: { id: 'Jebakan dan taktik di awal game.', en: 'Traps and tricks in the first moves.' } },
  endgame: { icon: 'checkered', c: 'var(--orange)', name: { id: 'Endgame', en: 'Endgame' }, desc: { id: 'Selesaikan dengan teknik yang bersih.', en: 'Finish the job with clean technique.' } },
  mateIn3: { icon: 'crown', c: 'var(--purple)', name: { id: 'Mat 3 Langkah', en: 'Mate in 3' }, desc: { id: 'Hitung tiga langkah paksa sampai mat.', en: 'Calculate three forcing moves to mate.' } },
  doubleCheck: { icon: 'bolt', c: 'var(--red)', name: { id: 'Skak Ganda', en: 'Double Check' }, desc: { id: 'Dua bidak skak sekaligus: raja wajib lari.', en: 'Two pieces give check at once: the king must run.' } },
  deflection: { icon: 'sparkle', c: 'var(--blue)', name: { id: 'Pengalihan', en: 'Deflection' }, desc: { id: 'Tarik penjaga dari tugasnya.', en: 'Lure a defender away from its job.' } },
  attraction: { icon: 'target', c: 'var(--pink)', name: { id: 'Pancingan', en: 'Attraction' }, desc: { id: 'Paksa bidak lawan ke petak yang buruk.', en: 'Drag an enemy piece onto a bad square.' } },
  sacrifice: { icon: 'fire', c: 'var(--orange)', name: { id: 'Pengorbanan', en: 'Sacrifice' }, desc: { id: 'Kasih bidak dulu, menang lebih banyak nanti.', en: 'Give material now, win more later.' } },
  promotion: { icon: 'pawn', c: 'var(--green)', name: { id: 'Promosi', en: 'Promotion' }, desc: { id: 'Antar pion jadi ratu.', en: 'Walk a pawn all the way to a queen.' } },
  defensiveMove: { icon: 'shield', c: 'var(--blue)', name: { id: 'Bertahan', en: 'Defence' }, desc: { id: 'Temukan satu-satunya langkah yang menyelamatkan.', en: 'Find the only move that holds.' } },
};

export const poolFor = (theme) => (theme === 'mix' ? PUZZLES : PUZZLES.filter((p) => p.themes.includes(theme)));

/** The position the solver actually sees (after the opponent's setup move), for diagrams. */
export function samplePuzzle(theme) {
  const p = poolFor(theme).reduce((a, x) => (!a || Math.abs(x.rating - store.puzzleRating) < Math.abs(a.rating - store.puzzleRating) ? x : a), null);
  if (!p) return null;
  const c = new Chess(p.fen);
  const m = p.moves[0];
  try { c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); } catch { return null; }
  return { id: p.id, fen: c.fen(), side: c.turn() === 'w' ? 'white' : 'black', mark: [m.slice(0, 2), m.slice(2, 4)] };
}

/** Unsolved puzzles nearest the target rating, picked at random from the closest few. */
export function pickPuzzle(theme, rating, exclude = []) {
  const pool = poolFor(theme).filter((p) => !exclude.includes(p.id));
  const fresh = pool.filter((p) => !(p.id in store.solved));
  const list = (fresh.length ? fresh : pool).slice().sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating));
  return list[Math.floor(Math.random() * Math.min(6, list.length))];
}

// Puzzle rating is Glicko like the games. Lichess rates each puzzle from thousands of tries, so its number is fairly sure.
const PUZZLE_RD = 75;
// stores from before Glicko have no rd: give the one those past tries would have built up
function startRd() {
  let rd = RD_START;
  for (let i = Object.keys(store.solved).length; i > 0 && rd > RD_MIN; i--) rd = rate({ r: 1500, rd }, 1500, PUZZLE_RD, 0.5).rd;
  return rd;
}

// days are UTC dates, like the daily goals (bumpDaily)
const dayOf = (t) => new Date(t).toISOString().slice(0, 10);
/** The same puzzle for everyone on a given day. */
export function dailyPuzzle(day = dayOf(Date.now())) {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PUZZLES[h % PUZZLES.length];
}
/** Days in a row the daily puzzle was solved first try; still alive until a day is skipped. */
export function dailyStreak() {
  const d = store.dailyPz;
  return d && (d.date === dayOf(Date.now()) || (d.date === dayOf(Date.now() - 864e5) && d.ok)) ? d.streak : 0;
}
// only the first try of the day counts, like the rating
function recordDaily(p, success) {
  const day = dayOf(Date.now());
  if (p.id !== dailyPuzzle(day).id || store.dailyPz?.date === day) return;
  const streak = success ? dailyStreak() + 1 : 0;
  store.dailyPz = { date: day, ok: success, streak, best: Math.max(store.dailyPz?.best || 0, streak) };
}

/** A hint or the solution counts as a miss, so help never raises the rating. */
export function recordPuzzle(p, success) {
  const t = Date.now();
  const before = { r: store.puzzleRating, rd: store.puzzleRd ? rdNow(store.puzzleRd, store.puzzleAt, t) : startRd() };
  const next = rate(before, p.rating, PUZZLE_RD, success ? 1 : 0);
  store.puzzleHistory = keepRecent([...(store.puzzleHistory.length ? store.puzzleHistory : [[t, before.r]]), [t, next.r]]);
  Object.assign(store, { puzzleRating: next.r, puzzleRd: next.rd, puzzleAt: t });
  store.solved[p.id] = success;
  recordDaily(p, success);
  bumpDaily('puzzles');
  save();
  return next.r - before.r;
}

export function bumpDaily(key) {
  const today = new Date().toISOString().slice(0, 10);
  if (store.daily?.date !== today) store.daily = { date: today, puzzles: 0, games: 0, learn: 0 };
  store.daily[key]++;
  save();
}

/**
 * Run one puzzle on `board`. cb: { onStart(color), onRight(), onWrong(miss), onSolved(cleanFirstTry, key) }.
 * miss = { fen, uci, want } for explainMiss; key = your first move of the solution, for explainSolution.
 * Returns { hint(), solution(), cancel() }.
 */
export function startPuzzle(board, p, cb) {
  let i = 0, failed = false, done = false, cancelled = false, key = null;
  const userColor = new Chess(p.fen).turn() === 'w' ? 'black' : 'white';
  board.layers = {};
  board.cg.set({ orientation: userColor });
  board.load(p.fen);
  board.setUser(null);
  cb.onStart?.(userColor);

  const finish = () => { done = true; board.setUser(null); cb.onSolved(!failed, key); };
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
    const ok = (uci === want.slice(0, 4) && (!want[4] || mv.promotion === want[4])) || board.chess.isCheckmate();
    board.setUser(null);
    if (!ok) {
      failed = true;
      cb.onWrong({ fen: mv.before, uci: uci + (mv.promotion || ''), want });
      setTimeout(() => { if (!cancelled) { board.undo(); board.setUser(userColor); } }, 500);
      return;
    }
    key ||= { fen: mv.before, uci: want };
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
        if (i % 2 === 1) key ||= { fen: board.chess.fen(), uci: p.moves[i] };
        board.move(p.moves[i++]);
        if (i >= p.moves.length) { board.setLayer('hint', []); return finish(); }
        setTimeout(play, 700);
      };
      play();
    },
    cancel() { cancelled = true; },
  };
}

// most specific pattern first, broad buckets (opening/endgame) last
const TACTIC_ORDER = ['mateIn1', 'backRankMate', 'mateIn2', 'mateIn3', 'doubleCheck', 'fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'attraction', 'trappedPiece', 'sacrifice', 'promotion', 'defensiveMove', 'hangingPiece', 'opening', 'endgame'];

/** After a puzzle: name the pattern and say why the key move works. One-move solutions also get arrows. */
export function explainSolution(p, key) {
  if (!key) return null;
  const m = motif(key.fen, key.uci);
  const th = TACTIC_ORDER.find((t) => p.themes.includes(t));
  return { text: `${th ? `<b>${L('Pola', 'Pattern')}: ${L(THEMES[th].name)}.</b> ` : ''}${m.text}`, shapes: p.moves.length <= 2 ? m.shapes : [] };
}

/** Why the move you tried fails: the engine finds their best answer and the coach words it. Never reveals the solution.
 *  forcing: the position is a puzzle, where a quiet move is always wrong. */
export async function explainMiss({ fen, uci }, forcing = true) {
  const g = new Chess(fen);
  g.move(uciToMove(uci));
  if (g.isStalemate()) return L('Itu <b>pat</b>: lawan nggak punya langkah tapi nggak diskak, hasilnya remis.', "That's <b>stalemate</b>: no legal move and no check, so it's a draw.");
  if (g.isGameOver()) return '';
  const after = await analyse(g.fen(), { depth: 10, movetime: 600 });
  const ex = explain(fen, uci, [{ move: uci }], after);
  if (ex.kind !== 'reply' || !forcing) return ex.text;
  const r = new Chess(g.fen()).move(uciToMove(after[0].move)).san;
  return L(`Langkah itu nggak memaksa apa-apa, jadi lawan bebas main (misalnya <b>${r}</b>). Di puzzle selalu ada langkah yang <b>memaksa</b>: skak, makan, atau ancaman besar.`, `That move forces nothing, so they're free to play on (say <b>${r}</b>). A puzzle always has a <b>forcing</b> move: a check, a capture, or a big threat.`);
}

const sideName = (c) => (c === 'white' ? L('putih', 'White') : L('hitam', 'Black'));

/** Puzzle Rush: 3 minutes, 3 strikes, puzzles get harder each solve. Unrated (speed, not accuracy, is the point). */
function rush(app) {
  const SECS = 180, STRIKES = 3;
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head"><a href="#/puzzles" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>Puzzle Rush</h2></div>
      <div class="rush-hud"><div><small>${L('Waktu', 'Time')}</small><b class="clock">3:00</b></div><div><small>${L('Skor', 'Score')}</small><b class="score">0</b></div>
        <div><small>${L('Nyawa', 'Strikes')}</small><b class="strikes">${'<i></i>'.repeat(STRIKES)}</b></div></div>
      <div class="coach"></div>
      <div class="tools"><button data-a="go" class="primary">${icon('play')}<span>${L('Mulai', 'Start')}</span></button></div>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'));
  let run = null, score = 0, strikes = 0, left = SECS, timer = 0, over = true;
  const seen = [];
  const tick = () => {
    left--;
    $('.clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('.clock').classList.toggle('low', left <= 20);
    if (left <= 0) end(L('Waktu habis!', "Time's up!"));
  };
  function next() {
    run?.cancel();
    const p = pickPuzzle('mix', 400 + score * 45, seen);
    seen.push(p.id);
    let missed = false;
    run = startPuzzle(board, p, {
      onStart: (c) => say(coachEl, L(`Kamu <b>${sideName(c)}</b>. Gas!`, `You are <b>${sideName(c)}</b>. Go!`), 'happy'),
      onRight: () => sfx('good'),
      onWrong: () => {
        if (missed || over) return;
        missed = true; strikes++;
        sfx('bad');
        app.querySelectorAll('.strikes i')[strikes - 1]?.classList.add('x');
        stamp(board.wrap, 'X', 'bad', { hold: 300 });
        if (strikes >= STRIKES) return end(L('Tiga kali salah.', 'Three strikes.'));
        setTimeout(() => { if (!over) next(); }, 600);
      },
      onSolved: () => {
        if (over || missed) return;
        score++;
        $('.score').textContent = score;
        stamp(board.wrap, `+1`, 'good', { hold: 200 });
        setTimeout(() => { if (!over) next(); }, 350);
      },
    });
  }
  function end(why) {
    over = true;
    clearInterval(timer);
    run?.cancel();
    board.setUser(null);
    const best = score > store.rushBest;
    if (best) { store.rushBest = score; save(); confetti(80); }
    bumpDaily('puzzles');
    say(coachEl, `<h3>${why} ${L('Skor', 'Score')}: ${score}</h3><p>${best ? L('Rekor baru!', 'New best!') : L(`Rekormu ${store.rushBest}.`, `Your best is ${store.rushBest}.`)}</p>`, best ? 'wow' : 'think');
    $('[data-a=go]').innerHTML = `${icon('reset')}<span>${L('Main lagi', 'Again')}</span>`;
  }
  $('.tools').onclick = (e) => {
    if (!e.target.closest('[data-a=go]')) return;
    score = 0; strikes = 0; left = SECS; over = false; seen.length = 0;
    $('.score').textContent = 0; $('.clock').textContent = '3:00';
    app.querySelectorAll('.strikes i').forEach((x) => x.classList.remove('x'));
    clearInterval(timer); timer = setInterval(tick, 1000);
    $('[data-a=go]').innerHTML = `${icon('flag')}<span>${L('Berhenti', 'Stop')}</span>`;
    $('[data-a=go]').onclick = (ev) => { if (!over) { ev.stopPropagation(); end(L('Berhenti.', 'Stopped.')); $('[data-a=go]').onclick = null; } };
    next();
  };
  say(coachEl, L('Selesaikan sebanyak mungkin puzzle dalam 3 menit. Salah 3 kali, selesai. Soal makin susah tiap kamu benar.', 'Solve as many as you can in 3 minutes. Three misses ends the run. Each solve makes the next one harder.'), 'happy');
  return () => { over = true; clearInterval(timer); run?.cancel(); board.destroy(); };
}

/** #/puzzles and #/puzzles/<theme> */
export function puzzleScreen(app, theme, firstId) {
  if (theme === 'rush') return rush(app);
  if (!Object.hasOwn(THEMES, theme)) {
    // One diagram (the puzzle picked for you), the Rush, then plain rows grouped by kind. No wall of boards.
    const s = samplePuzzle('mix');
    const daily = dailyPuzzle();
    const dailyDone = store.dailyPz?.date === dayOf(Date.now());
    const solvedAll = Object.values(store.solved).filter(Boolean).length;
    const row = (k) => {
      const t = THEMES[k], pool = poolFor(k);
      if (!pool.length) return '';
      const solved = pool.filter((p) => store.solved[p.id]).length;
      return `<a class="pz-row" href="#/puzzles/${k}" style="--c:${t.c}"><span class="tile-ic">${icon(t.icon)}</span>
        <span class="pz-name"><b>${L(t.name)}</b><small>${L(t.desc)}</small></span>
        <span class="pz-prog"><span class="progress"><span style="width:${(100 * solved) / pool.length}%"></span></span><small>${solved}/${pool.length}</small></span></a>`;
    };
    app.innerHTML = `<section class="page">
      <div class="page-head"><div class="grow"><p class="kicker">${L(`${PUZZLES.length.toLocaleString('id-ID')} puzzle dari game asli`, `${PUZZLES.length.toLocaleString('en-US')} puzzles from real games`)}</p><h1>Puzzle</h1></div>
        <span class="chip bulb">${icon('star')} Rating <b data-count="${store.puzzleRating}">${store.puzzleRating}</b></span></div>
      <div class="pz-page scroll fill">
        <div class="pz-hero">
          <a class="pz-feature" href="#/puzzles/mix${s ? `/${s.id}` : ''}">${s ? miniBoard(s.fen, { orientation: s.side, mark: s.mark }) : ''}
            <span class="pz-cap"><small>${L('Puzzle buatmu', 'Picked for you')}</small><b>${s?.side === 'black' ? L('Hitam jalan. Cari langkah terbaik.', 'Black to move. Find the best move.') : L('Putih jalan. Cari langkah terbaik.', 'White to move. Find the best move.')}</b>
              <span class="btn primary">${icon('play')} ${L('Mulai', 'Start')}</span></span></a>
          <div class="pz-side">
            <a class="pz-rush pz-daily" href="#/puzzles/mix/${daily.id}"><span class="tile-ic">${icon('sun')}</span><b>${L('Puzzle hari ini', 'Daily puzzle')}</b>
              <span>${dailyDone ? (store.dailyPz.ok ? L('Beres! Puzzle baru besok.', 'Solved! A new one tomorrow.') : L('Belum kena hari ini. Besok ada lagi.', 'Missed today. A new one tomorrow.')) : L('Satu puzzle yang sama buat semua orang.', 'The same puzzle for everyone today.')}</span>
              <small>${L('Streak', 'Streak')}: <b>${dailyStreak()}</b> ${L('hari', dailyStreak() === 1 ? 'day' : 'days')}</small></a>
            <a class="pz-rush" href="#/puzzles/rush"><span class="tile-ic">${icon('bolt')}</span><b>Puzzle Rush</b>
              <span>${L('3 menit, 3 nyawa, soal makin susah.', '3 minutes, 3 strikes, rising difficulty.')}</span>
              <small>${L('Rekor', 'Best')}: <b data-count="${store.rushBest}">${store.rushBest}</b></small></a>
            <div class="pz-stats"><span><b data-count="${solvedAll}">${solvedAll}</b>${L('selesai', 'solved')}</span><span><b data-count="${store.puzzleRating}">${store.puzzleRating}</b>rating</span></div>
          </div>
        </div>
        <section class="pz-group"><h4 class="grid-head">${L('Dari game kamu', 'From your games')}</h4><div class="pz-rows"><a class="pz-row" href="#/mistakes" style="--c:var(--red)"><span class="tile-ic">${icon('reset')}</span>
          <span class="pz-name"><b>${L('Salahmu sendiri', 'Your own mistakes')}</b><small>${L('Ambil game dari Lichess atau Chess.com, blundermu jadi puzzle.', 'Fetch your Lichess or Chess.com games and replay the blunders.')}</small></span><span></span></a></div></section>
        ${[[L('Dasar', 'Basics'), ['hangingPiece', 'trappedPiece', 'promotion', 'defensiveMove']],
          [L('Skakmat', 'Checkmate'), ['mateIn1', 'mateIn2', 'mateIn3', 'backRankMate']],
          [L('Taktik', 'Tactics'), ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'deflection', 'attraction', 'sacrifice']],
          [L('Fase game', 'Game phase'), ['opening', 'endgame']]].map(([h, ks]) => `<section class="pz-group"><h4 class="grid-head">${h}</h4><div class="pz-rows stagger">${ks.map(row).join('')}</div></section>`).join('')}
      </div></section>`;
    return null;
  }

  const t = THEMES[theme];
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head"><a href="#/puzzles" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${L(t.name)}</h2></div>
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
  let run = null, streak = 0, current = null, recorded = false, asked = 0;

  function next() {
    run?.cancel();
    asked++;
    current = (asked === 1 && firstId && poolFor(theme).find((p) => p.id === firstId)) || pickPuzzle(theme, store.puzzleRating, current ? [current.id] : []);
    recorded = false;
    $('.pinfo').innerHTML = `${icon('puzzle')} ${current.rating}`;
    run = startPuzzle(board, current, {
      onStart: (c) => say(coachEl, L(`Giliranmu, kamu pegang <b>${sideName(c)}</b>. Cari langkah terbaik!`, `Your move. You have <b>${sideName(c)}</b>. Find the best move!`), 'happy'),
      onRight: () => { sfx('good'); say(coachEl, L('Betul! Terus…', 'Correct! Keep going…'), 'happy'); },
      onWrong: (miss) => {
        if (!recorded) { recorded = true; record(false); }
        stamp(board.wrap, L('SALAH!', 'WRONG!'), 'bad', { hold: 450 });
        sfx('bad');
        const tok = ++asked;
        say(coachEl, L('Belum tepat. Aku cek dulu kenapa…', 'Not quite. Let me show you why…'), 'worried', 'bad');
        explainMiss(miss).then((why) => { if (tok === asked) say(coachEl, `${why} ${L('Coba lagi: cek skak, makan, ancaman.', 'Try again: checks, captures, threats.')}`, 'worried', 'bad'); });
      },
      onSolved: (clean, key) => {
        asked++;
        if (!recorded) { recorded = true; record(clean); }
        if (clean && streak > 0 && streak % 5 === 0) { stamp(board.wrap, L(`${streak} BERUNTUN!`, `${streak} IN A ROW!`), 'gold', { big: true }); confetti(70); }
        else if (clean) stamp(board.wrap, L('BENAR!', 'SOLVED!'), 'good');
        const ex = explainSolution(current, key);
        if (ex?.shapes.length) board.setLayer('why', ex.shapes);
        say(coachEl, `${clean ? L('Beres! Rating naik.', 'Solved! Rating up.') : L('Selesai, dihitung gagal. Yang penting pahami polanya:', 'Done, counted as a miss. What matters is the pattern:')}${ex ? `<p>${ex.text}</p>` : ''}`, clean ? 'wow' : 'think');
      },
    });
  }
  function record(ok) {
    const before = store.puzzleRating;
    const d = recordPuzzle(current, ok);
    if (!ok) { store.redo[current.id] = new Date(Date.now() + 864e5).toISOString().slice(0, 10); save(); }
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
