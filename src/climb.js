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
import { confirmBox } from './ui.js';

const FLOORS = ['udin', 'sari', 'joko', 'rina', 'bambang', 'laras'].map((id) => BOTS.find((b) => b.id === id)); // rank 2 -> 3 vs 400 ... rank 7 -> 8 vs 1200
const PUZZLES_PER_ROOM = 2;
const TAUNT = {
  udin: { id: 'Kata orang aku gampang. Coba buktiin!', en: "They say I'm easy. Prove it!" },
  sari: { id: 'Aku udah hafal pembukaan. Kamu?', en: "I've memorised my openings. Have you?" },
  joko: { id: 'Satu bidak nganggur, langsung kuambil.', en: 'Leave one piece loose and it is mine.' },
  rina: { id: 'Sabar ya, aku main pelan tapi pasti.', en: 'Slow and steady. I will grind you down.' },
  bambang: { id: 'Juara RT nggak gampang digeser, Nak.', en: "The neighbourhood champ doesn't step aside, kid." },
  laras: { id: 'Sampai sini? Lumayan. Tapi aku penjaga terakhir.', en: 'Made it this far? Cute. I guard the last rank.' },
};
const RELICS = {
  heart: { ic: 'heart', c: 'var(--red)', name: { id: '+1 Nyawa', en: '+1 Life' }, desc: { id: 'Tambah satu kesempatan (maks 5).', en: 'One more chance (max 5).' }, apply: (r) => { r.hearts = Math.min(5, r.hearts + 1); } },
  shields: { ic: 'shield', c: 'var(--blue)', name: { id: '+2 Tameng', en: '+2 Shields' }, desc: { id: 'Pino nahan 2 blunder berikutnya.', en: 'Pino catches your next 2 blunders.' }, apply: (r) => { r.shields += 2; } },
  hints: { ic: 'bulb', c: 'var(--yellow)', name: { id: '+2 Hint', en: '+2 Hints' }, desc: { id: 'Panah hijau ke langkah terbaik.', en: 'Green arrow to the best move.' }, apply: (r) => { r.hints += 2; } },
  undo: { ic: 'undo', c: 'var(--purple)', name: { id: 'Jam Pasir', en: 'Hourglass' }, desc: { id: '+1 undo di duel mana pun.', en: '+1 undo in any duel.' }, apply: (r) => { r.undos = (r.undos || 0) + 1; } },
};
const newStats = () => ({ solved: 0, clean: 0, wins: 0, losses: 0 });
const newRun = () => ({ rank: 2, hearts: 3, shields: 2, hints: 2, undos: 0, stage: 'puzzle', pi: 0, pgn: null, color: 'white', stats: newStats() });
const sideName = (c) => (c === 'white' ? L('putih', 'White') : L('hitam', 'Black'));

const hud = (r) => `<div class="hud">
  <span class="chip heart" title="${L('Nyawa', 'Lives')}">${icon('heart')} <b>${r.hearts}</b></span>
  <span class="chip shield" title="${L('Tameng blunder', 'Blunder shields')}">${icon('shield')} ${r.shields}</span>
  <span class="chip bulb" title="Hint">${icon('bulb')} ${r.hints}</span>
  ${r.undos ? `<span class="chip undo" title="Undo">${icon('undo')} ${r.undos}</span>` : ''}
  <span class="chip">${icon('climb')} ${L('Baris', 'Rank')} ${r.rank}/8</span></div>`;

const runStats = (s) => `<div class="run-stats">
  <span><b>${s.solved}</b>${L('puzzle', 'puzzles')}</span><span><b>${s.clean}</b>${L('sekali coba', 'first try')}</span>
  <span><b>${s.wins}</b>${L('duel menang', 'duels won')}</span><span><b>${s.losses}</b>${L('kalah', 'lost')}</span></div>`;

function relicPick(r) {
  if (!r.offer) {
    const pool = Object.keys(RELICS).filter((k) => k !== 'heart' || r.hearts < 5);
    r.offer = pool.sort(() => Math.random() - 0.5).slice(0, 3);
    save();
  }
  return `<h2>${L('Pilih hadiahmu', 'Choose your reward')}</h2>
    <p class="muted small">${L('Duel dimenangkan! Ambil satu, sisanya hilang.', 'Duel won! Take one, the rest vanish.')}</p>
    <div class="relics">${r.offer.map((k, i) => { const x = RELICS[k]; return `<button class="relic" data-relic="${k}" style="--c:${x.c};--i:${i}">
      <span class="relic-ic">${icon(x.ic)}</span><b>${L(x.name)}</b><small>${L(x.desc)}</small></button>`; }).join('')}</div>`;
}

export function climbScreen(app, sub) {
  const r = store.climb;
  if (r && !r.stats) r.stats = newStats();
  if (sub === 'play' && r && r.rank < 8 && r.hearts > 0 && !r.offer && !r.reward) return r.stage === 'puzzle' ? puzzleRoom(app, r) : battle(app, r);

  const rank = r ? r.rank : 2;
  const squares = [8, 7, 6, 5, 4, 3, 2, 1].map((k) => {
    const foe = FLOORS[k - 3];
    const here = k === rank;
    const fog = foe && k > rank + 1;
    return `<div class="sq ${k % 2 ? 'dark' : 'light'} ${here ? 'here' : ''} ${k < rank ? 'past' : ''} ${fog ? 'fog' : ''} ${k === rank + 1 ? 'next' : ''}">
      <span class="rk">${k}</span>
      ${here ? `<span class="pino bob">${mascot(r?.hearts <= 0 ? 'sad' : 'happy', { crown: k === 8 })}</span>` : ''}
      ${k === 8 && !here ? `<span class="goal8">${icon('crown')}</span>` : ''}
      ${foe && k > rank ? `<span class="foe ${k === 8 ? 'boss' : ''}" style="--d:${k * 0.23}s">${avatar(foe.av)}<small>${k === 8 ? 'BOSS' : foe.elo}</small></span>` : ''}
      ${k < rank && k > 2 ? `<span class="beaten">${icon('check')}</span>` : ''}
    </div>`;
  }).join('');
  const sparks = Array.from({ length: 12 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--t:${6 + (i % 5) * 1.7}s;--dl:${-i * 1.3}s;--s:${3 + (i % 3) * 2}px"></i>`).join('');

  let card;
  if (!r) {
    card = `<h1>${L('Climb: Perjalanan Pion', "Climb: A Pawn's Journey")}</h1>
      <p>${L('Setiap pion bisa jadi ratu. Bawa Pino dari <b>baris 2</b> ke <b>baris 8</b> buat promosi!', 'Every pawn can become a queen. Take Pino from <b>rank 2</b> to <b>rank 8</b> to promote!')}</p>
      <ul>
        <li>${L(`Tiap baris: <b>ruang puzzle</b> (${PUZZLES_PER_ROOM} puzzle), lalu <b>duel</b> lawan bot yang makin kuat (400 → 1200).`, `Each rank: a <b>puzzle room</b> (${PUZZLES_PER_ROOM} puzzles), then a <b>duel</b> against a tougher bot (400 → 1200).`)}</li>
        <li>${L('Puzzle benar di percobaan pertama = hadiah tameng atau hint.', 'Solve a puzzle first try to win a shield or a hint.')}</li>
        <li>${L('Menang duel = pilih <b>1 dari 3 hadiah</b>: nyawa, tameng, hint, atau jam pasir (undo).', 'Win a duel and <b>pick 1 of 3 rewards</b>: a life, shields, hints, or an hourglass (undo).')}</li>
        <li>${L('Tameng: Pino ngingetin waktu kamu blunder, dan kamu boleh tarik langkah.', 'Shield: Pino warns you when you blunder and lets you take it back.')}</li>
        <li>${L('Kalah duel = nyawa berkurang satu. Nyawa habis = run selesai. Remis = ulang duel.', 'Lose a duel, lose a life. Out of lives, the run ends. Draw = replay the duel.')}</li>
      </ul>
      <p class="muted">${L(`Rekor: baris ${store.bestFloor || 2}`, `Best: rank ${store.bestFloor || 2}`)}</p>
      <button class="btn primary big shine" data-start>${icon('play')} ${L('Mulai run', 'Start run')}</button>`;
  } else {
    const foe = FLOORS[r.rank - 2];
    const finished = r.rank >= 8 || r.hearts <= 0;
    if (r.rank >= 8) card = `<h1>${icon('crown')} ${L('PROMOSI!', 'PROMOTED!')}</h1><p>${L('Pino jadi ratu! Kamu ngalahin semua lawan sampai 1200, jadi target 1000 udah lewat. Saatnya main di chess.com atau lichess!', "Pino is a queen! You beat every opponent up to 1200, so 1000 is behind you. Time to play on chess.com or lichess!")}</p>${runStats(r.stats)}`;
    else if (r.hearts <= 0) card = `<h1>${L('Run selesai', 'Run over')}</h1><p>${L(`Pino sampai di baris ${r.rank}. Latih lagi temanya, lalu coba lagi!`, `Pino made it to rank ${r.rank}. Drill the themes, then go again!`)}</p>${runStats(r.stats)}`;
    else if (r.reward) card = relicPick(r);
    else card = `<h2>${L('Baris', 'Rank')} ${r.rank}: ${r.stage === 'puzzle' ? `${L('Ruang Puzzle', 'Puzzle Room')} (${r.pi}/${PUZZLES_PER_ROOM})` : `${L('Duel lawan', 'Duel vs')} ${foe.name}`}</h2>
      ${r.stage === 'puzzle' ? `<p class="muted">${L('Pemanasan dulu. Kumpulin tameng dan hint buat duel.', 'Warm up first. Collect shields and hints for the duel.')}</p>` : ''}
      <div class="foe-card ${r.rank === 7 ? 'boss' : ''}">${avatar(foe.av)}<div><b>${foe.name}</b> <span class="chip">${icon('bolt')} ${foe.elo}</span>${r.rank === 7 ? ' <span class="chip boss-chip">BOSS</span>' : ''}
        <p class="taunt">${L(TAUNT[foe.id])}</p></div></div>
      <a class="btn primary big shine" href="#/climb/play">${icon(r.stage === 'puzzle' ? 'puzzle' : 'swords')} ${r.stage === 'puzzle' ? L('Masuk ruang puzzle', 'Enter puzzle room') : r.pgn ? L('Lanjutkan duel', 'Continue duel') : L('Mulai duel', 'Start duel')}</a>`;
    card = `${hud(r)}${card}${finished ? `<button class="btn primary big" data-new>${icon('reset')} ${L('Run baru', 'New run')}</button>` : `<button class="btn subtle" data-quit>${L('Akhiri run', 'End run')}</button>`}`;
  }

  app.innerHTML = `<section class="page"><div class="climb-wrap" style="--p:${(rank - 2) / 6}">
    <div class="sky" aria-hidden="true">${sparks}</div>
    <div class="file">${squares}</div>
    <div class="climb-side"><div class="card">${card}</div></div>
  </div></section>`;
  const fresh = () => { store.climb = newRun(); save(); climbScreen(app); };
  app.querySelector('[data-start]')?.addEventListener('click', fresh);
  app.querySelector('[data-new]')?.addEventListener('click', fresh);
  app.querySelector('[data-quit]')?.addEventListener('click', async () => {
    const ok = await confirmBox({ title: L('Akhiri run?', 'End this run?'), text: L(`Pino udah di baris ${r.rank}. Kalau diakhiri, run ini hilang dan mulai dari baris 2 lagi.`, `Pino is on rank ${r.rank}. Ending the run throws it away and you restart from rank 2.`),
      ok: L('Akhiri', 'End run'), cancel: L('Lanjut manjat', 'Keep climbing'), danger: true, icon: 'flag', mood: 'sad' });
    if (ok) { store.climb = null; save(); climbScreen(app); }
  });
  // "the rest vanish", as the card says: the other two fade away and the pick pops
  let picked = false;
  app.querySelectorAll('[data-relic]').forEach((b) => b.addEventListener('click', () => {
    if (picked) return;
    picked = true;
    RELICS[b.dataset.relic].apply(r);
    delete r.offer; delete r.reward; save();
    sfx('good');
    app.querySelectorAll('[data-relic]').forEach((x) => {
      if (x !== b) x.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.85)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
    });
    b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' });
    setTimeout(() => climbScreen(app), 650);
  }));

  // A life lost since the last visit to the map: the heart chip counts down and a "-1" floats off it
  // (a big stamp in the middle used to land on the black button and vanish into it).
  if (r?.lost) {
    delete r.lost; save();
    app.querySelector('.sq.here .pino')?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-12%) rotate(-8deg)' }, { transform: 'translateX(10%) rotate(6deg)' }, { transform: 'none' }], { duration: 450, iterations: 2 });
    const chip = app.querySelector('.hud .heart');
    if (chip) {
      const n = chip.querySelector('b');
      n.textContent = r.hearts + 1;
      setTimeout(() => {
        n.textContent = r.hearts;
        chip.classList.add('lose');
        const minus = document.createElement('i');
        minus.className = 'minus';
        minus.textContent = L('-1 nyawa', '-1 life');
        chip.append(minus);
        sfx('lose');
      }, 350);
    }
  }
  // Celebrate a rank climbed since the last visit to the map.
  if (r?.climbed) {
    delete r.climbed; save();
    const wrap = app.querySelector('.climb-wrap');
    const pino = app.querySelector('.sq.here .pino');
    pino?.animate([{ transform: 'translateY(115%) scale(1.1, .8)' }, { transform: 'translateY(-30%) scale(.9, 1.15)', offset: 0.5 }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    // the stamp lands where the card is, so the card (the reward pick) waits until the stamp has faded
    const hold = r.rank >= 8 ? 1600 : 800;
    const side = app.querySelector('.climb-side');
    side.classList.add('held');
    setTimeout(() => {
      if (r.rank >= 8) { stamp(wrap, L('PROMOSI!', 'PROMOTED!'), 'mate', { big: true, hold }); confetti(160); sfx('win'); }
      else { stamp(wrap, L('NAIK!', 'RANK UP!'), 'good', { big: true, hold }); confetti(60); }
    }, 350);
    setTimeout(() => {
      side.classList.remove('held');
      side.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' });
    }, 350 + hold + 700);
  }
  return null;
}

function puzzleRoom(app, r) {
  const foe = FLOORS[r.rank - 2];
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head"><a href="#/climb" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${L('Ruang Puzzle', 'Puzzle Room')} · ${L('Baris', 'Rank')} ${r.rank}</h2></div>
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
        r.stats.solved++; if (clean) r.stats.clean++;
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
  const help = { warn: r.shields, hints: r.hints, undo: r.undos || 0, threats: true, feedback: true };
  return mountGame(app, {
    bot: foe,
    color: r.color,
    pgn: r.pgn,
    help,
    intro: !r.pgn,
    onSave: (pgn) => { r.pgn = pgn; save(); },
    onHelp: (h) => { r.shields = h.warn; r.hints = h.hints; r.undos = h.undo; save(); },
    onEnd: (result) => {
      r.pgn = null;
      store.games++;
      if (result === 'win') {
        store.wins++;
        store.bestBot = Math.max(store.bestBot, foe.elo);
        r.stats.wins++;
        r.rank++;
        r.climbed = true;
        r.stage = 'puzzle';
        if (r.rank < 8) r.reward = true;
      } else if (result === 'loss') { r.hearts--; r.lost = true; r.stats.losses++; }
      store.bestFloor = Math.max(store.bestFloor, r.rank);
      save();
      bumpDaily('games');
    },
    endActions: [{ label: `${icon('climb')} ${L('Balik ke peta', 'Back to map')}`, href: '#/climb' }],
  });
}
