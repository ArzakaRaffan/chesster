// Small printed chess diagrams for tiles and cards (static HTML, reuses chessground's piece art).
import { Chess } from 'chess.js';

const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const cache = new Map();

/** Position after a list of SAN moves (string 'e4 e5 Nf3' or array), or after a PGN. Cached. */
export function fenAfter(moves) {
  const key = Array.isArray(moves) ? moves.join(' ') : moves;
  if (cache.has(key)) return cache.get(key);
  const c = new Chess();
  try {
    if (/\d\./.test(key)) c.loadPgn(key);
    else for (const m of key.split(/\s+/).filter(Boolean)) c.move(m);
  } catch { /* keep whatever was legal */ }
  cache.set(key, c.fen());
  return c.fen();
}

/** Diagram markup. Pieces drop in one by one when the tile enters (see .mini in style.css). */
export function miniBoard(fen, { orientation = 'white', mark = [] } = {}) {
  const rows = fen.split(' ')[0].split('/');
  const flip = orientation === 'black';
  let pieces = '', n = 0;
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { f += +ch; continue; }
      const x = flip ? 7 - f : f, y = flip ? 7 - r : r;
      pieces += `<piece class="${ch === ch.toUpperCase() ? 'white' : 'black'} ${NAME[ch.toLowerCase()]}" style="left:${x * 12.5}%;top:${y * 12.5}%;--n:${n++}"></piece>`;
      f++;
    }
  });
  const sq = (s) => { const f = s.charCodeAt(0) - 97, r = 8 - s[1]; return [flip ? 7 - f : f, flip ? 7 - r : r]; };
  const marks = mark.map((s) => { const [x, y] = sq(s); return `<i style="left:${x * 12.5}%;top:${y * 12.5}%"></i>`; }).join('');
  return `<div class="mini cg-wrap" aria-hidden="true"><div class="mini-sq">${marks}</div>${pieces}</div>`;
}
