// #/analysis/<fen>: a free board like lichess' analysis board. Both sides move, Stockfish shows its top lines.
// The FEN rides in the hash with '/' as '_' (the router splits on '/').
import { Chess } from 'chess.js';
import { Board, gameHtml, moveInputHtml, wireMoveInput } from './board.js';
import { analyse } from './engine.js';
import { winChance, sanOf } from './coach.js';
import { L } from './i18n.js';
import { icon } from './icons.js';

const LINES = 3;     // engine lines shown
const LINE_PLIES = 8; // moves shown per line
export const analysisHref = (fen) => `#/analysis/${encodeURIComponent(fen.replace(/\//g, '_'))}`;

const fenFromHash = (arg) => {
  if (!arg) return new Chess().fen();
  const fen = arg.replace(/_/g, '/'); // the router already decoded it
  try { return new Chess(fen).fen(); } catch { return null; }
};

/** Engine score (side to move) as text from White's side: +0.4, -1.2, #3, #-2. */
function scoreText(line, whiteToMove) {
  const sign = whiteToMove ? 1 : -1;
  if (line.mate != null) return `#${sign * line.mate}`;
  const cp = (sign * line.cp) / 100;
  return `${cp > 0 ? '+' : ''}${cp.toFixed(1)}`;
}

/** The engine's line in SAN, numbered from the position it starts in. */
function lineSan(fen, pv) {
  const c = new Chess(fen);
  let out = '';
  for (const uci of pv.slice(0, LINE_PLIES)) {
    const white = c.turn() === 'w';
    const san = sanOf(c.fen(), uci);
    if (!san) break;
    if (white) out += `${c.moveNumber()}. `;
    else if (!out) out += `${c.moveNumber()}... `;
    out += `${san} `;
    c.move(san);
  }
  return out.trim();
}

export function analysisScreen(app, arg) {
  const start = fenFromHash(arg);
  if (!start) {
    app.innerHTML = `<section class="page"><div class="empty"><p>${L('Posisi (FEN) di link itu nggak valid.', 'The position (FEN) in that link is not valid.')}</p>
      <a class="btn" href="#/analysis">${L('Buka papan kosong', 'Open the starting position')}</a></div></section>`;
    return null;
  }
  app.innerHTML = gameHtml({
    cls: 'an',
    ev: true,
    panel: `<div class="panel-head"><a href="#/review/new" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${L('Papan analisis', 'Analysis board')}</h2><span class="chip an-score">…</span></div>
      <ol class="an-lines" aria-live="polite"></ol>
      <div class="ctrl">
        <button data-c="first" title="${L('Awal', 'Start')}">${icon('first')}</button>
        <button data-c="prev" title="${L('Mundur', 'Back')}">${icon('prev')}</button>
        <button data-c="best" title="${L('Mainkan langkah terbaik', 'Play the best move')}">${icon('bulb')}</button>
        <button data-c="next" title="${L('Maju', 'Forward')}">${icon('next')}</button>
        <button data-c="last" title="${L('Akhir', 'End')}">${icon('last')}</button>
        <button data-c="flip" title="${L('Balik papan', 'Flip board')}">${icon('flip')}</button>
      </div>
      ${moveInputHtml()}
      <ol class="moves"></ol>
      <label class="field an-fen">FEN<span class="link-row"><input readonly><button class="btn" data-copy>${L('Salin', 'Copy')}</button></span></label>`,
  });
  const $ = (s) => app.querySelector(s);
  const board = new Board($('.board'), { fen: start, orientation: start.split(' ')[1] === 'b' ? 'black' : 'white' });
  board.setUser('both');
  wireMoveInput($('.kbd-move'), board);
  const line = [];  // SANs from the start position; going back and playing something else cuts the rest
  let ply = 0, best = null, gone = false, busy = false;

  function show(n) {
    ply = n;
    board.load(start);
    for (const san of line.slice(0, ply)) board.move(san, { quiet: true });
    draw();
    think();
  }

  function draw() {
    const c = new Chess(start);
    const firstBlack = c.turn() === 'b';
    const cell = (j) => (j < 0 ? '<span class="muted">…</span>' : j >= line.length ? '<span></span>' : `<span class="ply ${j === ply - 1 ? 'cur' : ''}" data-p="${j}">${line[j]}</span>`);
    let html = '';
    // with Black to move first the first row is "12... e5"
    for (let j = firstBlack ? -1 : 0, n = c.moveNumber(); j < line.length; j += 2, n++) html += `<li><span class="n">${n}.</span>${cell(j)}${cell(j + 1)}</li>`;
    const ol = $('.moves');
    ol.innerHTML = html;
    ol.querySelector('.cur')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('.an-fen input').value = board.chess.fen();
  }

  // one search at a time; when it lands on a position that's gone, search the new one
  let result = null; // { fen, lines } of the shown position
  async function think() {
    result = null;
    best = null;
    board.setLayer('eng', []);
    paint();
    if (busy || board.chess.isGameOver()) return;
    busy = true;
    const fen = board.chess.fen();
    const lines = await analyse(fen, { depth: 12, multipv: LINES });
    busy = false;
    if (gone) return;
    if (board.chess.fen() !== fen) return think();
    result = { fen, lines };
    best = lines[0]?.move || null;
    if (best) board.setLayer('eng', [{ orig: best.slice(0, 2), dest: best.slice(2, 4), brush: 'blue' }]);
    paint();
  }

  // the eval bar fills from the bottom, so it follows the board's orientation
  function paint() {
    const c = board.chess, bar = $('.evalbar div');
    const bottomWhite = board.orientation === 'white';
    if (c.isGameOver()) {
      const winner = c.isCheckmate() ? (c.turn() === 'w' ? 'black' : 'white') : null;
      $('.an-score').textContent = winner ? (winner === 'white' ? '1-0' : '0-1') : '½-½';
      $('.an-lines').innerHTML = `<li class="muted">${winner ? L('Skakmat.', 'Checkmate.') : L('Remis.', 'Draw.')}</li>`;
      bar.style.height = !winner ? '50%' : (winner === 'white') === bottomWhite ? '100%' : '0%';
      return;
    }
    if (!result) {
      $('.an-score').textContent = '…';
      $('.an-lines').innerHTML = `<li class="muted dots">${L('Stockfish lagi mikir', 'Stockfish is thinking')}</li>`;
      return;
    }
    const white = result.fen.split(' ')[1] === 'w';
    const top = result.lines[0];
    $('.an-score').textContent = top ? scoreText(top, white) : '';
    $('.an-lines').innerHTML = result.lines.map((x) => `<li><b>${scoreText(x, white)}</b> <span>${lineSan(result.fen, x.pv)}</span></li>`).join('');
    bar.style.height = `${50 + 50 * winChance((white === bottomWhite ? 1 : -1) * (top?.score ?? 0))}%`;
  }

  board.onMove = (mv) => {
    line.splice(ply, line.length - ply, mv.san);
    ply++;
    draw();
    think();
  };
  $('.ctrl').onclick = (e) => {
    const a = e.target.closest('[data-c]')?.dataset.c;
    if (a === 'first') show(0);
    if (a === 'prev' && ply > 0) show(ply - 1);
    if (a === 'next' && ply < line.length) show(ply + 1);
    if (a === 'last') show(line.length);
    if (a === 'flip') { board.cg.toggleOrientation(); board.drawShapes(); paint(); }
    if (a === 'best' && best) board.typed(best);
  };
  $('.moves').onclick = (e) => { const p = e.target.closest('[data-p]'); if (p) show(+p.dataset.p + 1); };
  $('[data-copy]').onclick = (e) => { e.preventDefault(); navigator.clipboard.writeText($('.an-fen input').value).then(() => { e.target.textContent = L('Tersalin', 'Copied'); }); };
  const onKey = (e) => {
    if (e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowLeft' && ply > 0) show(ply - 1);
    if (e.key === 'ArrowRight' && ply < line.length) show(ply + 1);
  };
  document.addEventListener('keydown', onKey);
  draw();
  think();
  return () => { gone = true; document.removeEventListener('keydown', onKey); board.destroy(); };
}
