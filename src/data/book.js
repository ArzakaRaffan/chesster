// Opening book: named lines (like chess.com's opening explorer labels) + every trainer/legend line.
// A move is "book" when the position after it appears in any of these lines (transpositions count).
import { Chess } from 'chess.js';
import { OPENINGS, MASTER_GAMES } from './content.js';
import { LEGENDS } from './legends.js';
import { DEEP_LINES } from './openings.js';

export const NAMED = [
  ['e4', "King's Pawn Opening"], ['d4', "Queen's Pawn Opening"], ['c4', 'English Opening'], ['Nf3', 'Réti Opening'], ['e3', "Van 't Kruijs Opening"],
  ['e4 e5', 'Open Game'], ['e4 e5 Nf3 Nc6', "King's Knight Opening"],
  ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'], ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Giuoco Piano'], ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Two Knights Defense'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'Evans Gambit'], ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3', 'Giuoco Piano: Main Line'],
  ['e4 e5 Nf3 Nc6 Bb5', 'Ruy López'], ['e4 e5 Nf3 Nc6 Bb5 a6', 'Ruy López: Morphy Defense'], ['e4 e5 Nf3 Nc6 Bb5 Nf6', 'Ruy López: Berlin Defense'],
  ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'], ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Four Knights Game'],
  ['e4 e5 Nf3 d6', 'Philidor Defense'], ['e4 e5 Nf3 Nf6', 'Petrov Defense'], ['e4 e5 Nf3 Nf6 Nxe5 Nc6', 'Stafford Gambit'],
  ['e4 e5 f4', "King's Gambit"], ['e4 e5 f4 exf4', "King's Gambit Accepted"], ['e4 e5 Nc3', 'Vienna Game'], ['e4 e5 Bc4', "Bishop's Opening"],
  ['e4 e5 Qh5', 'Wayward Queen Attack'], ['e4 e5 Bc4 Nc6 Qh5', 'Wayward Queen Attack'],
  ['e4 c5', 'Sicilian Defense'], ['e4 c5 Nf3 d6', 'Sicilian Defense'], ['e4 c5 Nf3 Nc6', 'Sicilian Defense'], ['e4 c5 Nf3 e6', 'Sicilian Defense'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'Sicilian: Open'], ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Sicilian: Najdorf'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Sicilian: Dragon'], ['e4 c5 Nc3', 'Sicilian: Closed'], ['e4 c5 c3', 'Sicilian: Alapin'],
  ['e4 e6', 'French Defense'], ['e4 e6 d4 d5', 'French Defense'], ['e4 e6 d4 d5 e5', 'French: Advance'], ['e4 e6 d4 d5 Nc3', 'French: Paulsen'],
  ['e4 c6', 'Caro-Kann Defense'], ['e4 c6 d4 d5', 'Caro-Kann Defense'], ['e4 c6 d4 d5 e5', 'Caro-Kann: Advance'], ['e4 c6 d4 d5 Nc3 dxe4 Nxe4', 'Caro-Kann: Main Line'],
  ['e4 d5', 'Scandinavian Defense'], ['e4 d5 exd5 Qxd5', 'Scandinavian Defense'], ['e4 d5 exd5 Qxd5 Nc3 Qa5', 'Scandinavian: Main Line'],
  ['e4 Nf6', 'Alekhine Defense'], ['e4 d6', 'Pirc Defense'], ['e4 g6', 'Modern Defense'], ['e4 Nc6', 'Nimzowitsch Defense'],
  ['d4 d5', "Queen's Pawn Game"], ['d4 d5 c4', "Queen's Gambit"], ['d4 d5 c4 e6', "Queen's Gambit Declined"], ['d4 d5 c4 dxc4', "Queen's Gambit Accepted"],
  ['d4 d5 c4 c6', 'Slav Defense'], ['d4 d5 c4 e5', 'Albin Countergambit'],
  ['d4 d5 Bf4', 'London System'], ['d4 Nf6 Bf4', 'London System'], ['d4 d5 Nf3 Nf6 Bf4', 'London System'], ['d4 Nf6 Nf3 d5 Bf4', 'London System'],
  ['d4 Nf6', 'Indian Defense'], ['d4 Nf6 c4', 'Indian Defense'], ['d4 Nf6 c4 g6 Nc3 Bg7', "King's Indian Defense"], ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6', "King's Indian Defense"],
  ['d4 Nf6 c4 g6 Nc3 d5', 'Grünfeld Defense'], ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzo-Indian Defense'], ['d4 Nf6 c4 e6 Nf3 b6', "Queen's Indian Defense"],
  ['d4 Nf6 c4 c5', 'Benoni Defense'], ['d4 f5', 'Dutch Defense'], ['d4 e6', 'Horwitz Defense'],
  ['c4 e5', 'English: Reversed Sicilian'], ['c4 Nf6', 'English: Anglo-Indian'], ['c4 c5', 'English: Symmetrical'],
  ['Nf3 d5', 'Réti Opening'], ['Nf3 Nf6', 'Réti Opening'], ['Nf3 d5 g3', "King's Indian Attack"],
];

const key = (fen) => fen.split(' ').slice(0, 4).join(' ');
let KEYS = null; // position key -> opening name ('' = book but unnamed)

function build() {
  if (KEYS) return;
  KEYS = new Map();
  const walk = (sans, name = '', max = 99) => {
    const c = new Chess();
    for (const s of sans.slice(0, max)) {
      try { c.move(s); } catch { return; }
      const k = key(c.fen());
      if (!KEYS.has(k)) KEYS.set(k, '');
    }
    if (name) KEYS.set(key(c.fen()), name);
  };
  for (const [line, name] of NAMED) walk(line.split(' '), name);
  for (const o of [...OPENINGS, ...DEEP_LINES.filter((l) => l.kind !== 'trap')]) walk(o.moves.map((m) => m[0]), '', 16);
  for (const g of MASTER_GAMES) walk(g.moves.map((m) => m[0]), '', 10);
  for (const l of LEGENDS) for (const line of l.book || []) walk(line.split(' '));
}

/** Is the position after a move (its FEN) known opening theory? */
export function isBook(fen) { build(); return KEYS.has(key(fen)); }

/** Name of the deepest named opening reached in this game, or ''. */
export function openingName(chess) {
  build();
  let name = '';
  const h = chess.history({ verbose: true });
  for (let i = 0; i < Math.min(h.length, 24); i++) {
    const n = KEYS.get(key(h[i].after));
    if (n === undefined) break;
    if (n) name = n;
  }
  return name;
}
