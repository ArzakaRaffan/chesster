// Roguelike run: Pino marches from rank 2 to rank 8 (promotion). Each rank = puzzle room + bot battle.
import { BOTS, mountGame } from './play.js';
import { Board, gameHtml } from './board.js';
import { pickPuzzle, recordPuzzle, startPuzzle, bumpDaily } from './puzzles.js';
import { store, save } from './store.js';
import { mascot, say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { avatar } from './avatars.js';
import { stamp, confetti, sfx } from './fx.js';

const FLOORS = ['udin', 'sari', 'joko', 'rina', 'bambang', 'laras'].map((id) => BOTS.find((b) => b.id === id)); // rank 2 -> 3 vs 400 ... rank 7 -> 8 vs 1200
const PUZZLES_PER_ROOM = 2;
const newRun = () => ({ rank: 2, hearts: 3, shields: 2, hints: 2, stage: 'puzzle', pi: 0, pgn: null, color: 'white' });
const sideName = (c) => (c === 'white' ? L('putih', 'White') : L('hitam', 'Black'));

const hud = (r) => `<div class="hud">
  <span class="chip heart" title="${L('Nyawa', 'Lives')}">${icon('heart')} ${r.hearts}</span>
  <span class="chip shield" title="${L('Tameng blunder', 'Blunder shields')}">${icon('shield')} ${r.shields}</span>
  <span class="chip bulb" title="Hint">${icon('bulb')} ${r.hints}</span>
  <span class="chip">${icon('climb')} ${L('Baris', 'Rank')} ${r.rank}/8</span></div>`;

export function climbScreen(app, sub) {
  const r = store.climb;
  if (sub === 'play' && r && r.rank < 8 && r.hearts > 0) return r.stage === 'puzzle' ? puzzleRoom(app, r) : battle(app, r);

  const rank = r ? r.rank : 2;
  const squares = [8, 7, 6, 5, 4, 3, 2, 1].map((k) => {
    const foe = FLOORS[k - 3];
    const here = k === rank;
    return `<div class="sq ${k % 2 ? 'dark' : 'light'} ${here ? 'here' : ''} ${k < rank ? 'past' : ''}">
      <span class="rk">${k}</span>
      ${here ? `<span class="pino bob">${mascot(r?.hearts <= 0 ? 'sad' : 'happy', { crown: k === 8 })}</span>` : ''}
      ${k === 8 && !here ? `<span class="foe goal8">${icon('crown')}</span>` : ''}
      ${foe && k > rank ? `<span class="foe">${avatar(foe.av)}<small>${foe.elo}</small></span>` : ''}
    </div>`;
  }).join('');

  let card;
  if (!r) {
    card = `<h1>${L('Climb: Perjalanan Pion', "Climb: A Pawn's Journey")}</h1>
      <p>${L('Setiap pion bisa jadi ratu. Bawa Pino dari <b>baris 2</b> ke <b>baris 8</b> buat promosi!', 'Every pawn can become a queen. Take Pino from <b>rank 2</b> to <b>rank 8</b> to promote!')}</p>
      <ul>
        <li>${L(`Tiap baris: <b>ruang puzzle</b> (${PUZZLES_PER_ROOM} puzzle), lalu <b>duel</b> lawan bot yang makin kuat (400 → 1200).`, `Each rank: a <b>puzzle room</b> (${PUZZLES_PER_ROOM} puzzles), then a <b>duel</b> against a tougher bot (400 → 1200).`)}</li>
        <li>${L('Puzzle benar di percobaan pertama = hadiah tameng atau hint.', 'Solve a puzzle first try to win a shield or a hint.')}</li>
        <li>${L('Tameng: Pino ngingetin waktu kamu blunder, dan kamu boleh tarik langkah.', 'Shield: Pino warns you when you blunder and lets you take it back.')}</li>
        <li>${L('Kalah duel = nyawa berkurang satu. Nyawa habis = run selesai. Remis = ulang duel.', 'Lose a duel, lose a life. Out of lives, the run ends. Draw = replay the duel.')}</li>
      </ul>
      <p class="muted">${L(`Rekor: baris ${store.bestFloor || 2}`, `Best: rank ${store.bestFloor || 2}`)}</p>
      <button class="btn primary big shine" data-start>${icon('play')} ${L('Mulai run', 'Start run')}</button>`;
  } else {
    const foe = FLOORS[r.rank - 2];
    const finished = r.rank >= 8 || r.hearts <= 0;
    if (r.rank >= 8) card = `<h1>${icon('crown')} ${L('PROMOSI!', 'PROMOTED!')}</h1><p>${L('Pino jadi ratu! Kamu ngalahin semua lawan sampai 1200, jadi target 1000 udah lewat. Saatnya main di chess.com atau lichess!', "Pino is a queen! You beat every opponent up to 1200, so 1000 is behind you. Time to play on chess.com or lichess!")}</p>`;
    else if (r.hearts <= 0) card = `<h1>${L('Run selesai', 'Run over')}</h1><p>${L(`Pino sampai di baris ${r.rank}. Latih lagi temanya, lalu coba lagi!`, `Pino made it to rank ${r.rank}. Drill the themes, then go again!`)}</p>`;
    else card = `<h2>${L('Baris', 'Rank')} ${r.rank}: ${r.stage === 'puzzle' ? `${L('Ruang Puzzle', 'Puzzle Room')} (${r.pi}/${PUZZLES_PER_ROOM})` : `${L('Duel lawan', 'Duel vs')} ${foe.name}`}</h2>
      ${r.stage === 'puzzle' ? `<p class="muted">${L('Pemanasan dulu. Kumpulin tameng dan hint buat duel.', 'Warm up first. Collect shields and hints for the duel.')}</p>`
        : `<div class="foe-card">${avatar(foe.av)}<div><b>${foe.name}</b> <span class="chip">${icon('bolt')} ${foe.elo}</span><p class="muted small">${L(foe.bio)}</p></div></div>`}
      <a class="btn primary big shine" href="#/climb/play">${icon(r.stage === 'puzzle' ? 'puzzle' : 'swords')} ${r.stage === 'puzzle' ? L('Masuk ruang puzzle', 'Enter puzzle room') : r.pgn ? L('Lanjutkan duel', 'Continue duel') : L('Mulai duel', 'Start duel')}</a>`;
    card = `${hud(r)}${card}${finished ? `<button class="btn primary big" data-new>${icon('reset')} ${L('Run baru', 'New run')}</button>` : `<button class="btn subtle" data-quit>${L('Akhiri run', 'End run')}</button>`}`;
  }

  app.innerHTML = `<section class="page"><div class="climb-wrap">
    <div class="file">${squares}</div>
    <div class="climb-side"><div class="card">${card}</div></div>
  </div></section>`;
  const fresh = () => { store.climb = newRun(); save(); climbScreen(app); };
  app.querySelector('[data-start]')?.addEventListener('click', fresh);
  app.querySelector('[data-new]')?.addEventListener('click', fresh);
  app.querySelector('[data-quit]')?.addEventListener('click', () => { if (confirm(L('Akhiri run ini?', 'End this run?'))) { store.climb = null; save(); climbScreen(app); } });

  // Celebrate a rank climbed since the last visit to the map.
  if (r?.climbed) {
    delete r.climbed; save();
    const wrap = app.querySelector('.climb-wrap');
    const pino = app.querySelector('.sq.here .pino');
    pino?.animate([{ transform: 'translateY(115%) scale(1.1, .8)' }, { transform: 'translateY(-30%) scale(.9, 1.15)', offset: 0.5 }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    setTimeout(() => {
      if (r.rank >= 8) { stamp(wrap, L('PROMOSI!', 'PROMOTED!'), 'mate', { big: true, hold: 1600 }); confetti(160); sfx('win'); }
      else { stamp(wrap, L('NAIK!', 'RANK UP!'), 'good', { big: true }); confetti(60); }
    }, 350);
  }
  return null;
}

function puzzleRoom(app, r) {
  const foe = FLOORS[r.rank - 2];
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head"><a href="#/climb" class="back">${icon('left')}</a><h2>${L('Ruang Puzzle', 'Puzzle Room')} · ${L('Baris', 'Rank')} ${r.rank}</h2></div>
      ${hud(r)}
      <div class="coach"></div>
      <div class="tools"><button data-a="sol">${icon('eye')}<span>${L('Solusi', 'Solution')}</span></button><button data-a="next" class="primary" disabled>${icon('right')}<span>${L('Lanjut', 'Next')}</span></button></div>`,
  });
  const coachEl = app.querySelector('.coach');
  const nextBtn = app.querySelector('[data-a=next]');
  const board = new Board(app.querySelector('.board'));
  let run = null, recorded = false;

  function load() {
    const p = pickPuzzle('mix', foe.elo);
    recorded = false;
    nextBtn.disabled = true;
    run = startPuzzle(board, p, {
      onStart: (c) => say(coachEl, L(`Puzzle ${r.pi + 1}/${PUZZLES_PER_ROOM}. Kamu pegang <b>${sideName(c)}</b>. Benar sekali coba = hadiah!`, `Puzzle ${r.pi + 1}/${PUZZLES_PER_ROOM}. You have <b>${sideName(c)}</b>. Solve it first try for a prize!`), 'happy'),
      onRight: () => { sfx('good'); say(coachEl, L('Betul! Terus…', 'Correct! Keep going…'), 'happy'); },
      onWrong: () => {
        if (!recorded) { recorded = true; recordPuzzle(p, false); }
        stamp(board.wrap, L('SALAH!', 'WRONG!'), 'bad', { hold: 450 });
        sfx('bad');
        say(coachEl, L('Belum tepat, tapi selesaikan dulu ya.', 'Not quite, but finish it anyway.'), 'worried', 'bad');
      },
      onSolved: (clean) => {
        if (!recorded) { recorded = true; recordPuzzle(p, clean); }
        let msg = L('Selesai, tapi kali ini tanpa hadiah.', 'Done, but no prize this time.');
        if (clean) {
          const shield = (r.pi + r.rank) % 2 === 0;
          if (shield) r.shields++; else r.hints++;
          msg = shield ? L('Hadiah: <b>+1 tameng</b>!', 'Prize: <b>+1 shield</b>!') : L('Hadiah: <b>+1 hint</b>!', 'Prize: <b>+1 hint</b>!');
          stamp(board.wrap, shield ? L('+1 TAMENG', '+1 SHIELD') : '+1 HINT', shield ? 'info' : 'gold');
        }
        r.pi++;
        if (r.pi >= PUZZLES_PER_ROOM) { r.stage = 'battle'; r.pi = 0; r.color = r.rank % 2 ? 'black' : 'white'; }
        save();
        app.querySelector('.hud').outerHTML = hud(r);
        app.querySelectorAll('.hud .chip').forEach((c) => c.classList.add('bump'));
        nextBtn.disabled = false;
        nextBtn.querySelector('span').textContent = r.stage === 'battle' ? L(`Duel lawan ${foe.name}`, `Duel ${foe.name}`) : L('Puzzle berikutnya', 'Next puzzle');
        say(coachEl, msg, clean ? 'wow' : 'think');
      },
    });
  }
  app.querySelector('[data-a=sol]').onclick = () => run?.solution();
  nextBtn.onclick = () => { if (r.stage === 'battle') { run?.cancel(); board.destroy(); cleanup = battle(app, r); } else load(); };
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
    intro: !r.pgn,
    onSave: (pgn) => { r.pgn = pgn; save(); },
    onHelp: (h) => { r.shields = h.warn; r.hints = h.hints; save(); },
    onEnd: (result) => {
      r.pgn = null;
      store.games++;
      if (result === 'win') {
        store.wins++;
        store.bestBot = Math.max(store.bestBot, foe.elo);
        r.rank++;
        r.climbed = true;
        r.stage = 'puzzle';
        if (foe.elo === 1000) r.hearts = Math.min(5, r.hearts + 1);
      } else if (result === 'loss') r.hearts--;
      store.bestFloor = Math.max(store.bestFloor, r.rank);
      save();
      bumpDaily('games');
    },
    endActions: [{ label: `${icon('climb')} ${L('Balik ke peta', 'Back to map')}`, href: '#/climb' }],
  });
}
