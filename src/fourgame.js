// #/party/four: four-player chess on one device (see four.js for the rules). Any seat can be you, a friend or a bot.
// fourOnline is the same board in a server room (#/bug/online), one seat per device.
import cburnett from '@lichess-org/chessground/assets/chessground.cburnett.css?raw';
import { newGame, moves, play, resign, botMove, clone, attacked, kingSq, teamOf, sqName, ROUNDS, SEATS } from './four.js';
import { gameHtml } from './board.js';
import { store, save } from './store.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { stamp, confetti, sfx } from './fx.js';
import { confirmBox } from './ui.js';
import { esc } from './online.js';
import { reactHtml, wireReacts } from './react.js';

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

const WHY = () => ({ king: L('Raja terakhir yang bertahan.', 'Last king standing.'), points: L('Waktu habis, dihitung dari poin.', 'Out of rounds, decided on points.'), stuck: L('Nggak ada yang bisa jalan lagi.', 'Nobody can move any more.') });
const resignOk = () => confirmBox({ title: L('Nyerah nih?', 'Resign?'), text: L('Pasukanmu keluar dari papan, game-nya lanjut tanpa kamu.', 'Your army leaves the board and the game goes on without you.'), ok: L('Ya, nyerah', 'Yes, resign'), cancel: L('Lanjut main', 'Keep playing'), danger: true, icon: 'flag' });

/**
 * The board, the seat list and the coach box, shared by the local and the online game.
 * ctl: nameOf(seat), mover(seat) (may this screen move that seat now), view() (seat at the bottom), onMove(m), onResign(),
 * react(r) online only (sends a quick reaction)
 */
function fourView(app, g, ctl) {
  app.innerHTML = gameHtml({
    cls: 'four',
    panel: `<div class="panel-head"><a href="#/party" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${L('Catur Berempat', 'Four-Player Chess')}</h2><span class="chip four-round"></span></div>
      <ol class="four-seats"></ol>
      <div class="coach"></div>
      <div class="tools"><button data-a="resign">${icon('flag')}<span>${L('Nyerah', 'Resign')}</span></button></div>
      ${ctl.react ? reactHtml() : ''}`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const boardEl = $('.board');
  boardEl.classList.add('four-board');
  boardEl.innerHTML = Array.from({ length: 64 }, (_, s) => `<button class="fsq ${(s % 8 + Math.floor(s / 8)) % 2 ? 'l' : 'd'}" data-s="${s}" style="grid-area:${8 - Math.floor(s / 8)}/${(s % 8) + 1}"></button>`).join('');
  const cells = [...boardEl.children].sort((a, b) => a.dataset.s - b.dataset.s);
  let sel = -1, angle = null;

  function draw() {
    // always the short way round: from seat 3 to seat 0 is a quarter turn, not three
    const target = -90 * ctl.view();
    angle = angle === null ? target : angle + ((((target - angle) % 360) + 540) % 360) - 180;
    boardEl.style.setProperty('--turn', `${angle}deg`);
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
      <span class="dot"></span><b>${ctl.nameOf(i)}</b>${g.teams ? `<small>${L('Tim', 'Team')} ${teamOf(g, i) + 1}</small>` : ''}
      <span class="pts">${g.alive[i] ? `${g.score[i]} ${L('poin', 'pts')}` : 'KO'}</span></li>`).join('');
  }

  boardEl.onclick = (e) => {
    const el = e.target.closest('.fsq');
    if (!el || g.over || !ctl.mover(g.turn)) return;
    const s = +el.dataset.s;
    const m = sel >= 0 && moves(g).find((x) => x.from === sel && x.to === s);
    if (m) { sel = -1; return ctl.onMove(m); }
    sel = g.board[s]?.o === g.turn ? s : -1;
    draw();
  };
  $('[data-a="resign"]').onclick = async () => { if (!g.over && await resignOk()) ctl.onResign(); };
  const showReact = ctl.react ? wireReacts(app, ctl.react) : null;

  return {
    draw,
    // after g changed: sound, a KO stamp, a fresh board
    moved() {
      const last = g.last;
      if (last?.from >= 0) sfx(last.take || last.out != null ? 'capture' : 'move');
      if (last?.out != null) stamp(boardEl.closest('.board-wrap'), `${L(ARMY[last.out].name)} KO!`, 'bad', { big: true, hold: 900 });
      sel = -1;
      draw();
    },
    talk: (html, mood = 'think', kind = '') => say(coachEl, html, mood, kind),
    danger: (seat) => { const k = kingSq(g, seat); return k >= 0 && attacked(g, k, seat); },
    coachEl,
    resignBtn: $('[data-a="resign"]'),
    showReact,
  };
}

const winners = (g) => (g.over.winner == null ? [] : [0, 1, 2, 3].filter((i) => teamOf(g, i) === g.over.winner));

export function fourGame(app) {
  const saved = store.party.four;
  if (!saved) { location.hash = '#/party'; return null; }
  const { seats, level } = saved.cfg; // seats[i]: 'me' | 'friend' | 'bot'
  const g = saved.g;
  const humans = seats.map((x, i) => (x === 'bot' ? -1 : i)).filter((i) => i >= 0);
  const isHuman = (seat) => seats[seat] !== 'bot';
  const seatName = (i) => (seats[i] === 'bot' ? `Bot ${L(ARMY[i].name)}` : seats[i] === 'me' ? L('Kamu', 'You') : `${L('Teman', 'Friend')} ${L(ARMY[i].name)}`);
  let gone = false, view = humans.length ? humans[0] : 0;

  const ui = fourView(app, g, {
    nameOf: seatName,
    mover: isHuman,
    // the board turns so the seat to move (when it's a person) sits at the bottom
    view: () => { if (isHuman(g.turn) && !g.over) view = g.turn; return view; },
    onMove: (m) => { play(g, m); after(); },
    onResign: () => { if (!g.over && isHuman(g.turn)) { resign(g); after(); } },
  });
  const persist = () => { store.party.four = { cfg: saved.cfg, g }; save(); };

  function talk() {
    if (g.over) return;
    const you = isHuman(g.turn);
    const hit = ui.danger(g.turn);
    ui.talk(you
      ? `<b>${seatName(g.turn)}</b> ${L('jalan', 'to move')}${humans.length > 1 ? L(' (oper HP-nya)', ' (pass the phone)') : ''}. ${hit ? L('Rajamu lagi diincer! Selamatin dulu.', 'Your king is under attack! Save it first.') : L('Ingat: raja bisa dimakan, nggak ada skak.', 'Remember: kings can be taken, there is no check.')}`
      : `${seatName(g.turn)} ${L('lagi mikir…', 'is thinking…')}`, hit && you ? 'worried' : 'think');
  }

  function after() {
    persist();
    ui.moved();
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
    const won = winners(g);
    const youWon = won.some((i) => seats[i] === 'me');
    if (youWon) { store.party.wins.four = (store.party.wins.four || 0) + 1; confetti(); sfx('win'); }
    store.party.four = null;
    save();
    ui.talk(`<h3>${won.length ? L(`${won.map(seatName).join(' + ')} menang!`, `${won.map(seatName).join(' + ')} win${won.length > 1 ? '' : 's'}!`) : L('Seri!', 'A tie!')}</h3><p class="muted">${WHY()[g.over.why]}</p>
      <div class="row"><button class="btn primary" data-again>${icon('reset')} ${L('Main lagi', 'Play again')}</button><a class="btn" href="#/party">${L('Pesta', 'Party')}</a></div>`, youWon ? 'wow' : 'happy');
    ui.coachEl.querySelector('[data-again]').onclick = () => { store.party.four = { cfg: saved.cfg, g: newGame({ teams: g.teams }) }; save(); fourGame(app); };
    ui.resignBtn.disabled = true;
  }

  ui.draw();
  if (g.over) finish();
  else { talk(); if (!isHuman(g.turn)) botTurn(); }
  return () => { gone = true; };
}

const sqOf = (x) => (x.charCodeAt(1) - 49) * 8 + x.charCodeAt(0) - 97;
// a log entry from the server: a move 'a2a3' or a resignation 'r' + seat
const applyLog = (g, x) => (x[0] === 'r' ? resign(g, +x[1]) : play(g, { from: sqOf(x.slice(0, 2)), to: sqOf(x.slice(2)) }));

/** The running online game. s is the server's room state; our own move shows at once and the server echoes it. */
export function fourOnline(app, s, conn) {
  const g = newGame({ teams: s.teams });
  for (const x of s.log) applyLog(g, x);
  const me = s.seat;
  let seats = s.seats, n = s.log.length, pending = null, done = false, stale = false;
  const nameOf = (i) => (i === me ? L('Kamu', 'You') : seats[i].bot ? `Bot ${L(ARMY[i].name)}` : `${esc(seats[i].name)}${seats[i].online === false ? ' <small class="off">offline</small>' : ''}`);

  const ui = fourView(app, g, {
    nameOf,
    mover: (seat) => seat === me && !pending && !stale,
    view: () => me,
    onMove: (m) => {
      pending = sqName(m.from) + sqName(m.to);
      play(g, m);
      n++;
      conn.send({ t: 'bug-move', uci: pending });
      step();
    },
    onResign: () => { if (g.alive[me] && !g.over) conn.send({ t: 'bug-resign' }); },
    react: (r) => conn.send({ t: 'bug-react', r }),
  });

  function talk() {
    if (!g.alive[me]) return ui.talk(L('Kamu udah KO. Nonton sisanya ya, siapa tau timmu menang.', "You're out. Watch the rest, your side might still win."), 'sad');
    if (g.turn === me) {
      const hit = ui.danger(me);
      return ui.talk(`<b>${L('Giliranmu', 'Your turn')}</b> (${L(ARMY[me].name)}). ${hit ? L('Rajamu lagi diincer! Selamatin dulu.', 'Your king is under attack! Save it first.') : L('Ingat: raja bisa dimakan, nggak ada skak.', 'Remember: kings can be taken, there is no check.')}`, hit ? 'worried' : 'happy');
    }
    ui.talk(`${nameOf(g.turn)} ${L('lagi mikir…', 'is thinking…')}`, 'think');
  }

  function step() {
    ui.moved();
    if (g.over) return finish();
    talk();
    ui.resignBtn.disabled = !g.alive[me];
  }

  function finish() {
    if (done) return;
    done = true;
    const won = winners(g);
    const youWon = won.includes(me);
    if (youWon) { store.party.wins.four = (store.party.wins.four || 0) + 1; save(); stamp(app.querySelector('.board-wrap'), L('MENANG!', 'YOU WIN!'), 'mate', { big: true, hold: 1500 }); confetti(); sfx('win'); }
    ui.talk(`<h3>${won.length ? L(`${won.map(nameOf).join(' + ')} menang!`, `${won.map(nameOf).join(' + ')} win${won.length > 1 || won[0] === me ? '' : 's'}!`) : L('Seri!', 'A tie!')}</h3><p class="muted">${WHY()[g.over?.why] || L('Semua pemain keluar.', 'Everybody left.')}</p>
      <div class="row"><button class="btn primary" data-again>${L('Room baru', 'New room')}</button><a class="btn" href="#/party">${L('Ganti mode', 'Other modes')}</a></div>`, youWon ? 'wow' : 'happy', youWon ? 'win' : '');
    ui.coachEl.querySelector('[data-again]').onclick = () => {
      store.party.bug = { kind: 'four', teams: s.teams, level: s.level };
      save();
      location.hash = '#/bug/online';
    };
    ui.resignBtn.disabled = true;
  }

  ui.draw();
  if (s.over || g.over) finish();
  else { step(); sfx('whoosh'); }

  return {
    on(m) {
      if (m.t === 'bug-seats') { seats = m.seats; return ui.draw(); }
      if (m.t === 'bug-end') return finish();
      if (m.t === 'bug-react') return ui.showReact(nameOf(m.seat), m.r);
      if (m.t !== 'bug-move' || stale) return;
      // our own move comes back as the echo; anything else is applied here in the server's order.
      // Out of step: ask for the whole room and drop moves until it replaces this view (else our move could land twice).
      const resync = () => { stale = true; conn.send({ t: 'bug-sync' }); };
      if (pending) {
        const echo = m.uci === pending && m.n === n;
        pending = null;
        if (!echo) resync();
        return;
      }
      if (m.n !== n + 1) return resync();
      applyLog(g, m.uci);
      n++;
      step();
    },
    offline(isDown) { if (!done) ui.talk(isDown ? L('Koneksi putus, nyambung lagi…', 'Connection lost, reconnecting…') : L('Nyambung lagi.', 'Reconnected.'), isDown ? 'worried' : 'happy'); },
    destroy() { done = true; },
  };
}
