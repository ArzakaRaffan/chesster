// The "coach": turns engine numbers into plain-language feedback (Bahasa Indonesia).
import { Chess } from 'chess.js';
export const uciToMove = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export const NAME = { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'ratu', k: 'raja' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Engine score (centipawns, side-to-move POV) -> winning chances in [-1, 1]. Same curve lichess uses. */
export const winChance = (score) => 2 / (1 + Math.exp(-0.00368208 * Math.max(-2000, Math.min(2000, score)))) - 1;

/** Drop in winning chances -> verdict. Thresholds follow lichess. */
export function classify(drop) {
  if (drop >= 0.3) return 'blunder';
  if (drop >= 0.2) return 'mistake';
  if (drop >= 0.1) return 'inaccuracy';
  return 'good';
}
export const LABEL = { best: 'Terbaik', good: 'Bagus', inaccuracy: 'Kurang akurat', mistake: 'Kesalahan', blunder: 'Blunder' };
export const MARK = { best: '', good: '', inaccuracy: '?!', mistake: '?', blunder: '??' };

export const sanOf = (fen, uci) => {
  try { return new Chess(fen).move(uciToMove(uci)).san; } catch { return uci; }
};

/** Pieces of `color` (by square) that `sq` attacks and are worth a knight or more (or the king). */
function bigTargets(chess, sq, color) {
  const opp = color === 'w' ? 'b' : 'w';
  const out = [];
  for (const row of chess.board()) for (const p of row) {
    if (p && p.color === color && VALUE[p.type] >= 3 && chess.attackers(p.square, opp).includes(sq)) out.push(p);
  }
  return out;
}

/**
 * Explain why `uci` (played from fenBefore) was bad.
 * before: engine lines at fenBefore (player to move); after: lines after the move (opponent to move).
 */
export function explain(fenBefore, uci, before, after, opponentBlundered = false) {
  const game = new Chess(fenBefore);
  const played = game.move(uciToMove(uci));
  const parts = [];
  const shapes = [];
  if (opponentBlundered) parts.push('Lawan barusan blunder, tapi kesempatannya terlewat.');

  const reply = after?.[0];
  if (reply) {
    const r = new Chess(game.fen()).move(uciToMove(reply.move));
    shapes.push({ orig: r.from, dest: r.to, brush: 'red' });
    if (reply.mate > 0) {
      parts.push(`Raja kamu jadi tidak aman: lawan punya skakmat dalam ${reply.mate} langkah, mulai dengan <b>${r.san}</b>.`);
    } else if (r.captured) {
      const what = r.to === played.to ? `${NAME[played.piece]} yang barusan kamu gerakkan` : `${NAME[r.captured]} kamu di ${r.to}`;
      parts.push(`${cap(what)} bisa dimakan: <b>${r.san}</b>.`);
    } else {
      const forked = bigTargets(new Chess(r.after), r.to, played.color);
      if (forked.length >= 2) {
        parts.push(`Lawan bisa <b>FORK</b> dengan <b>${r.san}</b>, menyerang ${forked.map((p) => `${NAME[p.type]} (${p.square})`).join(' & ')} sekaligus.`);
      } else {
        parts.push(`Balasan terkuat lawan: <b>${r.san}</b>.`);
      }
    }
  }

  const best = before[0];
  if (best.move !== uci) {
    const b = new Chess(fenBefore).move(uciToMove(best.move));
    if (best.mate > 0) parts.push(`Padahal kamu punya skakmat dalam ${best.mate}: <b>${b.san}</b>!`);
    else if (b.captured) parts.push(`Lebih baik: <b>${b.san}</b> (makan ${NAME[b.captured]}).`);
    else parts.push(`Lebih baik: <b>${b.san}</b>.`);
  }
  return { text: parts.join(' '), shapes, bestUci: best.move };
}

/** Squares of `color` pieces that are attacked and under-defended (the #1 reason games are lost under 1000). */
export function hanging(chess, color) {
  const opp = color === 'w' ? 'b' : 'w';
  const out = [];
  for (const row of chess.board()) for (const p of row) {
    if (!p || p.color !== color || p.type === 'k') continue;
    const att = chess.attackers(p.square, opp);
    if (!att.length) continue;
    const cheapest = Math.min(...att.map((s) => VALUE[chess.get(s).type]));
    if (!chess.attackers(p.square, color).length || cheapest < VALUE[p.type]) out.push(p.square);
  }
  return out;
}

const HOME = { w: ['b1', 'g1', 'c1', 'f1'], b: ['b8', 'g8', 'c8', 'f8'] };
const TIPS = {
  center: 'Langkah pertama terbaik biasanya merebut tengah: <b>e4/d4</b> (putih) atau <b>e5/d5</b> (hitam).',
  queen: 'Ratu keluar terlalu cepat. Lawan bisa mengusirnya sambil mengembangkan bidak (kamu rugi tempo). Kembangkan kuda & gajah dulu.',
  rim: '"Kuda di pinggir itu suram." Kuda di file a/h cuma mengontrol sedikit petak. Usahakan ke tengah (c3/f3/c6/f6).',
  twice: 'Bidak yang sama digerakkan dua kali di pembukaan. Biasanya lebih baik mengembangkan bidak lain dulu.',
  fpawn: 'Pion f melindungi rajamu. Mendorongnya di awal bikin diagonal ke raja terbuka. Hati-hati!',
  edge: 'Pion a/h di awal game jarang membantu. Fokus: tengah, kembangkan bidak, rokade.',
  castle: 'Sudah langkah 10 dan raja masih di tengah. Rokade untuk mengamankan raja & menghubungkan benteng.',
};

/** One-time opening-principle tips. `seen` is a Set to avoid nagging. */
export function openingTip(chess, mv, seen) {
  const mine = chess.history({ verbose: true }).filter((m) => m.color === mv.color);
  const n = mine.length;
  if (n > 12) return null;
  const minorsHome = HOME[mv.color].filter((sq) => { const p = chess.get(sq); return p && p.color === mv.color && 'nb'.includes(p.type); }).length;
  const castled = mine.some((m) => m.san.startsWith('O-O'));
  const tip = (id) => (seen.has(id) ? null : (seen.add(id), TIPS[id]));

  if (n === 1 && !['e4', 'd4', 'c4', 'Nf3', 'e5', 'd5', 'c5', 'e6', 'c6', 'Nf6', 'd6', 'g6'].includes(mv.san)) return tip('center');
  if (mv.piece === 'q' && n <= 5 && minorsHome >= 3 && !mv.captured) return tip('queen');
  if (mv.piece === 'n' && 'ah'.includes(mv.to[0])) return tip('rim');
  if (n >= 2 && n <= 8 && mv.piece !== 'p' && !mv.captured && !mv.san.includes('+') && mv.from === mine[n - 2].to && minorsHome >= 2) return tip('twice');
  if (mv.piece === 'p' && mv.from[0] === 'f' && n <= 8 && !castled) return tip('fpawn');
  if (mv.piece === 'p' && 'ah'.includes(mv.from[0]) && n <= 6) return tip('edge');
  if (n >= 10 && !castled && chess.get(mv.color === 'w' ? 'e1' : 'e8')?.type === 'k') return tip('castle');
  return null;
}
