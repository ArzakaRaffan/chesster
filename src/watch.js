// Archive: replay famous games, try your own moves (sandbox), reset, or continue vs any bot.
import { Chess } from 'chess.js';
import { Board, gameHtml } from './board.js';
import { ARCHIVE, plyOf } from './data/archive.js';
import { ALL, findBot, leaveRated } from './play.js';
import { store, save } from './store.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { avatar } from './avatars.js';
import { stamp, sfx } from './fx.js';
import { miniBoard, fenAfter } from './mini.js';

const nm = (p) => (typeof p === 'string' ? p : L(p));
const AV = [['Fischer', 'fischer'], ['Kasparov', 'kasparov'], ['Carlsen', 'carlsen'], ['Polgar', 'polgar'], ['Emanuel Lasker', 'lasker'],
  ['Capablanca', 'capablanca'], ['Alekhine', 'alekhine'], ['Botvinnik', 'botvinnik'], ['Tal', 'tal'], ['Karpov', 'karpov'], ['Kramnik', 'kramnik'],
  ['Menchik', 'menchik'], ['Hou Yifan', 'hou'], ['Morphy', 'morphy'], ['Steinitz', 'steinitz'], ['Euwe', 'euwe'], ['Smyslov', 'smyslov'],
  ['Petrosian', 'petrosian'], ['Spassky', 'spassky'], ['Anand', 'anand'], ['Ding', 'ding'], ['Gukesh', 'gukesh'], ['Ivanchuk', 'ivanchuk']];
const avFor = (name, side) => {
  const m = AV.find(([k]) => name.includes(k));
  if (m) return avatar(m[1]);
  const w = side === 'white';
  return `<span class="av gen" style="--av:${w ? '#f1ead8' : '#3a3448'};color:${w ? '#1d1726' : '#f1ead8'}">${icon('king')}</span>`;
};
const resultText = (r) => (r === '1-0' ? L('Putih menang', 'White wins') : r === '0-1' ? L('Hitam menang', 'Black wins') : L('Remis', 'Draw'));
const label = (i) => `${Math.floor(i / 2) + 1}${i % 2 ? '…' : '.'}`;

export function archiveScreen(app, id) {
  const g = ARCHIVE.find((a) => a.id === id);
  return g ? viewer(app, g) : list(app);
}

function list(app) {
  app.innerHTML = `<section class="page">
    <div class="page-head"><div class="grow"><p class="kicker">${L('Tonton ulang, coba langkahmu sendiri, lalu lanjutkan lawan bot', 'Replay, try your own moves, then play on vs a bot')}</p><h1>${L('Game Legendaris', 'Legendary Games')}</h1></div>
      <div class="tabs"><button class="on">${icon('history')}${L('Game legendaris', 'Legendary games')}</button><a class="tab-link" href="#/paper">${icon('paper')}${L('Koranmu', 'Your paper')}${store.clips?.length ? ` (${store.clips.length})` : ''}</a></div></div>
    <div class="grid fill scroll stagger archive-grid">${ARCHIVE.map((a, i) => `<a class="tile" href="#/archive/${a.id}" style="--i:${i}">
      <span class="thumb">${miniBoard(fenAfter(a.pgn), { orientation: a.result === '0-1' ? 'black' : 'white' })}</span>
      <div class="txt"><span class="year">${a.year}</span><h3>${nm(a.name)}</h3><p>${nm(a.white)} – ${nm(a.black)}</p><small>${nm(a.event)} · ${a.result}</small></div></a>`).join('')}</div>
  </section>`;
  return null;
}

export function viewer(app, g) {
  const c = new Chess();
  c.loadPgn(g.pgn);
  const line = c.history();
  const N = line.length;
  const notes = {};
  for (const n of g.notes) notes[plyOf(n[0])] = n;
  const white = nm(g.white), black = nm(g.black);

  app.innerHTML = gameHtml({
    top: '<div class="pbar p-top"></div>',
    bottom: '<div class="pbar p-bot"></div>',
    panel: `<div class="panel-head"><a href="${g.back || '#/archive'}" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${nm(g.name)}</h2><span class="year">${g.year}</span></div>
      <p class="muted small land-only">${nm(g.event)} · ${g.result}</p>
      <div class="coach"></div>
      <div class="sandbox hidden">${icon('sparkle')}<span>${L('Mode coba-coba', 'Sandbox mode')}</span><button class="btn" data-reset>${icon('reset')} ${L('Balik ke game', 'Back to game')}</button></div>
      <div class="ctrl">
        <button data-c="first" title="${L('Awal', 'Start')}">${icon('first')}</button>
        <button data-c="prev" title="${L('Mundur', 'Back')}">${icon('prev')}</button>
        <button data-c="play" title="Play">${icon('play')}</button>
        <button data-c="next" title="${L('Maju', 'Forward')}">${icon('next')}</button>
        <button data-c="last" title="${L('Akhir', 'End')}">${icon('last')}</button>
        <button data-c="flip" title="${L('Balik papan', 'Flip board')}">${icon('flip')}</button>
      </div>
      <input type="range" class="slider" min="0" max="${N}" value="0" aria-label="${L('Posisi', 'Position')}">
      <ol class="moves"></ol>
      <button class="btn gold" data-continue>${icon('continue')} ${L('Lanjutkan dari sini', 'Play on from here')}</button>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'));
  board.setUser('both');
  let ply = 0, sandbox = false, base = 0, timer = 0, said = '', gone = false;

  const drawBars = () => {
    const bar = (side) => `${avFor(side === 'white' ? white : black, side)}<span class="name">${side === 'white' ? white : black}</span><span class="right"><span class="chip">${side === 'white' ? L('Putih', 'White') : L('Hitam', 'Black')}</span></span>`;
    const o = board.orientation;
    $('.pbar.p-bot').innerHTML = bar(o);
    $('.pbar.p-top').innerHTML = bar(o === 'white' ? 'black' : 'white');
  };

  const talk = (key, html, mood) => { if (key !== said) { said = key; say(coachEl, html, mood); } };
  function showNote() {
    if (sandbox) return talk('sandbox', L('Bebas! Gerakin bidak dua sisi buat coba ide sendiri. Tekan <b>Balik ke game</b> kapan aja.', 'Free play! Move both sides to test your own ideas. Hit <b>Back to game</b> any time.'), 'think');
    const n = notes[ply - 1];
    if (n) { sfx('pop'); return talk(`n${ply}`, `<b>${label(ply - 1)} ${n[1]}</b> ${L(n[2], n[3])}`, 'wow'); }
    if (ply === N) return talk('end', `<b>${resultText(g.result)} (${g.result}).</b> ${L('Mau coba versimu sendiri? Mundur ke posisi mana aja, lalu tekan <b>Lanjutkan dari sini</b>.', 'Want your own version? Go back to any position and hit <b>Play on from here</b>.')}`, 'happy');
    talk('story', L(g.story), 'happy');
  }

  function update() {
    const h = board.chess.history();
    let html = '';
    for (let i = 0; i < h.length; i += 2) {
      const cell = (j) => (j < h.length ? `<span class="ply ${j === h.length - 1 ? 'cur' : ''} ${h[j].endsWith('#') ? 'mate-mv' : ''} ${j >= base && sandbox ? 'miss' : ''}" data-p="${j}">${h[j]}${notes[j] && !(sandbox && j >= base) ? '<i class="dot"></i>' : ''}</span>` : '<span></span>');
      html += `<li><span class="n">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}</li>`;
    }
    const ol = $('.moves');
    ol.innerHTML = html;
    ol.querySelector('.cur')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('.slider').value = sandbox ? base : ply;
    $('.sandbox').classList.toggle('hidden', !sandbox);
    $('[data-continue]').disabled = board.chess.isGameOver();
    $('[data-c=play]').innerHTML = icon(timer ? 'pause' : 'play');
    $('[data-c=play]').classList.toggle('on', !!timer);
    showNote();
  }

  const stop = () => { clearInterval(timer); timer = 0; };
  function goto(n) {
    sandbox = false;
    ply = Math.max(0, Math.min(N, n));
    board.setMoves(line.slice(0, ply));
    update();
  }
  function next() {
    if (sandbox) return goto(base);
    if (ply >= N) { stop(); return update(); }
    board.move(line[ply++]);
    if (ply === N) { stop(); setTimeout(() => !gone && stamp(board.wrap, g.result === '1/2-1/2' ? '½-½' : g.result, 'gold', { big: true }), board.chess.isCheckmate() ? 700 : 100); }
    update();
  }
  function prev() {
    if (sandbox) return goto(base);
    if (ply <= 0) return;
    board.undo(); ply--;
    update();
  }

  board.onMove = (mv) => {
    stop();
    if (!sandbox && mv.san === line[ply]) { ply++; update(); return; }
    if (!sandbox) { sandbox = true; base = ply; }
    update();
  };

  $('.ctrl').onclick = (e) => {
    const a = e.target.closest('button')?.dataset.c;
    if (!a) return;
    if (a !== 'play') stop();
    if (a === 'first') goto(0);
    if (a === 'last') goto(N);
    if (a === 'prev') prev();
    if (a === 'next') next();
    if (a === 'flip') { board.cg.toggleOrientation(); drawBars(); board.clearFx(); board.drawShapes(); }
    if (a === 'play') {
      if (timer) stop();
      else { if (ply >= N && !sandbox) goto(0); timer = setInterval(next, 1100); next(); }
      update();
    }
  };
  $('.slider').oninput = (e) => { stop(); goto(+e.target.value); };
  $('.moves').onclick = (e) => {
    const p = e.target.closest('[data-p]');
    if (!p) return;
    stop();
    const j = +p.dataset.p;
    if (sandbox && j >= base) { board.undo(board.chess.history().length - j - 1); update(); }
    else goto(j + 1);
  };
  $('[data-reset]').onclick = () => goto(base);
  $('[data-continue]').onclick = () => { stop(); continueSheet(); };

  function continueSheet() {
    let color = board.chess.turn() === 'w' ? 'white' : 'black';
    let sel = findBot(store.lastBot) || ALL[0];
    const pgn = board.chess.pgn();
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.innerHTML = `<div class="card">
      <div class="panel-head"><h2>${L('Lanjutkan dari sini', 'Play on from here')}</h2><button class="back" data-close aria-label="${L('Tutup', 'Close')}">${icon('x')}</button></div>
      <p class="muted small">${L('Posisi sekarang jadi awal game baru lawan bot pilihanmu (mode dibantu).', 'The current position starts a new game against a bot of your choice (assisted mode).')}</p>
      <div class="seg"><button data-v="white" class="${color === 'white' ? 'on' : ''}">${icon('king')}${L('Putih', 'White')}</button><button data-v="black" class="${color === 'black' ? 'on' : ''}">${icon('king', 'dark')}${L('Hitam', 'Black')}</button></div>
      <div class="pick">${ALL.map((b) => `<button data-id="${b.id}" class="${b === sel ? 'on' : ''}">${avatar(b.av)}<span>${b.name}</span><small class="muted">${b.elo}</small></button>`).join('')}</div>
      <button class="btn primary big shine" data-go>${icon('play')} ${L('Mulai', 'Start')}</button></div>`;
    app.append(sheet);
    sheet.onclick = (e) => {
      if (e.target === sheet || e.target.closest('[data-close]')) return sheet.remove();
      const v = e.target.closest('.seg button');
      if (v) { color = v.dataset.v; sheet.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === v)); }
      const b = e.target.closest('.pick button');
      if (b) { sel = findBot(b.dataset.id); sfx('pop'); sheet.querySelectorAll('.pick button').forEach((x) => x.classList.toggle('on', x === b)); }
      if (e.target.closest('[data-go]')) {
        const startPly = board.chess.history().length;
        leaveRated().then((go) => {
          if (!go) return;
          store.lastBot = sel.id;
          store.current = { bot: sel.id, color, assisted: true, pgn, fromArchive: g.id, startPly };
          save();
          location.hash = '#/play/game';
        });
      }
    };
  }

  const onKey = (e) => {
    if (e.target.closest?.('input')) return;
    if (e.key === 'ArrowRight') { stop(); next(); }
    if (e.key === 'ArrowLeft') { stop(); prev(); }
    if (e.key === 'Home') { stop(); goto(0); }
    if (e.key === 'End') { stop(); goto(N); }
  };
  document.addEventListener('keydown', onKey);
  drawBars();
  update();
  return () => { gone = true; stop(); document.removeEventListener('keydown', onKey); board.destroy(); };
}
