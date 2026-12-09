// #/party/four: four-player chess on one device (see four.js for the rules). Any seat can be you, a friend or a bot.
import cburnett from '@lichess-org/chessground/assets/chessground.cburnett.css?raw';
import { newGame, moves, play, resign, botMove, clone, attacked, kingSq, teamOf, sqName, ROUNDS, SEATS } from './four.js';
import { gameHtml } from './board.js';
import { store, save } from './store.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { stamp, confetti, sfx } from './fx.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const ARMY = [
  { c: '#e0574b', name: { id: 'Merah', en: 'Red' } },
  { c: '#4a8fd6', name: { id: 'Biru', en: 'Blue' } },
  { c: '#e6b52e', name: { id: 'Kuning', en: 'Yellow' } },
  { c: '#47a86a', name: { id: 'Hijau', en: 'Green' } },
];
const TYPE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const TYPE_NAME = { p: ['pion', 'pawn'], n: ['kuda', 'knight'], b: ['gajah', 'bishop'], r: ['benteng', 'rook'], q: ['ratu', 'queen'], k: ['raja', 'king'] };
// the white cburnett pieces with their one white fill swapped for currentColor, so CSS can paint four armies
const PIECE_SVG = Object.fromEntries(Object.entries(TYPE).map(([t, name]) => {
  const b64 = cburnett.match(new RegExp(`piece\\.${name}\\.white \\{\\s*background-image: url\\('data:image/svg\\+xml;base64,([^']+)'`))[1];
  return [t, atob(b64).replace(/#fff\b/g, 'currentColor').replace('<svg ', '<svg viewBox="0 0 45 45" aria-hidden="true" ')];
}));
export const pieceSvg = (t, seat) => `<span class="fpc" style="color:${ARMY[seat].c}">${PIECE_SVG[t]}</span>`;

/** Small static picture of the start position, for the party card. */
export function fourThumb() {
  const g = newGame();
  return `<span class="four-board thumb">${g.board.map((pc, s) => `<i class="fsq ${(s % 8 + Math.floor(s / 8)) % 2 ? 'l' : 'd'}" style="grid-area:${8 - Math.floor(s / 8)}/${(s % 8) + 1}">${pc ? pieceSvg(pc.t, pc.o) : ''}</i>`).join('')}</span>`;
}

export function fourGame(app) {
  const saved = store.party.four;
  if (!saved) { location.hash = '#/party'; return null; }
  const { seats, level } = saved.cfg; // seats[i]: 'me' | 'friend' | 'bot'
  const g = saved.g;
  const humans = seats.map((x, i) => (x === 'bot' ? -1 : i)).filter((i) => i >= 0);
  const seatName = (i) => (seats[i] === 'bot' ? `Bot ${L(ARMY[i].name)}` : seats[i] === 'me' ? L('Kamu', 'You') : `${L('Teman', 'Friend')} ${L(ARMY[i].name)}`);

  app.innerHTML = gameHtml({
    cls: 'four',
    panel: `<div class="panel-head"><a href="#/party" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${L('Catur Berempat', 'Four-Player Chess')}</h2><span class="chip four-round"></span></div>
      <ol class="four-seats"></ol>
      <div class="coach"></div>
      <div class="tools"><button data-a="resign">${icon('flag')}<span>${L('Nyerah', 'Resign')}</span></button></div>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const boardEl = $('.board');
  boardEl.classList.add('four-board');
  boardEl.innerHTML = Array.from({ length: 64 }, (_, s) => `<button class="fsq ${(s % 8 + Math.floor(s / 8)) % 2 ? 'l' : 'd'}" data-s="${s}" style="grid-area:${8 - Math.floor(s / 8)}/${(s % 8) + 1}"></button>`).join('');
  const cells = [...boardEl.children].sort((a, b) => a.dataset.s - b.dataset.s);
  let sel = -1, gone = false, view = humans.length ? humans[0] : 0;

  const persist = () => { store.party.four = { cfg: saved.cfg, g }; save(); };
  const isHuman = (seat) => seats[seat] !== 'bot';

  function draw() {
    // the board turns so the seat to move (when it's a person) sits at the bottom
    if (isHuman(g.turn) && !g.over) view = g.turn;
    boardEl.style.setProperty('--turn', `${-90 * view}deg`);
    const legal = sel >= 0 ? moves(g).filter((m) => m.from === sel) : [];
    const danger = new Set([0, 1, 2, 3].filter((s) => g.alive[s]).map((s) => kingSq(g, s)).filter((k) => k >= 0 && attacked(g, k, g.board[k].o)));
    cells.forEach((el, s) => {
      const pc = g.board[s];
      el.innerHTML = pc ? pieceSvg(pc.t, pc.o) : '';
      el.setAttribute('aria-label', pc ? `${sqName(s)} ${L(...TYPE_NAME[pc.t])} ${L(ARMY[pc.o].name)}` : sqName(s));
      el.classList.toggle('sel', s === sel);
      el.classList.toggle('last', !!g.last && (g.last.from === s || g.last.to === s));
      el.classList.toggle('dest', legal.some((m) => m.to === s));
      el.classList.toggle('take', legal.some((m) => m.to === s && m.take));
      el.classList.toggle('danger', danger.has(s));
      el.disabled = !!g.over;
    });
    $('.four-round').textContent = `${L('Ronde', 'Round')} ${Math.min(ROUNDS, Math.floor(g.ply / SEATS) + 1)}/${ROUNDS}`;
    $('.four-seats').innerHTML = [0, 1, 2, 3].map((i) => `<li class="${g.turn === i && !g.over ? 'turn' : ''} ${g.alive[i] ? '' : 'out'}" style="--c:${ARMY[i].c}">
      <span class="dot"></span><b>${seatName(i)}</b>${g.teams ? `<small>${L('Tim', 'Team')} ${teamOf(g, i) + 1}</small>` : ''}
      <span class="pts">${g.alive[i] ? `${g.score[i]} ${L('poin', 'pts')}` : 'KO'}</span></li>`).join('');
  }

  function talk() {
    if (g.over) return;
    const you = isHuman(g.turn);
    const mine = danger(g.turn);
    say(coachEl, you
      ? `<b>${seatName(g.turn)}</b> ${L('jalan', 'to move')}${humans.length > 1 ? L(' (oper HP-nya)', ' (pass the phone)') : ''}. ${mine ? L('Rajamu lagi diincer! Selamatin dulu.', 'Your king is under attack! Save it first.') : L('Ingat: raja bisa dimakan, nggak ada skak.', 'Remember: kings can be taken, there is no check.')}`
      : `${seatName(g.turn)} ${L('lagi mikir…', 'is thinking…')}`, mine && you ? 'worried' : 'think');
  }
  const danger = (seat) => { const k = kingSq(g, seat); return k >= 0 && attacked(g, k, seat); };

  function after() {
    const last = g.last;
    sfx(last.take || last.out != null ? 'capture' : 'move');
    if (last.out != null) stamp(boardEl.closest('.board-wrap'), `${L(ARMY[last.out].name)} KO!`, 'bad', { big: true, hold: 900 });
    sel = -1;
    persist();
    draw();
    if (g.over) return finish();
    talk();
    if (!isHuman(g.turn)) botTurn();
  }

  async function botTurn() {
    await sleep(450);
    if (gone || g.over || isHuman(g.turn)) return;
    play(g, botMove(clone(g), level));
    after();
  }

  function finish() {
    const won = g.over.winner;
    const names = won == null ? [] : [0, 1, 2, 3].filter((i) => teamOf(g, i) === won).map(seatName);
    const youWon = names.length && [0, 1, 2, 3].some((i) => teamOf(g, i) === won && seats[i] === 'me');
    const why = { king: L('Raja terakhir yang bertahan.', 'Last king standing.'), points: L('Waktu habis, dihitung dari poin.', 'Out of rounds, decided on points.'), stuck: L('Nggak ada yang bisa jalan lagi.', 'Nobody can move any more.') }[g.over.why];
    if (youWon) { store.party.wins.four = (store.party.wins.four || 0) + 1; confetti(); sfx('win'); }
    store.party.four = null;
    save();
    say(coachEl, `<h3>${names.length ? L(`${names.join(' + ')} menang!`, `${names.join(' + ')} win${names.length > 1 ? '' : 's'}!`) : L('Seri!', 'A tie!')}</h3><p class="muted">${why}</p>
      <div class="row"><button class="btn primary" data-again>${icon('reset')} ${L('Main lagi', 'Play again')}</button><a class="btn" href="#/party">${L('Pesta', 'Party')}</a></div>`, youWon ? 'wow' : 'happy');
    coachEl.querySelector('[data-again]').onclick = () => { store.party.four = { cfg: saved.cfg, g: newGame({ teams: g.teams }) }; save(); fourGame(app); };
    $('[data-a="resign"]').disabled = true;
  }

  boardEl.onclick = (e) => {
    const el = e.target.closest('.fsq');
    if (!el || g.over || !isHuman(g.turn)) return;
    const s = +el.dataset.s;
    const m = sel >= 0 && moves(g).find((x) => x.from === sel && x.to === s);
    if (m) { play(g, m); return after(); }
    sel = g.board[s]?.o === g.turn ? s : -1;
    draw();
  };
  $('[data-a="resign"]').onclick = () => {
    if (g.over || !isHuman(g.turn)) return;
    resign(g);
    after();
  };

  draw();
  if (g.over) finish();
  else { talk(); if (!isHuman(g.turn)) botTurn(); }
  return () => { gone = true; };
}
