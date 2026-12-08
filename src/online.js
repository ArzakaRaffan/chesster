// Play a friend: no accounts. The host opens an invite link, the friend opens it, and moves go
// browser-to-browser over WebRTC (PeerJS; its free public server is only used to find each other).
import Peer from 'peerjs';
import { Board, gameHtml } from './board.js';
import { say } from './mascot.js';
import { store, save } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { youAvatar } from './avatars.js';
import { stamp, confetti, sfx } from './fx.js';
import { makeClock, tcOf, tcPicker, tcLabel, DEFAULT_TC } from './clock.js';
import { VALUE } from './coach.js';

const PREFIX = 'chesster-';
// Signaling server: PeerJS's free public one unless VITE_PEER_HOST is set at build time (see README, "Deploy").
const env = import.meta.env;
const PEER_OPTS = env.VITE_PEER_HOST
  ? { host: env.VITE_PEER_HOST, port: +(env.VITE_PEER_PORT || 443), path: env.VITE_PEER_PATH || '/', secure: (env.VITE_PEER_PORT || '443') === '443' }
  : {};
const esc = (s) => String(s).slice(0, 20).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const myName = () => store.name || L('Pemain', 'Player');
const sideName = (c) => (c === 'white' ? L('putih', 'White') : L('hitam', 'Black'));

/** #/online (make an invite) and #/online/<code> (join one). */
export function onlineScreen(app, code) {
  let peer = null, stopGame = null;
  const cleanup = () => { stopGame?.(); peer?.destroy(); };
  if (code) join(app, code, (p) => (peer = p), (s) => (stopGame = s));
  else lobby(app, (p) => (peer = p), (s) => (stopGame = s));
  return cleanup;
}

const nameField = () => `<label class="field"><span>${L('Namamu', 'Your name')}</span><input data-name maxlength="20" value="${esc(store.name || '')}" placeholder="${L('Pemain', 'Player')}"></label>`;
const wireName = (root) => { const i = root.querySelector('[data-name]'); if (i) i.oninput = () => { store.name = i.value.trim(); save(); }; };

function errorText(e) {
  if (e?.type === 'peer-unavailable') return L('Undangannya udah nggak aktif. Minta temanmu bikin link baru (halaman dia harus tetap terbuka).', 'That invite is no longer open. Ask your friend for a new link (their page must stay open).');
  if (e?.type === 'browser-incompatible') return L('Browser ini nggak mendukung main online.', 'This browser does not support online play.');
  return L('Nggak bisa nyambung. Cek internetmu, lalu coba lagi.', "Couldn't connect. Check your internet and try again.");
}

function lobby(app, setPeer, setGame) {
  let tc = store.lastTc ?? DEFAULT_TC, color = 'random';
  app.innerHTML = `<section class="page online">
    <div class="page-head"><a href="#/play" class="back">${icon('left')}</a><div class="grow"><p class="kicker">${L('Tanpa akun', 'No account needed')}</p><h1>${L('Lawan teman', 'Play a friend')}</h1></div></div>
    <div class="invite-box">
      <p class="lede">${L('Bikin link, kirim ke temanmu, lalu main. Biarkan halaman ini terbuka sampai dia masuk.', 'Make a link, send it to your friend, and play. Keep this page open until they join.')}</p>
      ${nameField()}
      <p class="muted small">${L('Waktu', 'Time')}</p>${tcPicker(tc)}
      <p class="muted small">${L('Kamu pegang', 'You play')}</p>
      <div class="seg" data-k="color"><button data-v="white">${icon('king')}${L('Putih', 'White')}</button><button data-v="black">${icon('king', 'dark')}${L('Hitam', 'Black')}</button><button data-v="random" class="on">${icon('dice')}${L('Acak', 'Random')}</button></div>
      <button class="btn primary big" data-make>${icon('play')} ${L('Buat link undangan', 'Create invite link')}</button>
      <div class="invite"></div>
    </div></section>`;
  wireName(app);
  const box = app.querySelector('.invite');
  app.querySelector('.invite-box').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const seg = b.closest('.seg');
    if (seg) {
      seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      if (seg.dataset.k === 'tc') tc = b.dataset.v; else color = b.dataset.v;
      return;
    }
    if (b.dataset.make === undefined) return;
    b.disabled = true;
    app.querySelectorAll('.seg button, [data-name]').forEach((x) => (x.disabled = true));
    store.lastTc = tc; save();
    const mine = color === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : color;
    const peer = new Peer(PREFIX + Math.random().toString(36).slice(2, 10), PEER_OPTS);
    setPeer(peer);
    box.innerHTML = `<p class="muted"><span class="dots">${L('Menyiapkan link', 'Preparing link')}</span></p>`;
    peer.on('open', (id) => {
      const link = `${location.origin}${location.pathname}#/online/${id.slice(PREFIX.length)}`;
      box.innerHTML = `<div class="link-row"><input readonly value="${link}"><button class="btn" data-copy>${icon('check')} ${L('Salin', 'Copy')}</button>${navigator.share ? `<button class="btn" data-share>${L('Kirim', 'Share')}</button>` : ''}</div>
        <p class="waiting"><span class="dots">${L('Nunggu temanmu masuk', 'Waiting for your friend')}</span> · ${tcLabel(tcOf(tc))}</p>`;
      box.querySelector('[data-copy]').onclick = (ev) => {
        box.querySelector('input').select();
        if (navigator.clipboard) navigator.clipboard.writeText(link); else document.execCommand('copy'); // clipboard API needs https
        ev.currentTarget.lastChild.textContent = ` ${L('Tersalin', 'Copied')}`;
      };
      box.querySelector('[data-share]')?.addEventListener('click', () => navigator.share({ title: 'Chesster', text: L('Main catur bareng yuk!', "Let's play chess!"), url: link }).catch(() => {}));
    });
    peer.on('connection', (conn) => {
      if (peer.taken) { conn.on('open', () => conn.close()); return; } // one friend per invite
      peer.taken = true;
      conn.on('open', () => {
        conn.send({ t: 'hello', color: mine === 'white' ? 'black' : 'white', tc, name: myName() });
        conn.once('data', (m) => setGame(mountOnline(app, conn, { color: mine, tc, opp: m?.name })));
      });
    });
    peer.on('error', (err) => { box.innerHTML = `<p class="bad-note">${errorText(err)}</p>`; b.disabled = false; });
  };
}

function join(app, code, setPeer, setGame) {
  app.innerHTML = `<section class="page online"><div class="page-head"><a href="#/play" class="back">${icon('left')}</a><h1 class="grow">${L('Diajak main', "You're invited")}</h1></div>
    <div class="invite-box">${nameField()}<button class="btn primary big" data-join>${icon('play')} ${L('Masuk', 'Join')}</button><div class="invite"></div></div></section>`;
  wireName(app);
  const box = app.querySelector('.invite');
  app.querySelector('[data-join]').onclick = (e) => {
    e.currentTarget.disabled = true;
    box.innerHTML = `<p class="muted"><span class="dots">${L('Nyambung ke temanmu', 'Connecting to your friend')}</span></p>`;
    const peer = new Peer(PEER_OPTS);
    setPeer(peer);
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true });
      conn.once('data', (m) => {
        if (m?.t !== 'hello' || !['white', 'black'].includes(m.color)) return;
        conn.send({ t: 'hi', name: myName() });
        setGame(mountOnline(app, conn, { color: m.color, tc: m.tc, opp: m.name }));
      });
    });
    peer.on('error', (err) => { box.innerHTML = `<p class="bad-note">${errorText(err)}</p>`; app.querySelector('[data-join]').disabled = false; });
  };
}

/** The game itself. Both sides run the rules locally; messages: move, resign, draw?, draw!, flag, rematch?, rematch!. */
function mountOnline(app, conn, { color, tc: tcId, opp: raw }) {
  const opp = esc(raw || L('Teman', 'Friend'));
  const tc = tcOf(tcId);
  const timed = !!tc?.base;
  const me = color[0], myIdx = me === 'w' ? 0 : 1, oppIdx = 1 - myIdx;
  app.innerHTML = gameHtml({
    top: `<div class="pbar opp"><span class="av-dot">${opp[0].toUpperCase()}</span><span class="name">${opp}</span><span class="mat"></span><span class="right"></span>${timed ? '<span class="clock"></span>' : ''}</div>`,
    bottom: `<div class="pbar me">${youAvatar()}<span class="name">${esc(myName())}</span><span class="mat"></span><span class="right"></span>${timed ? '<span class="clock"></span>' : ''}</div>`,
    panel: `<div class="panel-head"><h2>${L('Lawan teman', 'Friend game')}</h2><span class="chip">${tcLabel(tc)}</span></div>
      <div class="coach"></div>
      <div class="tools"><button data-a="draw">${icon('buoy')}<span>${L('Tawar remis', 'Offer draw')}</span></button><button data-a="resign">${icon('flag')}<span>${L('Nyerah', 'Resign')}</span></button></div>
      <ol class="moves"></ol>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const talk = (html, mood = 'happy') => say(coachEl, html, mood);
  const board = new Board($('.board'), { orientation: color, premove: true });
  const wrap = board.wrap;
  let over = false, gone = false, wantRematch = false;
  const send = (m) => { try { conn.send(m); } catch { /* closed: handled by the close event */ } };

  const clock = timed ? makeClock(tc, myIdx ? [$('.opp .clock'), $('.me .clock')] : [$('.me .clock'), $('.opp .clock')], (i) => {
    if (i === myIdx) { send({ t: 'flag' }); finish('loss', L('Waktumu habis', 'You ran out of time')); }
    // their clock hit zero here; give their move a moment to arrive before calling it
    else setTimeout(() => { if (!over && clock.times()[oppIdx] <= 0) { send({ t: 'flag-claim' }); finish('win', L(`Waktu ${opp} habis`, `${opp} ran out of time`)); } }, 2500);
  }) : null;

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
  }
  board.onSync = render;

  function checkEnd() {
    const c = board.chess;
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) finish(c.turn() === me ? 'loss' : 'win', L('Skakmat', 'Checkmate'));
    else finish('draw', c.isStalemate() ? L('Pat', 'Stalemate') : c.isThreefoldRepetition() ? L('Posisi berulang 3 kali', 'Threefold repetition') : c.isInsufficientMaterial() ? L('Bidak nggak cukup buat mat', 'Insufficient material') : L('Aturan 50 langkah', '50-move rule'));
    return true;
  }

  function finish(result, why) {
    if (over) return;
    over = true;
    clock?.stop();
    board.setUser(null);
    const mate = board.chess.isCheckmate();
    setTimeout(() => {
      if (gone) return;
      if (result === 'win') { stamp(wrap, mate ? L('SKAKMAT #', 'CHECKMATE #') : L('MENANG!', 'YOU WIN!'), 'mate', { big: true, hold: 1500 }); confetti(); sfx('win'); }
      else if (result === 'loss') { stamp(wrap, L('KALAH', 'LOST'), 'bad', { big: true, hold: 1200 }); sfx('lose'); }
      else stamp(wrap, L('REMIS', 'DRAW'), 'info', { big: true, hold: 1200 });
    }, mate ? 500 : 0);
    const title = { win: L('Kamu menang!', 'You won!'), loss: L(`${opp} menang`, `${opp} won`), draw: L('Remis', 'Draw') }[result];
    talk(`<h3>${title}</h3><p class="muted">${why}</p><div class="row"><button class="btn primary" data-rematch>${L('Main lagi (ganti warna)', 'Rematch (swap colours)')}</button><a class="btn" href="#/online">${L('Undangan baru', 'New invite')}</a></div>`, result === 'win' ? 'wow' : result === 'loss' ? 'sad' : 'think');
    wireRematch();
    render();
  }

  function wireRematch() {
    const b = coachEl.querySelector('[data-rematch]');
    if (b) b.onclick = () => {
      if (wantRematch === 'them') { send({ t: 'rematch!' }); return restart(); }
      wantRematch = 'me';
      send({ t: 'rematch?' });
      b.disabled = true;
      b.textContent = L(`Nunggu ${opp}…`, `Waiting for ${opp}…`);
    };
  }
  function restart() {
    gone = true;
    clock?.stop();
    board.destroy();
    unhook();
    stop = mountOnline(app, conn, { color: color === 'white' ? 'black' : 'white', tc: tcId, opp: raw });
  }

  board.onMove = (mv) => {
    if (over) return;
    clock?.press(myIdx);
    send({ t: 'move', uci: mv.from + mv.to + (mv.promotion || ''), ms: clock?.times()[myIdx] });
    if (board.chess.inCheck() && !board.chess.isCheckmate()) stamp(wrap, L('SKAK!', 'CHECK!'), 'info', { hold: 450 });
    if (!checkEnd()) talk(L(`Giliran <b>${opp}</b>.`, `<b>${opp}</b> to move.`), 'think');
  };

  function onData(m) {
    if (gone || !m) return;
    if (m.t === 'move' && !over) {
      const mv = board.move(m.uci);
      if (!mv) return;
      if (clock) { clock.press(oppIdx); if (Number.isFinite(m.ms)) clock.set(oppIdx, m.ms); }
      if (board.chess.inCheck() && !board.chess.isCheckmate()) stamp(wrap, L('SKAK!', 'CHECK!'), 'bad', { hold: 450 });
      if (!checkEnd()) { talk(L('Giliranmu.', 'Your move.')); board.playPremove(); }
    } else if (m.t === 'resign') finish('win', L(`${opp} menyerah`, `${opp} resigned`));
    else if (m.t === 'flag') finish('win', L(`Waktu ${opp} habis`, `${opp} ran out of time`));
    else if (m.t === 'flag-claim') finish('loss', L('Waktumu habis', 'You ran out of time'));
    else if (m.t === 'draw?' && !over) {
      talk(`${L(`<b>${opp}</b> nawarin remis.`, `<b>${opp}</b> offers a draw.`)}<div class="row"><button class="btn primary" data-d="1">${L('Terima', 'Accept')}</button><button class="btn" data-d="0">${L('Tolak', 'Decline')}</button></div>`, 'think');
      coachEl.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => {
        if (b.dataset.d === '1') { send({ t: 'draw!' }); finish('draw', L('Remis disepakati', 'Draw agreed')); }
        else { send({ t: 'draw-no' }); talk(L('Lanjut main.', 'Play on.')); }
      }));
    } else if (m.t === 'draw!') finish('draw', L('Remis disepakati', 'Draw agreed'));
    else if (m.t === 'draw-no') talk(L(`${opp} nolak remis. Lanjut!`, `${opp} declined. Play on!`), 'think');
    else if (m.t === 'rematch?') {
      if (wantRematch === 'me') { send({ t: 'rematch!' }); return restart(); }
      wantRematch = 'them';
      const b = coachEl.querySelector('[data-rematch]');
      if (b) b.textContent = L(`${opp} ngajak main lagi. Gas?`, `${opp} wants a rematch. Go?`);
    } else if (m.t === 'rematch!') restart();
  }
  let closed = false;
  function onClose() {
    if (gone || closed) return;
    closed = true;
    clearInterval(beat);
    if (!over) { over = true; clock?.stop(); board.setUser(null); render(); }
    talk(`${L(`Koneksi ke <b>${opp}</b> putus.`, `Lost the connection to <b>${opp}</b>.`)}<div class="row"><a class="btn primary" href="#/online">${L('Bikin undangan baru', 'New invite')}</a></div>`, 'sad');
  }
  // WebRTC is slow to notice a closed tab, so keep a heartbeat and say bye on unload
  let seen = performance.now();
  const beat = setInterval(() => { send({ t: 'ping' }); if (performance.now() - seen > 10000) onClose(); }, 2000);
  const bye = () => send({ t: 'bye' });
  window.addEventListener('pagehide', bye);
  const onAny = (m) => { seen = performance.now(); if (m?.t === 'bye') onClose(); };
  conn.on('data', onAny);
  conn.on('data', onData);
  conn.on('close', onClose);
  const unhook = () => { clearInterval(beat); window.removeEventListener('pagehide', bye); conn.off('data', onAny); conn.off('data', onData); conn.off('close', onClose); };

  board.setUser(color);
  talk(color === 'white'
    ? L(`Kamu <b>${sideName(color)}</b>, jalan duluan. Lawan: <b>${opp}</b>.`, `You have <b>${sideName(color)}</b> and move first. Opponent: <b>${opp}</b>.`)
    : L(`Kamu <b>${sideName(color)}</b>. Nunggu <b>${opp}</b> jalan dulu.`, `You have <b>${sideName(color)}</b>. Waiting for <b>${opp}</b> to move.`), 'happy');
  sfx('whoosh');
  render();

  app.querySelector('.tools').onclick = (ev) => {
    const a = ev.target.closest('button')?.dataset.a;
    if (!a || over) return;
    if (a === 'resign') { send({ t: 'resign' }); finish('loss', L('Kamu menyerah', 'You resigned')); }
    if (a === 'draw') { send({ t: 'draw?' }); talk(L('Tawaran remis terkirim.', 'Draw offer sent.'), 'think'); }
  };

  let stop = () => { bye(); gone = true; unhook(); clock?.stop(); board.destroy(); conn.close(); };
  return () => stop();
}
