// Online play through the Chesster server: quick pairing by time control, invite links, live games.
// The server checks moves and runs the clocks; this file only draws and sends what you do.
import { Board, gameHtml } from './board.js';
import { say } from './mascot.js';
import { store, save } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { youAvatar } from './avatars.js';
import { stamp, confetti, sfx } from './fx.js';
import { makeClock, TIME_CONTROLS, tcOf, tcLabel } from './clock.js';
import { VALUE } from './coach.js';
import { session, initAccount, leaders, standingsHtml } from './account.js';
import { samplePuzzle } from './puzzles.js';
import { miniBoard } from './mini.js';

const ONLINE_TCS = TIME_CONTROLS.filter((t) => t.id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const guestToken = () => localStorage.getItem('chesster.guest') || (localStorage.setItem('chesster.guest', hex(18)), localStorage.getItem('chesster.guest'));
const guestName = () => store.name || L('Tamu', 'Guest');
const fmtWait = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** One socket with auto-reconnect. onMsg gets parsed server messages; onState('open'|'down'). */
function connect(onMsg, onState) {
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

/** #/online and #/online/<inviteCode> */
export function onlineScreen(app, code) {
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
    if (view && ['move', 'end', 'draw', 'declined', 'rematch', 'opp'].includes(m.t)) return view.on(m);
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

  function toLobby() { view?.destroy(); view = null; status = 'idle'; invite = null; code = null; if (location.hash !== '#/online') history.replaceState(null, '', '#/online'); drawLobby(); }

  let drawn = false, board = null;
  const warm = samplePuzzle('mix');
  const players = (n) => L(`${n} pemain online`, `${n} player${n === 1 ? '' : 's'} online`);
  leaders().then((p) => { board = p; if (!view) drawLobby(); }).catch(() => {});
  const MINS = { 'Bullet': L('kilat', 'lightning'), 'Blitz': L('cepat', 'fast'), 'Rapid': L('santai', 'steady') };

  function drawLobby(note = '') {
    if (view) return;
    const link = invite && `${location.origin}${location.pathname}#/online/${invite}`;
    const who = !me ? `<p class="muted"><span class="dots">${L('Nyambung ke server', 'Connecting')}</span></p>`
      : !me.guest ? `<p class="who">${icon('user')} <b>${esc(me.name)}</b> <span class="chip">${me.rating}</span> <span class="muted small">${L('game ranked', 'rated games')}</span></p>`
        : `<div class="who guest"><label class="field"><span>${L('Nama (tamu)', 'Name (guest)')}</span><input data-name maxlength="14" value="${esc(store.name || '')}" placeholder="${L('Tamu', 'Guest')}"></label>
           <p class="muted small">${L('Tamu main unrated.', 'Guests play unrated.')} <a class="link" href="#/account">${L('Masuk', 'Sign in')}</a> ${L('buat dapat rating.', 'to get a rating.')}</p></div>`;
    const busy = status !== 'idle';
    const t = tcOf(tc);
    // the wire: a ticker like the bottom of a news channel, built only from real data
    const wire = [`<b class="live">${L('LANGSUNG', 'LIVE')}</b>`, online ? players(online) : L('Server nyala', 'Server up'),
      ...(board || []).slice(0, 5).map((p, i) => `#${i + 1} ${esc(p.name)} <b>${p.rating}</b>`),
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
          <p class="kicker">${L('Undangan terbuka', 'Invite open')} · ${tcLabel(t)}</p>
          <p>${L('Kirim link ini ke temanmu. Biarkan halaman ini terbuka.', 'Send this link to your friend. Keep this page open.')}</p>
          <div class="link-row"><input readonly value="${link}"><button class="btn primary" data-a="copy">${L('Salin', 'Copy')}</button>${navigator.share ? `<button class="btn" data-a="share">${L('Kirim', 'Share')}</button>` : ''}</div>
          <p class="waiting"><span class="dots">${L('Nunggu temanmu', 'Waiting for your friend')}</span></p><button class="btn" data-a="cancel">${L('Batal', 'Cancel')}</button></div>`
      : `<div class="row cta"><button class="btn primary big" data-a="seek" ${!me ? 'disabled' : ''}>${icon('swords')} ${L('Cari lawan', 'Find opponent')}</button><button class="btn big" data-a="invite" ${!me ? 'disabled' : ''}>${icon('user')} ${L('Undang teman', 'Invite a friend')}</button></div>
        ${warm ? `<a class="warmup" href="#/puzzles/mix"><span class="thumb">${miniBoard(warm.fen, { orientation: warm.side, mark: warm.mark })}</span>
          <span><span class="kicker">${L('Pemanasan', 'Warm-up')}</span><b>${L('Satu puzzle dulu sebelum ranked?', 'One puzzle before a rated game?')}</b>
          <span class="muted small">${L(`Cek dulu: skak, makan, ancaman. Giliran ${warm.side === 'white' ? 'putih' : 'hitam'}.`, `Check first: checks, captures, threats. ${warm.side === 'white' ? 'White' : 'Black'} to move.`)}</span></span>${icon('right')}</a>` : ''}`;
    app.innerHTML = `<section class="page online ${drawn ? 'again' : ''}">
      <div class="page-head"><a href="#/play" class="back">${icon('left')}</a><div class="grow"><p class="kicker"><i class="pulse"></i>${online ? players(online) : L('Lawan manusia', 'Real opponents')}</p><h1>${L('Main online', 'Play online')}</h1></div></div>
      <div class="wire" aria-hidden="true"><div class="wire-track">${ticker}${ticker}</div></div>
      <div class="lobby">
        <div class="invite-box">
          ${who}
          <div class="tc-board ${busy ? 'busy' : ''}">${ONLINE_TCS.map((x, i) => `<button data-v="${x.id}" class="${x.id === tc ? 'on' : ''}" style="--i:${i}" ${busy ? 'disabled' : ''}><small>${x.kind}</small><b>${x.id}</b><span>${MINS[x.kind] || ''}</span></button>`).join('')}</div>
          ${state}
          ${error || note ? `<p class="bad-note">${error || note}</p>` : ''}
        </div>
        <aside class="lobby-side">
          <div class="standings"><h3>${icon('trophy')} ${L('Klasemen', 'Standings')}</h3>${board ? standingsHtml(board, 8) : `<p class="muted small dots">${L('Memuat', 'Loading')}</p>`}</div>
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
      if (a === 'invite') conn.send({ t: 'invite', tc, color: 'random' });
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
    top: `<div class="pbar opp"><span class="av-dot">${opp[0]?.toUpperCase() || '?'}</span><span class="name">${opp}</span>${rate(oppIdx)}<span class="mat"></span><span class="right"><span class="chip off hidden">offline</span></span><span class="clock"></span></div>`,
    bottom: `<div class="pbar me">${youAvatar()}<span class="name">${mine}</span>${rate(myIdx)}<span class="mat"></span><span class="right"></span><span class="clock"></span></div>`,
    panel: `<div class="panel-head"><h2>${L('Online', 'Online')}</h2><span class="chip">${tcLabel(tc)} · ${s.rated ? 'rated' : L('santai', 'casual')}</span></div>
      <div class="coach"></div>
      <div class="tools"><button data-a="draw">${icon('buoy')}<span>${L('Tawar remis', 'Offer draw')}</span></button><button data-a="resign">${icon('flag')}<span>${L('Nyerah', 'Resign')}</span></button></div>
      <ol class="moves"></ol>`,
  });
  const $ = (q) => app.querySelector(q);
  const coachEl = $('.coach');
  const talk = (html, mood = 'happy') => say(coachEl, html, mood);
  const board = new Board($('.board'), { orientation: color, premove: true });
  const wrap = board.wrap;
  for (const u of s.moves) board.move(u, { quiet: true });
  let over = !!s.over, gone = false, rematchAsked = false;
  const clock = makeClock(tc, myIdx ? [$('.opp .clock'), $('.me .clock')] : [$('.me .clock'), $('.opp .clock')], () => {}, [...s.clock]);
  const turnIdx = () => (board.chess.turn() === 'w' ? 0 : 1);
  const syncClock = (times, running) => { clock.stop(); clock.set(0, times[0]); clock.set(1, times[1]); if (running && !over) clock.start(turnIdx()); };
  syncClock(s.clock, s.moves.length >= 2 && !over);

  function render() {
    const c = board.chess;
    let diff = 0;
    for (const row of c.board()) for (const p of row) if (p && p.type !== 'k') diff += (p.color === me ? 1 : -1) * VALUE[p.type];
    $('.me .mat').textContent = diff > 0 ? `+${diff}` : '';
    $('.opp .mat').textContent = diff < 0 ? `+${-diff}` : '';
    $('.me').classList.toggle('turn', !over && c.turn() === me);
    $('.opp').classList.toggle('turn', !over && c.turn() !== me);
    const h = c.history();
    let html = '';
    for (let i = 0; i < h.length; i += 2) html += `<li><span class="n">${i / 2 + 1}.</span><span>${h[i]}</span><span>${h[i + 1] || ''}</span></li>`;
    const ol = $('.moves');
    ol.innerHTML = html;
    ol.scrollTop = ol.scrollHeight;
    app.querySelectorAll('.tools button').forEach((b) => (b.disabled = over));
    $('[data-a=resign] span').textContent = h.length < 2 ? L('Batalkan', 'Abort') : L('Nyerah', 'Resign');
  }
  board.onSync = render;
  board.setUser(over ? null : color);

  board.onMove = (mv) => {
    if (over) return;
    conn.send({ t: 'move', uci: mv.from + mv.to + (mv.promotion || '') });
    if (board.chess.inCheck() && !board.chess.isCheckmate()) stamp(wrap, L('SKAK!', 'CHECK!'), 'info', { hold: 450 });
  };

  const opening = () => (color === 'white' ? L(`Kamu <b>putih</b>, jalan duluan. Lawan: <b>${opp}</b>.`, `You have <b>White</b> and move first. Opponent: <b>${opp}</b>.`)
    : L(`Kamu <b>hitam</b>. Lawan: <b>${opp}</b>.`, `You have <b>Black</b>. Opponent: <b>${opp}</b>.`));
  if (s.over) showEnd(s.over); else { talk(`${opening()} ${s.moves.length < 2 ? L('Langkah pertama maksimal 30 detik.', 'You have 30 seconds for the first move.') : ''}`); if (s.drawOffer) drawOffered(); sfx('whoosh'); }
  if (!s.oppOnline && !s.over) $('.off').classList.remove('hidden');
  render();

  function drawOffered() {
    talk(`${L(`<b>${opp}</b> nawarin remis.`, `<b>${opp}</b> offers a draw.`)}<div class="row"><button class="btn primary" data-d="1">${L('Terima', 'Accept')}</button><button class="btn" data-d="0">${L('Tolak', 'Decline')}</button></div>`, 'think');
    coachEl.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { conn.send({ t: b.dataset.d === '1' ? 'draw' : 'decline' }); if (b.dataset.d === '0') talk(L('Lanjut main.', 'Play on.')); }));
  }

  function showEnd({ result, reason, ratings, before }) {
    over = true;
    clock.stop();
    board.setUser(null);
    const mineWon = (result === '1-0' && me === 'w') || (result === '0-1' && me === 'b');
    const outcome = result === 'aborted' ? 'aborted' : result === '1/2-1/2' ? 'draw' : mineWon ? 'win' : 'loss';
    const why = REASON()[reason] || reason;
    let rating = '';
    if (ratings && before) {
      const d = ratings[myIdx] - before[myIdx];
      rating = `<p class="rating-change">${L('Rating', 'Rating')}: <b>${ratings[myIdx]}</b> <span class="${d >= 0 ? 'green' : 'red'}">(${d >= 0 ? '+' : ''}${d})</span></p>`;
      if (session.user) session.user.rating = ratings[myIdx];
    }
    const title = { win: L('Kamu menang!', 'You won!'), loss: L(`${opp} menang`, `${opp} won`), draw: L('Remis', 'Draw'), aborted: L('Dibatalkan', 'Aborted') }[outcome];
    talk(`<h3>${title}</h3><p class="muted">${why}</p>${rating}
      <div class="row">${outcome !== 'aborted' ? `<button class="btn primary" data-rematch>${L('Main lagi', 'Rematch')}</button>` : ''}<button class="btn" data-lobby>${L('Lawan baru', 'New opponent')}</button></div>`,
    outcome === 'win' ? 'wow' : outcome === 'loss' ? 'sad' : 'think');
    coachEl.querySelector('[data-rematch]')?.addEventListener('click', (e) => { rematchAsked = true; conn.send({ t: 'rematch' }); e.currentTarget.disabled = true; e.currentTarget.textContent = L(`Nunggu ${opp}…`, `Waiting for ${opp}…`); });
    coachEl.querySelector('[data-lobby]').onclick = toLobby;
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
      if (m.t === 'move') {
        if (m.ply > board.chess.history().length) {
          board.move(m.uci);
          if (board.chess.inCheck() && !board.chess.isCheckmate()) stamp(wrap, L('SKAK!', 'CHECK!'), 'bad', { hold: 450 });
          if (!board.chess.isGameOver()) { talk(L('Giliranmu.', 'Your move.')); board.playPremove(); }
        } else if (!board.chess.isGameOver()) talk(L(`Giliran <b>${opp}</b>.`, `<b>${opp}</b> to move.`), 'think');
        syncClock(m.clock, m.running);
      }
      if (m.t === 'end') { syncClock(m.clock, false); showEnd(m); }
      if (m.t === 'draw') drawOffered();
      if (m.t === 'declined') talk(L(`${opp} nolak remis. Lanjut!`, `${opp} declined. Play on!`), 'think');
      if (m.t === 'rematch' && !rematchAsked) { const b = coachEl.querySelector('[data-rematch]'); if (b) b.textContent = L(`${opp} ngajak main lagi. Gas?`, `${opp} wants a rematch. Go?`); }
      if (m.t === 'opp') $('.off').classList.toggle('hidden', m.online);
    },
    offline(down) { if (!gone && !over) talk(down ? L('Koneksi putus, nyambung lagi… Jam tetap jalan.', 'Connection lost, reconnecting… Your clock keeps running.') : L('Nyambung lagi.', 'Reconnected.'), down ? 'worried' : 'happy'); },
    destroy() { gone = true; clock.stop(); board.destroy(); },
  };
}
