// Bughouse screens: your board big, your partner's board beside it. #/bug is you + a bot partner against two
// bots; #/bug/online is a room for up to four people where the server referees and plays the empty seats.
// The same room also runs online Hand & Brain (room.kind 'hb'), on one board, and four-player chess ('four', fourgame.js).
import { Board, gameHtml } from './board.js';
import { VarBoard } from './varboard.js';
import { Bughouse, teamOf, seatOf, seatAt, BUG_RULES } from './bughouse.js';
import { vhud, wirePockets, movesHtml, varBotMove, LEVEL, foe, ROLE, PIECE } from './party.js';
import { connect, esc } from './online.js';
import { BOTS } from './play.js';
import { say } from './mascot.js';
import { store, save } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { avatar, youAvatar } from './avatars.js';
import { stamp, confetti, sfx } from './fx.js';
import { confirmBox } from './ui.js';
import { makeClock, tcOf, tcLabel } from './clock.js';
import { pname } from './coach.js';
import { fourOnline, ARMY } from './fourgame.js';
import { reactHtml, wireReacts } from './react.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const other = (c) => (c === 'white' ? 'black' : 'white');
const ROLE_CHAR = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q' };
const MATE = () => BOTS.find((b) => b.id === 'sari');
const OPP2 = () => BOTS.find((b) => b.id === 'mira');
// a bot keeps one face per seat, so all four screens show the same names
const botFaces = (level) => [foe(LEVEL[level] ? level : 'easy'), MATE(), OPP2(), BOTS.find((b) => b.id === 'rudi')];

const BUG_REASON = () => ({
  mate: L('Skakmat', 'Checkmate'), time: L('Waktu habis', 'Time out'), resign: L('Menyerah', 'Resignation'),
  stuck: L('Dua papan sama-sama nggak bisa jalan', 'Neither board can move'), left: L('Ada pemain yang keluar', 'A player left'),
});

/** Two boards + panel. Returns the elements the screens fill in. */
function bugLayout(app, panel, timed) {
  const bar = (k) => `<div class="pbar ${k}"><span class="av-slot"></span><span class="name"></span><span class="right"><span class="vhud"></span></span>${timed ? '<span class="clock"></span>' : ''}</div>`;
  app.innerHTML = `<div class="game bug pb">
    <div class="stage"><div class="board-col main">${bar('m-top')}<div class="board-row"><div class="board-wrap"><div class="board"></div></div></div>${bar('m-bot')}</div></div>
    <div class="bug-side">
      <div class="board-col side">${bar('p-top')}<div class="board-row"><div class="board-wrap"><div class="board"></div></div></div>${bar('p-bot')}</div>
      <aside class="panel">${panel}</aside>
    </div></div>`;
  const $ = (s) => app.querySelector(s);
  return { $, main: $('.main .board'), side: $('.side .board'), bars: { 'm-top': $('.m-top'), 'm-bot': $('.m-bot'), 'p-top': $('.p-top'), 'p-bot': $('.p-bot') } };
}

const panelHtml = (chip, online = false) => `<div class="panel-head"><a href="#/party" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>Bughouse</h2><span class="chip">${chip}</span></div>
  <div class="coach"></div>
  <div class="tools"><button data-a="rules">${icon('book')}<span>${L('Aturan', 'Rules')}</span></button><button data-a="resign">${icon('flag')}<span>${L('Nyerah', 'Resign')}</span></button></div>
  ${online ? reactHtml() : ''}
  <ol class="moves"></ol>`;

/**
 * Wiring shared by the bot and the online screen. seat: [board, colour] you play; who(board, colour) -> { name, av }.
 * Returns boards (VarBoards), render(), label() to redraw names, and clocks (one per board, or nulls).
 */
function bugBoards(ui, match, seat, who, tc, onFlag) {
  const [mb, mc] = seat;
  const pb = 1 - mb, pc = other(mc);
  const vb = [];
  vb[mb] = new VarBoard(ui.main, match.boards[mb], { orientation: mc });
  vb[pb] = new VarBoard(ui.side, match.boards[pb], { orientation: pc });
  // which bar shows which seat: bottom of each board is the side it is turned to
  const place = { 'm-bot': [mb, mc], 'm-top': [mb, pc], 'p-bot': [pb, pc], 'p-top': [pb, mc] };
  const label = () => {
    for (const [k, [b, c]] of Object.entries(place)) {
      const w = who(b, c);
      ui.bars[k].querySelector('.av-slot').innerHTML = w.av;
      ui.bars[k].querySelector('.name').innerHTML = w.name;
      ui.bars[k].classList.add(`team-${teamOf(b, c)}`);
    }
  };
  label();
  const clockEls = (b) => ['white', 'black'].map((c) => ui.bars[Object.keys(place).find((k) => place[k][0] === b && place[k][1] === c)].querySelector('.clock'));
  const clocks = [0, 1].map((b) => (tc?.base ? makeClock(tc, clockEls(b), (i) => onFlag(b, i ? 'black' : 'white')) : null));
  const render = () => {
    for (const [k, [b, c]] of Object.entries(place)) {
      const g = match.boards[b];
      ui.bars[k].querySelector('.vhud').innerHTML = vhud(g, c, b === mb ? vb[mb].dropRole : null);
      ui.bars[k].classList.toggle('turn', !match.result && g.turn === c);
    }
  };
  return { vb, render, label, clocks };
}

/** End of a match seen from `seat`: stamp, sound, counter and the coach card. */
function showEnd(r, seat, vb, talk, again) {
  const [b, c] = seat;
  const outcome = r.winner === undefined ? 'draw' : r.winner === teamOf(b, c) ? 'win' : 'loss';
  const where = r.board === undefined ? '' : r.board === b ? L(' di papanmu', ' on your board') : L(' di papan partner', " on your partner's board");
  const title = { win: L('Timmu menang!', 'Your team wins!'), loss: L('Timmu kalah', 'Your team lost'), draw: L('Remis', 'Draw') }[outcome];
  if (outcome === 'win') { stamp(vb.wrap, L('MENANG!', 'YOU WIN!'), 'mate', { big: true, hold: 1500 }); confetti(); sfx('win'); store.party.wins.bughouse = (store.party.wins.bughouse || 0) + 1; save(); }
  else if (outcome === 'loss') { stamp(vb.wrap, L('KALAH', 'LOST'), 'bad', { big: true, hold: 1200 }); sfx('lose'); }
  else stamp(vb.wrap, L('REMIS', 'DRAW'), 'info', { big: true, hold: 1200 });
  talk(`<h3>${title}</h3><p class="muted">${BUG_REASON()[r.reason] || r.reason}${where}</p><p class="tip">${icon('bulb')}<span>${L('Bughouse ngelatih ngelihat dua hal sekaligus: papanmu sendiri, dan apa yang partnermu butuhin. Bidak yang kamu makan bisa jadi senjata buat dia.', 'Bughouse trains watching two things at once: your board, and what your partner needs. Every piece you take can be their weapon.')}</span></p>
    <div class="row">${again}<a class="btn" href="#/party">${L('Ganti mode', 'Other modes')}</a></div>`, outcome === 'win' ? 'wow' : outcome === 'loss' ? 'sad' : 'think', outcome);
}

const rulesTalk = (talk) => talk(`<b>Bughouse</b><ul class="vrules">${BUG_RULES().map((x) => `<li>${x}</li>`).join('')}</ul>`, 'think');
const resignOk = () => confirmBox({ title: L('Nyerah nih?', 'Resign?'), text: L('Timmu bakal kalah, termasuk partnermu.', 'Your team loses, your partner too.'), ok: L('Ya, nyerah', 'Yes, resign'), cancel: L('Lanjut main', 'Keep playing'), danger: true, icon: 'flag' });

/** The piece the last move on board b sent into the pocket of the player at `seat`, or null. */
function sentTo(match, b, seat) {
  const last = match.boards[b].last;
  const taken = last.before.board.get(last.move.to);
  return b !== seat[0] && taken && taken.color === seat[1] ? taken : null;
}

/** #/bug: you + a bot partner against two bots. #/bug/online[/code]: a room with friends. */
export function bugScreen(app, mode, code) {
  if (mode === 'online') return bugOnline(app, code);
  const cfg = store.party.bug;
  if (!cfg) { location.hash = '#/party'; return null; }
  const level = LEVEL[cfg.level] ? cfg.level : 'easy';
  const tc = tcOf(cfg.tc);
  const me = cfg.color === 'black' ? 'black' : 'white';
  const seat = [0, me];
  const match = new Bughouse();
  const opp = foe(level), mate = MATE(), opp2 = OPP2();
  const who = (b, c) => (b === 0 && c === me ? { name: L('Kamu', 'You'), av: youAvatar() }
    : b === 1 && c === other(me) ? { name: `${mate.name} (partner)`, av: avatar(mate.av) }
      : b === 0 ? { name: opp.name, av: avatar(opp.av) } : { name: opp2.name, av: avatar(opp2.av) });
  const ui = bugLayout(app, panelHtml(`2v2 · ${L(LEVEL[level].name)}`), !!tc?.base);
  const { $ } = ui;
  const coachEl = $('.coach');
  const talk = (html, mood = 'happy', kind = '') => say(coachEl, html, mood, kind);
  let gone = false, waitNote = false;
  const { vb, render: bars, clocks } = bugBoards(ui, match, seat, who, tc, (b, c) => { match.lose(b, c, 'time'); finish(); });
  const render = () => {
    bars();
    $('.moves').innerHTML = movesHtml(match.boards[0].sans);
    $('.moves').scrollTop = $('.moves').scrollHeight;
    $('[data-a=resign]').disabled = !!match.result;
  };
  vb[0].onSync = render;
  wirePockets(app.querySelector('.main'), vb[0]);

  // bots move on their own, on both boards at once; a stuck bot waits until its partner sends a piece
  const busy = [false, false];
  const isBot = (b, c) => !(b === 0 && c === me);
  function tick() {
    if (match.result || gone) return;
    for (const b of [0, 1]) {
      const c = match.boards[b].turn;
      if (isBot(b, c) && !busy[b] && !match.stuck(b)) botTurn(b, c);
    }
    const waiting = match.boards[0].turn === me && match.stuck(0);
    if (waiting && !waitNote) {
      talk(match.boards[0].pos.isCheck()
        ? L('Kamu kena skak dan belum bisa jalan. Tunggu: begitu partnermu makan bidak, kamu bisa naruhnya buat nutup skak.', "You're in check with no move yet. Hang on: once your partner takes a piece, you can drop it to block.")
        : L('Belum ada langkah legal. Tunggu kiriman dari partnermu.', 'No legal move yet. Wait for your partner to send something.'), 'worried');
    }
    waitNote = waiting;
  }
  async function botTurn(b, c) {
    busy[b] = true;
    const g = match.boards[b];
    const [uci] = await Promise.all([varBotMove('crazyhouse', g.fen(), level), sleep(b === 0 ? 500 + Math.random() * 700 : 900 + Math.random() * 1600)]);
    busy[b] = false;
    if (gone || match.result || g.turn !== c) return;
    if (!g.legal(uci)) return tick();
    vb[b].move(uci);
    afterMove(b, c);
  }

  function afterMove(b, c) {
    clocks[b]?.press(c === 'white' ? 0 : 1);
    vb[1 - b].sync();
    render();
    if (match.result) return finish();
    const taken = sentTo(match, b, seat);
    if (taken) {
      talk(L(`${mate.name} makan ${pname(ROLE_CHAR[taken.role] || 'p')} dan ngirim ke kantongmu. Taruh di mana yang paling sakit buat lawan!`, `${mate.name} took a ${pname(ROLE_CHAR[taken.role] || 'p')} and sent it to your pocket. Drop it where it hurts!`), 'wow');
      sfx('pop');
    } else if (b === 0 && c !== me && match.boards[0].pos.isCheck()) stamp(vb[0].wrap, L('SKAK!', 'CHECK!'), 'bad', { hold: 450 });
    tick();
  }
  vb[0].onMove = () => afterMove(0, me);

  function finish() {
    clocks.forEach((k) => k?.stop());
    vb[0].setUser(null);
    showEnd(match.result, seat, vb[0], talk, `<button class="btn primary" data-again>${L('Main lagi', 'Play again')}</button>`);
    coachEl.querySelector('[data-again]').onclick = () => window.dispatchEvent(new HashChangeEvent('hashchange'));
    render();
  }

  $('.tools').onclick = async (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'rules') return rulesTalk(talk);
    if (a === 'resign' && !match.result && (await resignOk()) && !match.result && !gone) { match.lose(0, me, 'resign'); finish(); }
  };

  vb[0].setUser(me);
  render();
  talk(`${BUG_RULES()[1]} ${L(`Kamu pegang <b>${me === 'white' ? 'putih' : 'hitam'}</b> di papan besar, partnermu ${mate.name} di papan kecil.`, `You play <b>${me}</b> on the big board, your partner ${mate.name} on the small one.`)}`);
  clocks.forEach((k) => k?.start(0));
  tick();
  return () => { gone = true; clocks.forEach((k) => k?.stop()); vb.forEach((b) => b.destroy()); };
}

const ERRORS = () => ({
  invite_gone: L('Room-nya udah nggak ada. Minta link baru ke temanmu.', 'That room is gone. Ask your friend for a new link.'),
  bug_started: L('Game di room ini udah mulai.', 'The game in this room has already started.'),
  bug_full: L('Room-nya udah penuh, empat kursi terisi.', 'The room is full, all four seats are taken.'),
  busy: L('Server lagi penuh. Coba mulai lagi sebentar lagi.', 'The server is full right now. Try starting again in a bit.'),
  in_game: L('Kamu masih di game lain.', "You're still in another game."),
  slow_down: L('Pelan-pelan, coba lagi sebentar.', 'Slow down, try again in a bit.'),
});

/** The online room: a lobby with four seats, then the game. The server sends the moves of both boards in one order. */
function bugOnline(app, code) {
  const cfg = store.party.bug || {};
  let room = null, view = null, error = '', down = false;
  const conn = connect(onMsg, (s) => {
    down = s === 'down';
    if (view) view.offline(down);
    else drawLobby();
  });

  function onMsg(m) {
    // every (re)connect asks again: the server answers with the room as it is now
    if (m.t === 'hello') return conn.send(room || code ? { t: 'bug-join', code: room?.code || code } : { t: 'bug-new', kind: cfg.kind, tc: cfg.tc || '', color: cfg.color, level: cfg.level, teams: cfg.teams });
    if (m.t === 'bug') {
      room = m;
      error = '';
      if (location.hash !== `#/bug/online/${m.code}`) history.replaceState(null, '', `#/bug/online/${m.code}`);
      view?.destroy();
      view = !m.started ? null : ({ hb: hbGame, four: fourOnline }[m.kind] || bugGame)(app, m, conn);
      if (!view) drawLobby();
      return;
    }
    if (view && ['bug-move', 'bug-pick', 'bug-end', 'bug-seats', 'bug-react'].includes(m.t)) return view.on(m);
    if (m.t === 'error') {
      error = ERRORS()[m.code] || m.code;
      if (m.code !== 'busy' || !room) { view?.destroy(); view = null; room = null; } // a full server only refuses the start: the lobby stays
      drawLobby();
    }
  }

  function drawLobby() {
    const s = room;
    const kind = s?.kind ?? cfg.kind;
    const hb = kind === 'hb', four = kind === 'four';
    const name = hb ? 'Hand & Brain' : four ? L('Catur Berempat', 'Four-Player Chess') : 'Bughouse';
    const link = s && `${location.origin}${location.pathname}#/bug/online/${s.code}`;
    const seatBtn = (i) => {
      const x = s.seats[i], [b, c] = seatOf(i), mine = i === s.seat;
      const where = four ? `${L(ARMY[i].name)}${s.teams ? ` · ${L('Tim', 'Team')} ${(i % 2) + 1}` : ''}` : hb ? (i >= 2 ? 'Hand' : 'Brain') : `${L('Papan', 'Board')} ${b + 1} · ${c === 'white' ? L('Putih', 'White') : L('Hitam', 'Black')}`;
      const av = mine ? youAvatar() : `<span class="av-dot">${x ? esc(x.name.slice(0, 1).toUpperCase()) : '?'}</span>`;
      return `<button class="seat ${mine ? 'me' : ''} ${x ? '' : 'free'}" data-seat="${i}" ${x ? 'disabled' : ''}${four ? ` style="--army:${ARMY[i].c}"` : ''}>${av}
        <span><b>${mine ? L('Kamu', 'You') : x ? esc(x.name) : L('Kosong, tap buat duduk', 'Empty, tap to sit')}${x && !x.online ? ' <small class="off">offline</small>' : ''}</b><small>${where}</small></span></button>`;
    };
    const level = LEVEL[s?.level] ? L(LEVEL[s.level].name) : '';
    const lobbyEnd = () => `<div class="link-row"><input readonly value="${link}"><button class="btn primary" data-a="copy">${L('Salin', 'Copy')}</button>${navigator.share ? `<button class="btn" data-a="share">${L('Kirim', 'Share')}</button>` : ''}</div>
        ${s.host ? `<button class="btn primary big" data-a="start">${icon('play')} ${L('Mulai sekarang', 'Start now')}</button><p class="muted small">${L(`Kursi yang kosong diisi bot (${level}).`, `Empty seats get a bot (${level}).`)}</p>`
          : `<p class="waiting"><span class="dots">${L('Nunggu host mulai', 'Waiting for the host to start')}</span></p>`}`;
    const body = !s ? (error ? '' : `<p class="muted"><span class="dots">${L('Nyiapin room', 'Setting up the room')}</span></p>`)
      : four ? `<div class="bug-teams four-lobby">${s.teams
          ? `<div class="team"><h3>${L('Tim 1', 'Team 1')}</h3>${seatBtn(0)}${seatBtn(2)}</div><div class="team"><h3>${L('Tim 2', 'Team 2')}</h3>${seatBtn(1)}${seatBtn(3)}</div>`
          : `<div class="team"><h3>${L('Semua lawan semua', 'Free-for-all')}</h3>${seatBtn(0)}${seatBtn(1)}${seatBtn(2)}${seatBtn(3)}</div>`}</div>
        <p>${L('Kirim link ini ke 1 sampai 3 teman. Tiap orang pegang satu pasukan, giliran muter searah jarum jam.', 'Send this link to one to three friends. Everyone plays one army, turns go clockwise.')}</p>
        ${lobbyEnd()}`
      : `<div class="bug-teams">
          <div class="team team-0"><h3>${hb ? L('Tim Putih', 'White team') : L('Tim Biru', 'Blue team')}</h3>${seatBtn(0)}${seatBtn(3)}</div>
          <div class="team team-1"><h3>${hb ? L('Tim Hitam', 'Black team') : L('Tim Merah', 'Red team')}</h3>${seatBtn(1)}${seatBtn(2)}</div>
        </div>
        <p>${hb ? L('Kirim link ini ke 1 sampai 3 teman. Brain milih jenis bidak, Hand yang jalanin.', 'Send this link to one to three friends. The Brain names a piece type, the Hand moves it.')
          : L('Kirim link ini ke 1 sampai 3 teman. Satu tim main di dua papan dengan warna yang beda.', 'Send this link to one to three friends. A team plays both boards, in opposite colours.')}</p>
        ${lobbyEnd()}`;
    app.innerHTML = `<section class="page bug-lobby">
      <div class="page-head"><a href="#/party" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><div class="grow"><p class="kicker">${esc(name)} · ${tcLabel(tcOf(s?.tc ?? cfg.tc ?? ''))}</p><h1>${esc(L(`Room ${name}`, `${name} room`))}</h1></div></div>
      <div class="invite-box">${body}
      ${error || down ? `<p class="bad-note">${error || L('Koneksi ke server putus, nyambung lagi…', 'Lost the server, reconnecting…')}</p>` : ''}</div>
    </section>`;
    app.querySelector('.invite-box').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.seat) { conn.send({ t: 'bug-seat', seat: Number(b.dataset.seat) }); sfx('pop'); return; }
      const a = b.dataset.a;
      if (a === 'start') conn.send({ t: 'bug-start' });
      if (a === 'copy') { const i = app.querySelector('.link-row input'); i.select(); if (navigator.clipboard) navigator.clipboard.writeText(i.value); else document.execCommand('copy'); b.textContent = L('Tersalin', 'Copied'); }
      if (a === 'share') navigator.share({ title: 'Chesster', text: four ? L('Main Catur Berempat bareng yuk!', "Let's play four-player chess!") : L(`Main ${name} bareng yuk, 2 lawan 2!`, `Let's play ${name}, 2 vs 2!`), url: link }).catch(() => {});
    };
  }

  drawLobby();
  return () => {
    if (room && !room.started) conn.send({ t: 'bug-leave' }); // left on purpose: free the seat now, not after the grace time
    view?.destroy();
    conn.close();
  };
}

/** The running online game. s is the server's room state; our own moves show at once and the server echoes them. */
function bugGame(app, s, conn) {
  const seat = seatOf(s.seat);
  const [mb, mc] = seat;
  const match = new Bughouse();
  for (const [b, uci] of s.log) match.play(b, uci);
  const tc = tcOf(s.tc);
  const botAt = botFaces(s.level);
  let seats = s.seats, over = s.over, pending = null;
  const nameAt = (i) => (seats[i].bot ? botAt[i].name : esc(seats[i].name));
  const who = (b, c) => {
    const i = seatAt(b, c), x = seats[i];
    if (i === s.seat) return { name: L('Kamu', 'You'), av: youAvatar() };
    const tag = `${x.bot ? ' (bot)' : ''}${i === 3 - s.seat ? ' (partner)' : ''}${x.online === false ? ' <small class="off">offline</small>' : ''}`;
    return { name: `${nameAt(i)}${tag}`, av: x.bot ? avatar(botAt[i].av) : `<span class="av-dot">${esc(x.name.slice(0, 1).toUpperCase())}</span>` };
  };
  const ui = bugLayout(app, panelHtml(`2v2 · ${tc?.base ? tc.id : L('Santai', 'Casual')}`, true), !!tc?.base);
  const { $ } = ui;
  const coachEl = $('.coach');
  const talk = (html, mood = 'happy', kind = '') => say(coachEl, html, mood, kind);
  const showReact = wireReacts(app, (r) => conn.send({ t: 'bug-react', r }));
  const { vb, render: bars, label, clocks } = bugBoards(ui, match, seat, who, tc, () => {}); // the server calls the flag
  const render = () => {
    bars();
    $('.moves').innerHTML = movesHtml(match.boards[mb].sans);
    $('.moves').scrollTop = $('.moves').scrollHeight;
    $('[data-a=resign]').disabled = !!over;
  };
  const syncClocks = (times) => {
    if (!times) return;
    clocks.forEach((k, b) => {
      k.stop();
      k.set(0, times[seatAt(b, 'white')]);
      k.set(1, times[seatAt(b, 'black')]);
      if (!over) k.start(match.boards[b].turn === 'white' ? 0 : 1);
    });
  };
  vb[mb].onSync = render;
  wirePockets(app.querySelector('.main'), vb[mb]);

  const partnerName = () => nameAt(3 - s.seat);
  function afterMove(b) {
    vb[1 - b].sync();
    render();
    const taken = sentTo(match, b, seat);
    if (taken) {
      talk(L(`${partnerName()} makan ${pname(ROLE_CHAR[taken.role] || 'p')} dan ngirim ke kantongmu.`, `${partnerName()} took a ${pname(ROLE_CHAR[taken.role] || 'p')} and sent it to your pocket.`), 'wow');
      sfx('pop');
      return;
    }
    if (b === mb && match.boards[mb].turn === mc && match.boards[mb].pos.isCheck()) stamp(vb[mb].wrap, L('SKAK!', 'CHECK!'), 'bad', { hold: 450 });
    if (!over && match.boards[mb].turn === mc && match.stuck(mb)) talk(L('Belum ada langkah legal. Tunggu kiriman dari partnermu, jammu tetap jalan.', 'No legal move yet. Wait for your partner to send something; your clock keeps running.'), 'worried');
  }

  vb[mb].onMove = () => {
    pending = match.boards[mb].ucis.at(-1);
    conn.send({ t: 'bug-move', uci: pending });
    clocks[mb]?.start(mc === 'white' ? 1 : 0);
    afterMove(mb);
  };

  function finish(r) {
    over = r;
    match.end(r);
    vb[mb].setUser(null);
    clocks.forEach((k) => k?.stop());
    showEnd(r, seat, vb[mb], talk, `<a class="btn primary" href="#/bug/online">${L('Room baru', 'New room')}</a>`);
    render();
  }

  $('.tools').onclick = async (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'rules') return rulesTalk(talk);
    if (a === 'resign' && !over && (await resignOk()) && !over) conn.send({ t: 'bug-resign' });
  };

  syncClocks(s.clock);
  render();
  if (over) finish(over);
  else {
    vb[mb].setUser(mc);
    talk(`${BUG_RULES()[1]} ${L(`Kamu <b>${mc === 'white' ? 'putih' : 'hitam'}</b> di papan besar, partnermu ${partnerName()} di papan kecil.`, `You play <b>${mc}</b> on the big board, your partner ${partnerName()} on the small one.`)}`);
    sfx('whoosh');
  }

  return {
    on(m) {
      if (m.t === 'bug-seats') {
        const lost = m.seats.findIndex((x, i) => x && !x.bot && !x.online && seats[i]?.online);
        seats = m.seats;
        label();
        if (lost >= 0 && !over) talk(L(`<b>${esc(seats[lost].name)}</b> putus koneksi. Kalau 1 menit nggak balik, timnya kalah.`, `<b>${esc(seats[lost].name)}</b> dropped out. If they're not back within a minute, their team loses.`), 'worried');
        return;
      }
      if (m.t === 'bug-end') { syncClocks(m.clock); return finish(m.result); }
      if (m.t === 'bug-react') return showReact(nameAt(m.seat), m.r);
      // bug-move: our own move comes back as the echo; anything else is played here in the server's order
      if (m.board === mb && m.uci === pending) pending = null;
      else if (!vb[m.board].move(m.uci)) return conn.send({ t: 'bug-sync' });
      if (match.boards[0].ucis.length + match.boards[1].ucis.length !== m.n + (pending ? 1 : 0)) return conn.send({ t: 'bug-sync' });
      syncClocks(m.clock);
      afterMove(m.board);
    },
    offline(isDown) { if (!over) talk(isDown ? L('Koneksi putus, nyambung lagi… Jam tetap jalan.', 'Connection lost, reconnecting… Your clock keeps running.') : L('Nyambung lagi.', 'Reconnected.'), isDown ? 'worried' : 'happy'); },
    destroy() { clocks.forEach((k) => k?.stop()); vb.forEach((b) => b.destroy()); },
  };
}

const HB_REASON = () => ({
  mate: L('Skakmat', 'Checkmate'), time: L('Waktu habis', 'Time out'), resign: L('Menyerah', 'Resignation'), left: L('Ada pemain yang keluar', 'A player left'),
  stalemate: L('Pat', 'Stalemate'), repetition: L('Posisi berulang 3 kali', 'Threefold repetition'), material: L('Bidak nggak cukup buat skakmat', 'Not enough material'), fifty: L('Aturan 50 langkah', 'Fifty-move rule'),
});

/**
 * The running online Hand & Brain game. Seats: 0 White Brain, 1 Black Brain, 2 Black Hand, 3 White Hand.
 * s.log mixes picks (a piece letter) and moves (a uci) in the server's order; n counts what we have applied.
 */
function hbGame(app, s, conn) {
  const team = s.seat === 0 || s.seat === 3 ? 0 : 1;
  const mine = team ? 'black' : 'white';
  const hbSeat = (t, hand) => (t ? (hand ? 2 : 1) : (hand ? 3 : 0));
  const partner = 3 - s.seat;
  const tc = tcOf(s.tc);
  const botAt = botFaces(s.level);
  let seats = s.seats, over = s.over, role = null, pending = null, n = s.log.length;
  const nameAt = (i) => (i === s.seat ? L('Kamu', 'You') : seats[i].bot ? `${botAt[i].name} (bot)` : `${esc(seats[i].name)}${seats[i].online === false ? ' <small class="off">offline</small>' : ''}`);
  const bar = (k) => `<div class="pbar ${k}"><span class="av-dot"></span><span class="name"></span><span class="right"></span>${tc?.base ? '<span class="clock"></span>' : ''}</div>`;
  app.innerHTML = gameHtml({
    top: bar('opp'),
    bottom: bar('me'),
    panel: `<div class="panel-head"><a href="#/party" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>Hand &amp; Brain</h2><span class="chip">2v2 · ${tc?.base ? tc.id : L('Santai', 'Casual')}</span></div>
      <div class="coach"></div>
      <div class="tools"><button data-a="resign">${icon('flag')}<span>${L('Nyerah', 'Resign')}</span></button></div>
      ${reactHtml()}
      <ol class="moves"></ol>`,
  });
  const $ = (q) => app.querySelector(q);
  const coachEl = $('.coach');
  const talk = (html, mood = 'happy', kind = '') => say(coachEl, html, mood, kind);
  const showReact = wireReacts(app, (r) => conn.send({ t: 'bug-react', r }));
  const board = new Board($('.board'), { orientation: mine });
  for (const x of s.log) {
    if (x.length === 1) role = x;
    else { board.move(x, { quiet: true }); role = null; }
  }
  const bars = { [mine]: $('.me'), [other(mine)]: $('.opp') };
  const clock = tc?.base ? makeClock(tc, [bars.white.querySelector('.clock'), bars.black.querySelector('.clock')], () => {}) : null; // the server calls the flag
  const turn = () => (board.chess.turn() === 'w' ? 'white' : 'black');
  const syncClock = (times) => {
    if (!clock || !times) return;
    clock.stop();
    clock.set(0, times[0]);
    clock.set(1, times[1]);
    if (!over) clock.start(turn() === 'white' ? 0 : 1);
  };

  function render() {
    for (const c of ['white', 'black']) {
      const t = c === 'white' ? 0 : 1, el = bars[c];
      el.querySelector('.av-dot').className = `av-dot side-${c}`;
      el.querySelector('.name').innerHTML = `Brain: ${nameAt(hbSeat(t, false))} · Hand: ${nameAt(hbSeat(t, true))}`;
      el.querySelector('.right').innerHTML = !over && turn() === c ? `<span class="chip">${role ? `Hand · ${L(ROLE[role])}` : 'Brain'}</span>` : '';
      el.classList.toggle('turn', !over && turn() === c);
    }
    $('.moves').innerHTML = movesHtml(board.chess.history());
    $('.moves').scrollTop = $('.moves').scrollHeight;
    $('[data-a=resign]').disabled = !!over;
  }
  board.onSync = render;

  // what this seat sees between turns: piece buttons for our Brain, a limited board for our Hand, otherwise a waiting line
  let intro = '';
  function step() {
    board.only = null;
    board.setUser(null);
    if (over) return;
    const c = turn(), t = c === 'white' ? 0 : 1;
    const actor = hbSeat(t, !!role);
    const head = intro;
    intro = '';
    if (actor === s.seat && !role) {
      const roles = ['p', 'n', 'b', 'r', 'q', 'k'].filter((r) => board.chess.moves({ verbose: true }).some((m) => m.piece === r));
      talk(`${head}<b>${L('Giliranmu', 'Your turn')}</b>, ${L('pilih bidak yang harus jalan:', 'pick the piece type to move:')}
        <div class="roles cg-wrap">${roles.map((r) => `<button data-role="${r}"><piece class="${PIECE[r]} ${c}"></piece><span>${L(ROLE[r])}</span></button>`).join('')}</div>`, 'think');
      coachEl.querySelectorAll('[data-role]').forEach((b) => (b.onclick = () => {
        if (pending || over) return;
        sfx('pop');
        role = b.dataset.role;
        pending = role;
        n++;
        conn.send({ t: 'bug-pick', role });
        step();
      }));
      return;
    }
    if (actor === s.seat) {
      board.only = role;
      board.setUser(mine);
      return talk(`${head}<b>${L(ROLE[role])}</b>! ${L(`${nameAt(partner)} minta ${L(ROLE[role]).toLowerCase()}. Cari langkah terbaik pakai bidak itu.`, `${nameAt(partner)} wants the ${L(ROLE[role]).toLowerCase()}. Find its best move.`)}`, 'happy');
    }
    if (t !== team) return talk(`${head}${L('Giliran lawan', "Opponents' turn")}${role ? `: <b>${L(ROLE[role])}</b>` : ''}…`, 'think');
    talk(`${head}${role ? L(`<b>${L(ROLE[role])}</b>. Nunggu ${nameAt(partner)} jalanin…`, `<b>${L(ROLE[role])}</b>. Waiting for ${nameAt(partner)} to move it…`)
      : L(`${nameAt(partner)} lagi milih bidak…`, `${nameAt(partner)} is picking a piece…`)}`, 'think');
  }

  board.onMove = (mv) => {
    pending = mv.from + mv.to + (mv.promotion || '');
    role = null;
    n++;
    conn.send({ t: 'bug-move', uci: pending });
    if (clock) clock.start(turn() === 'white' ? 0 : 1);
    step();
  };

  function finish(r) {
    over = r;
    board.setUser(null);
    clock?.stop();
    const outcome = r.winner === undefined ? 'draw' : r.winner === team ? 'win' : 'loss';
    const title = { win: L('Timmu menang!', 'Your team wins!'), loss: L('Timmu kalah', 'Your team lost'), draw: L('Remis', 'Draw') }[outcome];
    if (outcome === 'win') { stamp(board.wrap, L('MENANG!', 'YOU WIN!'), 'mate', { big: true, hold: 1500 }); confetti(); sfx('win'); store.party.wins.hb = (store.party.wins.hb || 0) + 1; save(); }
    else if (outcome === 'loss') { stamp(board.wrap, L('KALAH', 'LOST'), 'bad', { big: true, hold: 1200 }); sfx('lose'); }
    else stamp(board.wrap, L('REMIS', 'DRAW'), 'info', { big: true, hold: 1200 });
    talk(`<h3>${title}</h3><p class="muted">${HB_REASON()[r.reason] || r.reason}</p>
      <div class="row"><button class="btn primary" data-again>${L('Room baru', 'New room')}</button><a class="btn" href="#/party">${L('Ganti mode', 'Other modes')}</a></div>`, outcome === 'win' ? 'wow' : outcome === 'loss' ? 'sad' : 'think', outcome);
    coachEl.querySelector('[data-again]').onclick = () => {
      store.party.bug = { kind: 'hb', color: mine, level: s.level, tc: s.tc };
      save();
      location.hash = '#/bug/online';
    };
  }

  $('.tools').onclick = async (e) => {
    if (e.target.closest('button')?.dataset.a !== 'resign' || over) return;
    if (await resignOk() && !over) conn.send({ t: 'bug-resign' });
  };

  syncClock(s.clock);
  if (over) finish(over);
  else {
    intro = `<p>${s.seat >= 2
      ? L(`Kamu <b>Hand</b> tim ${mine === 'white' ? 'putih' : 'hitam'}. ${nameAt(partner)} milih jenis bidak, kamu yang jalanin.`, `You're the <b>Hand</b> for ${mine}. ${nameAt(partner)} names a piece type, you move it.`)
      : L(`Kamu <b>Brain</b> tim ${mine === 'white' ? 'putih' : 'hitam'}. Kamu milih jenis bidak, ${nameAt(partner)} yang jalanin.`, `You're the <b>Brain</b> for ${mine}. You name a piece type, ${nameAt(partner)} moves it.`)}</p>`;
    step();
    sfx('whoosh');
  }

  return {
    on(m) {
      if (m.t === 'bug-seats') {
        const lost = m.seats.findIndex((x, i) => x && !x.bot && !x.online && seats[i]?.online);
        seats = m.seats;
        render();
        if (lost >= 0 && !over) talk(L(`<b>${esc(seats[lost].name)}</b> putus koneksi. Kalau 1 menit nggak balik, timnya kalah.`, `<b>${esc(seats[lost].name)}</b> dropped out. If they're not back within a minute, their team loses.`), 'worried');
        return;
      }
      if (m.t === 'bug-end') { syncClock(m.clock); return finish(m.result); }
      if (m.t === 'bug-react') return showReact(nameAt(m.seat), m.r);
      // our own pick or move comes back as the echo; anything else is applied here in the server's order
      if (m.n !== n + (pending ? 0 : 1)) return conn.send({ t: 'bug-sync' });
      const echo = pending !== null;
      pending = null;
      if (m.t === 'bug-pick' && !echo) {
        role = m.role;
        n++;
        stamp(board.wrap, `${L(ROLE[role]).toUpperCase()}!`, 'info', { hold: 700 });
        sfx('pop');
      }
      if (m.t === 'bug-move') {
        if (!echo) {
          if (!board.move(m.uci)) return conn.send({ t: 'bug-sync' });
          role = null;
          n++;
        }
        syncClock(m.clock);
        if (board.chess.inCheck() && !board.chess.isCheckmate()) stamp(board.wrap, L('SKAK!', 'CHECK!'), turn() === mine ? 'bad' : 'info', { hold: 450 });
      }
      step();
    },
    offline(isDown) { if (!over) talk(isDown ? L('Koneksi putus, nyambung lagi… Jam tetap jalan.', 'Connection lost, reconnecting… Your clock keeps running.') : L('Nyambung lagi.', 'Reconnected.'), isDown ? 'worried' : 'happy'); },
    destroy() { clock?.stop(); board.destroy(); },
  };
}
