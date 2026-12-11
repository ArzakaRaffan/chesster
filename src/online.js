// Online play through the Chesster server: quick pairing by time control, invite links, live games.
// The server checks moves and runs the clocks; this file only draws and sends what you do.
import { Board, gameHtml, moveInputHtml, wireMoveInput } from './board.js';
import { say } from './mascot.js';
import { store, save } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { youAvatar } from './avatars.js';
import { stamp, confetti, sfx } from './fx.js';
import { makeClock, TIME_CONTROLS, tcOf, tcLabel } from './clock.js';
import { VALUE } from './coach.js';
import { session, initAccount, leaders, standingsHtml } from './account.js';
import { shown } from './glicko.js';
import { samplePuzzle } from './puzzles.js';
import { miniBoard } from './mini.js';
import { VarBoard } from './varboard.js';
import { VariantGame, VARIANT } from './variants.js';
import { vhud, wirePockets, VREASON, movesHtml, variantStamp } from './party.js';
import { openReview } from './review.js';
import { reactHtml, wireReacts } from './react.js';

const ONLINE_TCS = TIME_CONTROLS.filter((t) => t.id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const guestToken = () => localStorage.getItem('chesster.guest') || (localStorage.setItem('chesster.guest', hex(18)), localStorage.getItem('chesster.guest'));
const guestName = () => store.name || L('Tamu', 'Guest');
const fmtWait = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** One socket with auto-reconnect. onMsg gets parsed server messages; onState('open'|'down'). */
export function connect(onMsg, onState) {
  let ws = null, closed = false, delay = 1000;
  const open = () => {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { delay = 1000; ws.send(JSON.stringify({ t: 'hello', guest: guestToken(), name: guestName() })); onState('open'); };
    ws.onmessage = (e) => { try { onMsg(JSON.parse(e.data)); } catch (err) { console.error(err); } };
    ws.onclose = (e) => {
      if (closed) return;
      onState('down');
      if (e.code === 4000) return; // replaced by a newer tab
      setTimeout(() => !closed && open(), delay);
      delay = Math.min(delay * 2, 8000);
    };
  };
  open();
  return {
    send: (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m)),
    close: () => { closed = true; ws?.close(); },
  };
}

/** #/online, #/online/<inviteCode>, and #/online/new/<variant> (invite a friend to a party variant) */
export function onlineScreen(app, code, arg) {
  let variant = code === 'new' && Object.hasOwn(VARIANT, arg) ? arg : null;
  if (code === 'new') code = null;
  let me = null, view = null, joined = false, seekTimer = 0, tc = ONLINE_TCS.some((t) => t.id === store.lastTc) ? store.lastTc : '10+0';
  let status = code ? 'joining' : 'idle', invite = null, error = '', online = 0;

  const conn = connect(onMsg, (s) => {
    if (s === 'down' && !view) { status = status === 'joining' ? 'joining' : 'idle'; drawLobby(L('Koneksi ke server putus, nyambung lagi…', 'Lost the server, reconnecting…')); }
    if (s === 'down' && view) view.offline(true);
  });

  function onMsg(m) {
    if (m.t === 'hello') {
      me = m.me; online = m.online;
      if (view) return view.offline(false);
      if (code && !joined) { joined = true; conn.send({ t: 'join', code }); }
      return drawLobby();
    }
    if (m.t === 'game') { clearInterval(seekTimer); view?.destroy(); view = mountGame(app, m, conn, toLobby); status = 'idle'; return; }
    if (view && ['move', 'end', 'draw', 'declined', 'rematch', 'opp', 'react'].includes(m.t)) return view.on(m);
    if (m.t === 'seeking') { status = 'seeking'; const t0 = Date.now(); clearInterval(seekTimer); seekTimer = setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000), el = app.querySelector('.wait-t'), w = app.querySelector('.win-r');
      if (el) el.textContent = fmtWait(s);
      if (w) w.textContent = Math.min(1000, 100 + 25 * s); // same widening window the server matches with
    }, 1000); return drawLobby(); }
    if (m.t === 'invite') { status = 'inviting'; invite = m.code; return drawLobby(); }
    if (m.t === 'idle') { status = 'idle'; clearInterval(seekTimer); return drawLobby(); }
    if (m.t === 'error') {
      error = { invite_gone: L('Undangannya udah nggak aktif. Minta temanmu bikin link baru.', 'That invite is no longer open. Ask your friend for a new link.'), own_invite: L('Itu undanganmu sendiri. Kirim link-nya ke teman.', "That's your own invite. Send the link to a friend."), in_game: L('Kamu masih di game lain.', "You're still in another game."), slow_down: L('Pelan-pelan, coba lagi sebentar.', 'Slow down, try again in a bit.') }[m.code] || m.code;
      status = 'idle'; return drawLobby();
    }
  }

  function toLobby() { view?.destroy(); view = null; status = 'idle'; invite = null; code = null; variant = null; if (location.hash !== '#/online') history.replaceState(null, '', '#/online'); drawLobby(); }

  let drawn = false, board = null;
  const warm = samplePuzzle('mix');
  const players = (n) => L(`${n} pemain online`, `${n} player${n === 1 ? '' : 's'} online`);
  leaders().then((p) => { board = p.players; if (!view) drawLobby(); }).catch(() => {});
  const MINS = { 'Bullet': L('kilat', 'lightning'), 'Blitz': L('cepat', 'fast'), 'Rapid': L('santai', 'steady') };

  function drawLobby(note = '') {
    if (view) return;
    const link = invite && `${location.origin}${location.pathname}#/online/${invite}`;
    const who = !me ? `<p class="muted"><span class="dots">${L('Nyambung ke server', 'Connecting')}</span></p>`
      : !me.guest ? `<p class="who">${icon('user')} <b>${esc(me.name)}</b> <span class="chip">${shown(me.rating, me.rd)}</span> <span class="muted small">${L('game ranked', 'rated games')}</span></p>`
        : `<div class="who guest"><label class="field"><span>${L('Nama (tamu)', 'Name (guest)')}</span><input data-name maxlength="14" value="${esc(store.name || '')}" placeholder="${L('Tamu', 'Guest')}"></label>
           <p class="muted small">${L('Tamu main unrated.', 'Guests play unrated.')} <a class="link" href="#/account">${L('Masuk', 'Sign in')}</a> ${L('buat dapat rating.', 'to get a rating.')}</p></div>`;
    const busy = status !== 'idle';
    const t = tcOf(tc);
    // the wire: a ticker like the bottom of a news channel, built only from real data
    const wire = [`<b class="live">${'LIVE'}</b>`, online ? players(online) : L('Server nyala', 'Server up'),
      ...(board || []).slice(0, 5).map((p, i) => `#${i + 1} ${esc(p.name)} <b>${shown(p.rating, p.rd)}</b>`),
      L('Bullet 1+0: satu menit per pemain', 'Bullet 1+0: one minute each'), L('Tamu main unrated, akun dapat rating', 'Guests play unrated, accounts get a rating'), L('Undang teman lewat link, tanpa login', 'Invite a friend by link, no login')];
    const ticker = wire.map((w) => `<span>${w}</span>`).join('');
    const state = status === 'joining' ? `<div class="seek"><p class="kicker">${L('Undangan', 'Invite')}</p><p class="lede">${L('Nyambung ke undangan temanmu…', "Joining your friend's game…")}</p></div>`
      : status === 'seeking' ? `<div class="seek">
          <div class="hop-row cg-wrap" aria-hidden="true">${'<i></i>'.repeat(8)}<piece class="white knight"></piece></div>
          <p class="kicker">${L('Mencari lawan', 'Finding an opponent')} · ${tcLabel(t)}</p>
          <b class="wait-t">0:00</b>
          ${!me?.guest ? `<p class="muted small">${L('Rentang rating', 'Rating window')} ${me.rating} ± <span class="win-r">100</span></p>` : `<p class="muted small">${L('Tamu dipasangkan sama tamu lain', 'Guests are paired with other players')}</p>`}
          <button class="btn" data-a="cancel">${L('Batal', 'Cancel')}</button></div>`
      : status === 'inviting' ? `<div class="seek invite">
          <p class="kicker">${L('Undangan terbuka', 'Invite open')} · ${tcLabel(t)}${variant ? ` · ${L(VARIANT[variant].name)}` : ''}</p>
          <p>${L('Kirim link ini ke temanmu. Biarkan halaman ini terbuka.', 'Send this link to your friend. Keep this page open.')}</p>
          <div class="link-row"><input readonly value="${link}"><button class="btn primary" data-a="copy">${L('Salin', 'Copy')}</button>${navigator.share ? `<button class="btn" data-a="share">${L('Kirim', 'Share')}</button>` : ''}</div>
          <p class="waiting"><span class="dots">${L('Nunggu temanmu', 'Waiting for your friend')}</span></p><button class="btn" data-a="cancel">${L('Batal', 'Cancel')}</button></div>`
      : variant ? `<div class="variant-pick"><p class="kicker">${L('Pesta Catur', 'Chess Party')} · ${L('nggak kena rating', 'never rated')}</p><h3>${L(VARIANT[variant].name)}</h3><p class="muted small">${L(VARIANT[variant].tag)}</p>
          <div class="row cta"><button class="btn primary big" data-a="invite" ${!me ? 'disabled' : ''}>${icon('user')} ${L('Bikin link undangan', 'Make an invite link')}</button><a class="btn big" href="#/party">${L('Ganti mode', 'Other modes')}</a></div></div>`
      : `<div class="row cta"><button class="btn primary big" data-a="seek" ${!me ? 'disabled' : ''}>${icon('swords')} ${L('Cari lawan', 'Find opponent')}</button><button class="btn big" data-a="invite" ${!me ? 'disabled' : ''}>${icon('user')} ${L('Undang teman', 'Invite a friend')}</button></div>
        ${warm ? `<a class="warmup" href="#/puzzles/mix"><span class="thumb">${miniBoard(warm.fen, { orientation: warm.side, mark: warm.mark })}</span>
          <span><span class="kicker">${L('Pemanasan', 'Warm-up')}</span><b>${L('Satu puzzle dulu sebelum ranked?', 'One puzzle before a rated game?')}</b>
          <span class="muted small">${L(`Cek dulu: skak, makan, ancaman. Giliran ${warm.side === 'white' ? 'putih' : 'hitam'}.`, `Check first: checks, captures, threats. ${warm.side === 'white' ? 'White' : 'Black'} to move.`)}</span></span>${icon('right')}</a>` : ''}`;
    app.innerHTML = `<section class="page online ${drawn ? 'again' : ''}">
      <div class="page-head"><a href="#/play" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><div class="grow"><p class="kicker"><i class="pulse"></i>${online ? players(online) : L('Lawan manusia', 'Real opponents')}</p><h1>${L('Main online', 'Play online')}</h1></div></div>
      <div class="wire" aria-hidden="true"><div class="wire-track">${ticker}${ticker}</div></div>
      <div class="lobby">
        <div class="invite-box">
          ${who}
          <div class="tc-board ${busy ? 'busy' : ''}">${ONLINE_TCS.map((x, i) => `<button data-v="${x.id}" class="${x.id === tc ? 'on' : ''}" style="--i:${i}" ${busy ? 'disabled' : ''}><small>${x.kind}</small><b>${x.id}</b><span>${MINS[x.kind] || ''}</span></button>`).join('')}</div>
          ${state}
          ${error || note ? `<p class="bad-note">${error || note}</p>` : ''}
        </div>
        <aside class="lobby-side">
          <div class="standings"><h3>${icon('trophy')} ${L('Klasemen', 'Standings')}</h3>${board ? standingsHtml(board, 8) : `<p class="muted small dots">${L('Memuat', 'Loading')}</p>`}<a class="link small" href="#/leaderboard">${L('Klasemen lengkap', 'Full standings')}</a></div>
          <div class="how"><h3>${L('Cara main', 'How it works')}</h3><ol>
            <li>${L('Pilih waktu. Jam baru jalan setelah langkah pertama dua-duanya.', "Pick a time control. Clocks start after both players' first move.")}</li>
            <li>${L('Server yang jadi wasit: langkah dan jam dicek di sana.', 'The server referees: it checks every move and runs the clocks.')}</li>
            <li>${L('Menang naik rating, kalah turun. Tamu nggak kena rating.', 'Win and your rating goes up, lose and it drops. Guests stay unrated.')}</li></ol></div>
        </aside>
      </div></section>`;
    drawn = true;
    error = '';
    const name = app.querySelector('[data-name]');
    if (name) name.onchange = () => { store.name = name.value.trim().slice(0, 14); save(); conn.send({ t: 'name', name: guestName() }); };
    app.querySelector('.invite-box').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.closest('.tc-board')) { tc = b.dataset.v; store.lastTc = tc; save(); sfx('pop'); app.querySelectorAll('.tc-board button').forEach((x) => x.classList.toggle('on', x === b)); return; }
      const a = b.dataset.a;
      if (a === 'seek') conn.send({ t: 'seek', tc });
      if (a === 'invite') conn.send({ t: 'invite', tc, color: 'random', variant: variant || 'standard' });
      if (a === 'cancel') conn.send({ t: 'cancel' });
      if (a === 'copy') { const i = app.querySelector('.link-row input'); i.select(); if (navigator.clipboard) navigator.clipboard.writeText(i.value); else document.execCommand('copy'); b.textContent = L('Tersalin', 'Copied'); }
      if (a === 'share') navigator.share({ title: 'Chesster', text: L('Main catur bareng yuk!', "Let's play chess!"), url: link }).catch(() => {});
    };
  }

  if (!session.ready) initAccount().then(() => !view && drawLobby());
  drawLobby();
  return () => { clearInterval(seekTimer); view?.destroy(); conn.close(); };
}

const REASON = () => ({
  ...VREASON(),
  mate: L('Skakmat', 'Checkmate'), resign: L('Menyerah', 'Resignation'), time: L('Waktu habis', 'Time out'), agreement: L('Remis disepakati', 'Draw agreed'),
  stalemate: L('Pat', 'Stalemate'), repetition: L('Posisi berulang 3 kali', 'Threefold repetition'), material: L('Bidak nggak cukup buat mat', 'Insufficient material'),
  fifty: L('Aturan 50 langkah', '50-move rule'), abort: L('Game dibatalkan', 'Game aborted'), no_move: L('Nggak ada yang jalan, game dibatalkan', 'No first move, game aborted'),
});

function mountGame(app, s, conn, toLobby) {
  const color = s.color, me = color[0], myIdx = me === 'w' ? 0 : 1, oppIdx = 1 - myIdx;
  const tc = tcOf(s.tc);
  const opp = esc(s.names[oppIdx]), mine = esc(s.names[myIdx]);
  const rate = (i) => (s.ratings[i] ? `<span class="elo">${s.ratings[i]}</span>` : `<span class="elo">${L('tamu', 'guest')}</span>`);
  app.innerHTML = gameHtml({
    top: `<div class="pbar opp"><span class="av-dot">${opp[0]?.toUpperCase() || '?'}</span><span class="name">${opp}</span>${rate(oppIdx)}<span class="mat"></span><span class="right"><span class="vhud"></span><span class="chip off hidden">offline</span></span><span class="clock"></span></div>`,
    bottom: `<div class="pbar me">${youAvatar()}<span class="name">${mine}</span>${rate(myIdx)}<span class="mat"></span><span class="right"><span class="vhud"></span></span><span class="clock"></span></div>`,
    panel: `<div class="panel-head"><h2>${VARIANT[s.variant] ? L(VARIANT[s.variant].name) : L('Online', 'Online')}</h2><span class="chip">${tcLabel(tc)} · ${s.rated ? 'rated' : L('santai', 'casual')}</span></div>
      <div class="coach"></div>
      <div class="tools"><button data-a="draw">${icon('buoy')}<span>${L('Tawar remis', 'Offer draw')}</span></button><button data-a="resign">${icon('flag')}<span>${L('Nyerah', 'Resign')}</span></button></div>
      ${reactHtml()}
      ${s.variant && s.variant !== 'standard' ? '' : moveInputHtml()}
      <ol class="moves"></ol>`,
  });
  const $ = (q) => app.querySelector(q);
  const coachEl = $('.coach');
  const talk = (html, mood = 'happy') => say(coachEl, html, mood);
  const showReact = wireReacts(app, (r) => conn.send({ t: 'react', r }));
  // party variants (invite only) run on chessops; normal games keep chess.js with premoves
  const vari = s.variant && s.variant !== 'standard';
  // Fog of War: the board is only our view (the server never sends the hidden part), redrawn from every update
  const fog = vari && VARIANT[s.variant].fog && !s.over;
  let fogSans = s.sans || [];
  const board = vari ? new VarBoard($('.board'), new VariantGame(s.variant, fog ? s.view.fen : s.fen), { orientation: color }) : new Board($('.board'), { orientation: color, premove: true });
  const wrap = board.wrap;
  if (!vari) wireMoveInput($('.kbd-move'), board);
  const seeView = (view) => { board.game = new VariantGame(s.variant, view.fen); board.seen = view.seen; board.fogLast = view.last; board.viewer = color; };
  if (fog) seeView(s.view);
  for (const u of s.moves) board.move(u, { quiet: true });
  if (vari) wirePockets(app.querySelector('.board-col'), board);
  const sans = () => (fog ? fogSans : vari ? board.game.sans : board.chess.history());
  const turnChar = () => (vari ? board.game.turn[0] : board.chess.turn());
  const isOver = () => (vari ? !!board.game.result : board.chess.isGameOver());
  const checkNow = () => (vari ? board.game.pos.isCheck() && !board.game.result : board.chess.inCheck() && !board.chess.isCheckmate());
  let over = !!s.over, gone = false, rematchAsked = false;
  const clock = makeClock(tc, myIdx ? [$('.opp .clock'), $('.me .clock')] : [$('.me .clock'), $('.opp .clock')], () => {}, [...s.clock]);
  const turnIdx = () => (turnChar() === 'w' ? 0 : 1);
  const syncClock = (times, running) => { clock.stop(); clock.set(0, times[0]); clock.set(1, times[1]); if (running && !over) clock.start(turnIdx()); };
  syncClock(s.clock, sans().length >= 2 && !over);

  function render() {
    if (vari) {
      $('.me .vhud').innerHTML = vhud(board.game, color, board.dropRole);
      $('.opp .vhud').innerHTML = vhud(board.game, color === 'white' ? 'black' : 'white');
    } else {
      let diff = 0;
      for (const row of board.chess.board()) for (const p of row) if (p && p.type !== 'k') diff += (p.color === me ? 1 : -1) * VALUE[p.type];
      $('.me .mat').textContent = diff > 0 ? `+${diff}` : '';
      $('.opp .mat').textContent = diff < 0 ? `+${-diff}` : '';
    }
    $('.me').classList.toggle('turn', !over && turnChar() === me);
    $('.opp').classList.toggle('turn', !over && turnChar() !== me);
    const h = sans();
    const ol = $('.moves');
    ol.innerHTML = fog ? movesHtml(h.map((x) => x || ''), over ? null : color) : movesHtml(h);
    ol.scrollTop = ol.scrollHeight;
    app.querySelectorAll('.tools button').forEach((b) => (b.disabled = over));
    $('[data-a=resign] span').textContent = h.length < 2 ? L('Batalkan', 'Abort') : L('Nyerah', 'Resign');
  }
  board.onSync = render;
  board.setUser(over ? null : color);

  board.onMove = (mv) => {
    if (over) return;
    conn.send({ t: 'move', uci: vari ? board.game.ucis.at(-1) : mv.from + mv.to + (mv.promotion || '') });
    if (fog) fogSans = [...fogSans, board.game.sans.at(-1)];
    else if (vari) variantStamp(board.game, wrap);
    else if (checkNow()) stamp(wrap, L('SKAK!', 'CHECK!'), 'info', { hold: 450 });
  };

  const opening = () => `${vari ? `${L(VARIANT[s.variant].how[0])} ` : ''}${color === 'white' ? L(`Kamu <b>putih</b>, jalan duluan. Lawan: <b>${opp}</b>.`, `You have <b>White</b> and move first. Opponent: <b>${opp}</b>.`)
    : L(`Kamu <b>hitam</b>. Lawan: <b>${opp}</b>.`, `You have <b>Black</b>. Opponent: <b>${opp}</b>.`)}`;
  if (s.over) showEnd(s.over); else { talk(`${opening()} ${s.moves.length < 2 ? L('Langkah pertama maksimal 30 detik.', 'You have 30 seconds for the first move.') : ''}`); if (s.drawOffer) drawOffered(); sfx('whoosh'); }
  if (!s.oppOnline && !s.over) $('.off').classList.remove('hidden');
  render();

  function drawOffered() {
    talk(`${L(`<b>${opp}</b> nawarin remis.`, `<b>${opp}</b> offers a draw.`)}<div class="row"><button class="btn primary" data-d="1">${L('Terima', 'Accept')}</button><button class="btn" data-d="0">${L('Tolak', 'Decline')}</button></div>`, 'think');
    coachEl.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { conn.send({ t: b.dataset.d === '1' ? 'draw' : 'decline' }); if (b.dataset.d === '0') talk(L('Lanjut main.', 'Play on.')); }));
  }

  function showEnd({ result, reason, ratings, rds, before }) {
    over = true;
    clock.stop();
    board.setUser(null);
    const mineWon = (result === '1-0' && me === 'w') || (result === '0-1' && me === 'b');
    const outcome = result === 'aborted' ? 'aborted' : result === '1/2-1/2' ? 'draw' : mineWon ? 'win' : 'loss';
    const why = REASON()[reason] || reason;
    let rating = '';
    if (ratings && before) {
      const d = ratings[myIdx] - before[myIdx];
      rating = `<p class="rating-change">${L('Rating', 'Rating')}: <b>${shown(ratings[myIdx], rds[myIdx])}</b> <span class="${d >= 0 ? 'green' : 'red'}">(${d >= 0 ? '+' : ''}${d})</span></p>`;
      if (session.user) Object.assign(session.user, { rating: ratings[myIdx], rd: rds[myIdx] });
    }
    const canReview = !vari && outcome !== 'aborted' && sans().length >= 2; // the review runs on chess.js, so standard chess only
    const title = { win: L('Kamu menang!', 'You won!'), loss: L(`${opp} menang`, `${opp} won`), draw: L('Remis', 'Draw'), aborted: L('Dibatalkan', 'Aborted') }[outcome];
    talk(`<h3>${title}</h3><p class="muted">${why}</p>${rating}
      <div class="row">${outcome !== 'aborted' ? `<button class="btn primary" data-rematch>${L('Main lagi', 'Rematch')}</button>` : ''}<button class="btn" data-lobby>${L('Lawan baru', 'New opponent')}</button>${canReview ? `<button class="btn" data-review>${icon('chart')} ${L('Analisis', 'Review')}</button>` : ''}</div>`,
    outcome === 'win' ? 'wow' : outcome === 'loss' ? 'sad' : 'think');
    coachEl.querySelector('[data-rematch]')?.addEventListener('click', (e) => { rematchAsked = true; conn.send({ t: 'rematch' }); e.currentTarget.disabled = true; e.currentTarget.textContent = L(`Nunggu ${opp}…`, `Waiting for ${opp}…`); });
    coachEl.querySelector('[data-lobby]').onclick = toLobby;
    const rv = coachEl.querySelector('[data-review]');
    if (rv) rv.onclick = () => openReview({ pgn: board.chess.pgn(), color, opp: s.names[oppIdx], elo: s.ratings[oppIdx] || '', back: '#/online' });
    if (outcome === 'win') { stamp(wrap, reason === 'mate' ? L('SKAKMAT #', 'CHECKMATE #') : L('MENANG!', 'YOU WIN!'), 'mate', { big: true, hold: 1500 }); confetti(); sfx('win'); }
    else if (outcome === 'loss') { stamp(wrap, L('KALAH', 'LOST'), 'bad', { big: true, hold: 1200 }); sfx('lose'); }
    else if (outcome === 'draw') stamp(wrap, L('REMIS', 'DRAW'), 'info', { big: true, hold: 1200 });
    render();
  }

  app.querySelector('.tools').onclick = (ev) => {
    const a = ev.target.closest('button')?.dataset.a;
    if (!a || over) return;
    if (a === 'resign') conn.send({ t: 'resign' });
    if (a === 'draw') { conn.send({ t: 'draw' }); talk(L('Tawaran remis terkirim.', 'Draw offer sent.'), 'think'); }
  };

  return {
    on(m) {
      if (gone) return;
      if (m.t === 'move' && fog) {
        const theirs = fogSans.length < m.ply && m.sans.at(-1) === null;
        fogSans = m.sans;
        seeView(m.view);
        board.setUser(over ? null : color);
        if (theirs) { sfx('move'); talk(L('Giliranmu. Lawan udah jalan, entah di mana.', 'Your move. They moved, somewhere.')); }
        else talk(L(`Giliran <b>${opp}</b>.`, `<b>${opp}</b> to move.`), 'think');
        syncClock(m.clock, m.running);
      } else if (m.t === 'move') {
        if (m.ply > sans().length) {
          board.move(m.uci);
          if (vari) variantStamp(board.game, wrap);
          else if (checkNow()) stamp(wrap, L('SKAK!', 'CHECK!'), 'bad', { hold: 450 });
          if (!isOver()) { talk(L('Giliranmu.', 'Your move.')); if (!vari) board.playPremove(); }
        } else if (!isOver()) talk(L(`Giliran <b>${opp}</b>.`, `<b>${opp}</b> to move.`), 'think');
        syncClock(m.clock, m.running);
      }
      if (m.t === 'end' && m.reveal) {
        // the fog lifts: replay the real game so both see what happened
        const real = new VariantGame(s.variant, m.reveal.fen);
        for (const u of m.reveal.moves) real.play(u);
        fogSans = real.sans;
        board.game = real; board.seen = null; board.viewer = null;
      }
      if (m.t === 'end') { syncClock(m.clock, false); showEnd(m); }
      if (m.t === 'draw') drawOffered();
      if (m.t === 'declined') talk(L(`${opp} nolak remis. Lanjut!`, `${opp} declined. Play on!`), 'think');
      if (m.t === 'rematch' && !rematchAsked) { const b = coachEl.querySelector('[data-rematch]'); if (b) b.textContent = L(`${opp} ngajak main lagi. Gas?`, `${opp} wants a rematch. Go?`); }
      if (m.t === 'opp') $('.off').classList.toggle('hidden', m.online);
      if (m.t === 'react') showReact(opp, m.r);
    },
    offline(down) { if (!gone && !over) talk(down ? L('Koneksi putus, nyambung lagi… Jam tetap jalan.', 'Connection lost, reconnecting… Your clock keeps running.') : L('Nyambung lagi.', 'Reconnected.'), down ? 'worried' : 'happy'); },
    destroy() { gone = true; clock.stop(); board.destroy(); },
  };
}
