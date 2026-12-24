// Your own mistakes (#/mistakes): fetches your recent Lichess or Chess.com games, lets Stockfish find the slips,
// says which kind keeps coming back, and hands them to you as puzzles (#/mistakes/<kind>).
import { Chess } from 'chess.js';
import { Board, gameHtml } from './board.js';
import { analyse } from './engine.js';
import { winChance, motif, uciToMove, sanOf } from './coach.js';
import { slipKind, missedMate, uciOf } from './grading.js';
import { goodEnough, openReview } from './review.js';
import { explainMiss } from './puzzles.js';
import { api } from './account.js';
import { esc } from './online.js';
import { store, save } from './store.js';
import { miniBoard } from './mini.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { stamp, sfx } from './fx.js';

const SITES = { chesscom: 'Chess.com', lichess: 'Lichess' };
const KINDS = {
  gave: { icon: 'target', c: 'var(--red)', theme: 'hangingPiece', name: ['Ninggalin bidak', 'Leaving pieces hanging'], tip: ['Sebelum jalan, cek dulu: habis ini bidak mana yang bisa dimakan?', 'Before you move, ask: what can they take after this?'] },
  forked: { icon: 'fork', c: 'var(--blue)', theme: 'fork', name: ['Kena garpu', 'Walking into forks'], tip: ['Lihat lompatan kuda lawan dulu, garpu paling sering dari situ.', 'Check where their knights can jump, most forks start there.'] },
  tactic: { icon: 'burst', c: 'var(--pink)', theme: 'discoveredAttack', name: ['Kena taktik', 'Falling for tactics'], tip: ['Bidaknya baru ilang beberapa langkah lagi. Hitung skak dan makan lawan sampai habis.', 'You lose material a few moves later. Follow their checks and captures to the end.'] },
  mated: { icon: 'king', c: 'var(--purple)', theme: 'defensiveMove', name: ['Raja nggak aman', 'Leaving the king open'], tip: ['Cari semua skak yang lawan punya sebelum kamu nyerang.', 'Look for every check they have before you attack.'] },
  missedMate: { icon: 'queen', c: 'var(--orange)', theme: 'mateIn2', name: ['Skakmat kelewat', 'Missing checkmate'], tip: ['Kalau raja lawan terbuka, cek semua skak sampai habis.', 'When their king is open, look at every check to the end.'] },
  missedPiece: { icon: 'bolt', c: 'var(--green)', theme: 'hangingPiece', name: ['Kesempatan makan kelewat', 'Missing material'], tip: ['Tiap lawan jalan, tanya: bidak mana yang barusan nggak dijaga lagi?', 'After each of their moves, ask: what did that stop defending?'] },
  quiet: { icon: 'eye', c: 'var(--ink)', theme: 'mix', name: ['Kalah posisi', 'Losing the thread'], tip: ['Bukan soal bidak. Cari rencana lawan dulu, baru langkahmu.', 'No piece was lost. Find their plan first, then your move.'] },
};
const kindName = (kind) => L(...KINDS[kind].name);
const LIMIT = 0.2; // from here on classify() calls it a mistake
const LOOK = { depth: 10, movetime: 300 };
const CONFIRM = { depth: 15, movetime: 1500 };

const ERRORS = {
  no_player: () => L('Username itu nggak ketemu.', "That username doesn't exist."),
  bad_player: () => L('Username cuma boleh huruf, angka, _ dan -.', 'Usernames only have letters, digits, _ and -.'),
  site_busy: () => L('Situsnya lagi rame. Coba lagi sebentar.', 'That site is busy. Try again in a minute.'),
  slow_down: () => L('Kebanyakan nyoba. Tunggu 10 menit ya.', 'Too many tries. Wait 10 minutes.'),
};

/** Every move of yours that threw away a fifth of the win or more, or let a short mate go. */
async function findSlips(game, alive) {
  const c = new Chess();
  c.loadPgn(game.moves);
  const H = c.history({ verbose: true });
  const mine = game.color[0], found = [];
  const over = (mv) => new Chess(mv.after).isGameOver();
  const cost = (before, after) => winChance(before.score) + winChance(after.score);
  for (let ply = 0; ply < H.length && alive(); ply++) {
    const mv = H[ply];
    if (mv.color !== mine || over(mv)) continue;
    const [before] = await analyse(mv.before, LOOK);
    if (before.move === uciOf(mv)) continue;
    const [after] = await analyse(mv.after, LOOK);
    if (cost(before, after) < LIMIT && !missedMate(before.score, -after.score)) continue;
    const best = await analyse(mv.before, CONFIRM), reply = await analyse(mv.after, CONFIRM);
    if (best[0].move === uciOf(mv) || (cost(best[0], reply[0]) < LIMIT && !missedMate(best[0].score, -reply[0].score))) continue;
    found.push({ url: game.url, ply, best: best[0].move, score: best[0].score, kind: slipKind(mv, best, reply), done: false });
  }
  return found;
}

const gameOf = (slip) => store.mistakes.games.find((g) => g.url === slip.url);
const slipsOf = (kind) => store.mistakes.slips.filter((s) => s.kind === kind);

/** The position of a slip: { fen, played, last } where `last` is the opponent's move that led there. */
function sceneOf(slip) {
  const c = new Chess();
  const moves = gameOf(slip).moves.split(' ');
  moves.slice(0, slip.ply).forEach((san) => c.move(san));
  const last = c.history({ verbose: true }).at(-1);
  return { fen: c.fen(), last, played: moves[slip.ply] };
}

const day = (at) => new Date(at).toLocaleDateString(L('id-ID', 'en-GB'), { day: 'numeric', month: 'short' });

function resultsHtml() {
  const { games, slips } = store.mistakes;
  if (!slips.length) return `<p class="lede">${L(`Nggak ada salah besar di ${games.length} game ini. Mantap!`, `No big mistakes in these ${games.length} games. Nice!`)}</p>`;
  const kinds = Object.keys(KINDS).map((kind) => [kind, slipsOf(kind)]).filter(([, list]) => list.length).sort((a, b) => b[1].length - a[1].length);
  const [top, topList] = kinds[0];
  const next = topList.find((s) => !s.done) || slips.find((s) => !s.done) || slips[0];
  const { fen, last } = sceneOf(next), color = gameOf(next).color;
  return `<div class="pz-hero">
      <a class="pz-feature" href="#/mistakes/${next.kind}">${miniBoard(fen, { orientation: color, mark: last ? [last.from, last.to] : [] })}
        <span class="pz-cap"><small>${L('Paling sering', 'Most often')}</small><b>${kindName(top)}: ${L(`${topList.length} dari ${slips.length} salahmu.`, `${topList.length} of your ${slips.length} mistakes.`)}</b>
          <span>${L(...KINDS[top].tip)}</span><span class="btn primary">${icon('play')} ${L('Coba lagi', 'Try them again')}</span></span></a>
      <div class="pz-side"><div class="pz-stats"><span><b>${games.length}</b>${L('game dicek', games.length === 1 ? 'game checked' : 'games checked')}</span><span><b>${slips.filter((s) => s.done).length}/${slips.length}</b>${L('udah bener', 'put right')}</span></div>
        <a class="link" href="#/puzzles/${KINDS[top].theme}">${icon('puzzle')} ${L('Latihan puzzle yang mirip', 'More puzzles like these')}</a></div></div>
    <section class="pz-group"><h4 class="grid-head">${L('Jenis salah', 'Kinds of mistakes')}</h4><div class="pz-rows">${kinds.map(([kind, list]) => {
    const done = list.filter((s) => s.done).length;
    return `<a class="pz-row" href="#/mistakes/${kind}" style="--c:${KINDS[kind].c}"><span class="tile-ic">${icon(KINDS[kind].icon)}</span>
        <span class="pz-name"><b>${kindName(kind)}</b><small>${L(...KINDS[kind].tip)}</small></span>
        <span class="pz-prog"><span class="progress"><span style="width:${(100 * done) / list.length}%"></span></span><small>${done}/${list.length}</small></span></a>`;
  }).join('')}</div></section>
    <section class="pz-group"><h4 class="grid-head">${L('Game yang dicek', 'Games checked')}</h4><div class="pz-rows">${games.map((g, i) => {
    const n = slips.filter((s) => s.url === g.url).length;
    return `<button class="pz-row" data-game="${i}"><span class="tile-ic">${icon('chart')}</span><span class="pz-name"><b>${esc(g.opp)} <small>${esc(g.elo)}</small></b><small>${day(g.at)} · ${esc(g.speed)}</small></span>
        <span class="pz-prog"><small>${n ? L(`${n} salah`, `${n} mistake${n > 1 ? 's' : ''}`) : L('bersih', 'clean')}</small></span></button>`;
  }).join('')}</div></section>`;
}

function listScreen(app) {
  let site = store.mistakes?.site || 'chesscom', gone = false;
  app.innerHTML = `<section class="page"><div class="page-head"><a href="#/puzzles" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a>
      <div class="grow"><p class="kicker">Lichess · Chess.com</p><h1>${L('Salahmu sendiri', 'Your own mistakes')}</h1></div></div>
    <div class="pz-page scroll fill">
      <form class="ms-form">
        <div class="seg">${Object.entries(SITES).map(([key, name]) => `<button type="button" data-site="${key}">${name}</button>`).join('')}</div>
        <label class="field">Username<input name="player" required minlength="2" maxlength="30" pattern="[A-Za-z0-9_\\-]+" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(store.mistakes?.player || '')}"></label>
        <button class="btn primary">${icon('chart')} ${L('Cek game', 'Check my games')}</button>
      </form>
      <p class="muted small ms-note" role="status">${L('20 game publik terakhir, nggak perlu login. Stockfish jalan di browser kamu, jadi butuh satu dua menit.', 'Your last 20 public games, no login needed. Stockfish runs in your browser, so it takes a minute or two.')}</p>
      <div class="rv-prog" hidden><i></i></div>
      <div class="ms-results"></div>
    </div></section>`;
  const $ = (s) => app.querySelector(s);
  const form = $('.ms-form'), note = $('.ms-note'), results = $('.ms-results');
  const drawSite = () => form.querySelectorAll('[data-site]').forEach((b) => b.classList.toggle('on', b.dataset.site === site));
  const drawResults = () => { results.innerHTML = store.mistakes?.games.length ? resultsHtml() : ''; };
  drawSite();
  drawResults();

  form.querySelector('.seg').onclick = (e) => {
    const b = e.target.closest('[data-site]');
    if (!b) return;
    site = b.dataset.site;
    drawSite();
  };
  results.onclick = (e) => {
    const b = e.target.closest('[data-game]');
    if (!b) return;
    const g = store.mistakes.games[+b.dataset.game];
    openReview({ pgn: g.moves, color: g.color, opp: g.opp, elo: g.elo, back: '#/mistakes' });
  };

  async function check(player) {
    note.textContent = L('Ngambil game…', 'Fetching your games…');
    const { games: fetched } = await api(`/api/import?site=${site}&player=${encodeURIComponent(player)}`);
    const readable = fetched.map(({ pgn, ...g }) => { const c = new Chess(); c.loadPgn(pgn); return { ...g, moves: c.history().join(' ') }; }).filter((g) => g.moves);
    if (gone) return;
    if (!readable.length) { note.textContent = L('Nggak ada game catur biasa yang baru di akun itu.', 'No recent standard games on that account.'); return; }
    // games checked earlier keep their results, so coming back only costs the new ones
    const same = store.mistakes?.site === site && store.mistakes.player.toLowerCase() === player.toLowerCase();
    const checked = same ? store.mistakes.games.filter((g) => readable.some((r) => r.url === g.url)) : [];
    store.mistakes = { site, player, games: checked, slips: same ? store.mistakes.slips.filter((s) => checked.some((g) => g.url === s.url)) : [] };
    const fresh = readable.filter((r) => !checked.some((g) => g.url === r.url));
    drawResults();
    $('.rv-prog').hidden = false;
    for (const [i, g] of fresh.entries()) {
      note.textContent = L(`Game ${i + 1} dari ${fresh.length}, lawan ${g.opp}…`, `Game ${i + 1} of ${fresh.length}, against ${g.opp}…`);
      const slips = await findSlips(g, () => !gone);
      if (gone) return;
      store.mistakes.games = [...store.mistakes.games, g].sort((a, b) => b.at - a.at);
      store.mistakes.slips.push(...slips);
      save();
      $('.rv-prog i').style.width = `${(100 * (i + 1)) / fresh.length}%`;
    }
    save();
    drawResults();
    $('.rv-prog').hidden = true;
    note.textContent = fresh.length ? L('Selesai. Pencet jenis salahnya buat ngulang posisinya.', 'Done. Pick a kind to replay those positions.') : L('Belum ada game baru sejak terakhir dicek.', 'No new games since the last check.');
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const button = form.querySelector('.btn');
    button.disabled = true;
    note.classList.remove('bad-note');
    check(form.player.value.trim()).catch((err) => {
      note.classList.add('bad-note');
      note.textContent = ERRORS[err.code]?.() || L('Gagal ngambil game. Cek internet terus coba lagi.', "Couldn't get your games. Check your connection and try again.");
      $('.rv-prog').hidden = true;
    }).finally(() => { button.disabled = false; });
  };
  return () => { gone = true; };
}

function trainScreen(app, kind) {
  const list = slipsOf(kind);
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head"><a href="#/mistakes" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${kindName(kind)}</h2></div>
      <div class="stats"><span class="chip ms-count"></span><button class="chip ms-game">${icon('chart')} ${L('Lihat game-nya', 'See the game')}</button></div>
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
  let at = Math.max(0, list.findIndex((s) => !s.done)), round = 0, slip, scene;

  function start() {
    const mine = ++round;
    slip = list[at];
    scene = sceneOf(slip);
    const game = gameOf(slip);
    $('.ms-count').textContent = `${at + 1}/${list.length}`;
    board.layers = {};
    board.cg.set({ orientation: game.color });
    board.setUser(null);
    board.load(scene.last ? scene.last.before : scene.fen);
    say(coachEl, L(`Lawan <b>${esc(game.opp)}</b>, ${day(game.at)}. Di sini kamu main <b>${scene.played}</b>. Cari langkah yang lebih bagus!`, `Against <b>${esc(game.opp)}</b>, ${day(game.at)}. Here you played <b>${scene.played}</b>. Find something better!`), 'think');
    setTimeout(() => {
      if (mine !== round) return;
      if (scene.last) board.move(scene.last.san);
      board.setUser(game.color);
    }, 450);
  }

  function solved(uci, mood, lead) {
    round++;
    const why = motif(scene.fen, uci);
    board.setUser(null);
    board.setLayer('hint', []);
    board.setLayer('why', why.shapes);
    say(coachEl, `${lead} ${why.text}`, mood);
  }

  board.onMove = async (mv) => {
    const mine = round;
    board.setUser(null);
    board.setLayer('hint', []);
    const ok = await goodEnough(mv, slip.best, slip.score);
    if (mine !== round) return;
    if (ok) {
      slip.done = true;
      save();
      stamp(board.wrap, L('BENAR!', 'CORRECT!'), 'good');
      solved(uciOf(mv), 'wow', L(`<b>${mv.san}</b>, betul! Kali ini nggak kejadian lagi.`, `<b>${mv.san}</b>, correct! Not this time.`));
      return;
    }
    sfx('bad');
    say(coachEl, L('Belum tepat. Aku cek dulu kenapa…', 'Not quite. Let me show you why…'), 'worried', 'bad');
    const why = await explainMiss({ fen: mv.before, uci: uciOf(mv) }, false);
    if (mine !== round) return;
    say(coachEl, `${why} ${L('Coba lagi.', 'Try again.')}`, 'worried', 'bad');
    board.undo();
    board.setUser(gameOf(slip).color);
  };

  $('.ms-game').onclick = () => { const g = gameOf(slip); openReview({ pgn: g.moves, color: g.color, opp: g.opp, elo: g.elo, back: `#/mistakes/${kind}` }); };
  $('.tools').onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'next') { at = (at + 1) % list.length; start(); return; }
    if (!a || board.user === null) return;
    if (a === 'hint') board.setLayer('hint', [{ orig: slip.best.slice(0, 2), brush: 'green' }]);
    if (a === 'sol') {
      const san = sanOf(scene.fen, slip.best);
      board.move(uciToMove(slip.best));
      solved(slip.best, 'think', L(`Yang bagus <b>${san}</b>.`, `The move was <b>${san}</b>.`));
    }
  };
  start();
  return () => { round++; board.destroy(); };
}

export function mistakesScreen(app, kind) {
  if (Object.hasOwn(KINDS, kind || '') && store.mistakes && slipsOf(kind).length) return trainScreen(app, kind);
  return listScreen(app);
}
