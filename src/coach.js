// The "coach": turns engine numbers into plain-language feedback (ID/EN).
import { Chess } from 'chess.js';
import { L } from './i18n.js';
export const uciToMove = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAMES = {
  id: { p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'ratu', k: 'raja' },
  en: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' },
};
export const pname = (t) => L(NAMES)[t];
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
export const MARK = { best: '', good: '', inaccuracy: '?!', mistake: '?', blunder: '??' };
export const BADGE = { best: '★', good: '✓', inaccuracy: '?!', mistake: '?', blunder: '??', miss: '✗' };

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

/** Material balance (no kings) from `color`'s side. */
const balance = (chess, color) => {
  let d = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.type !== 'k') d += (p.color === color ? 1 : -1) * VALUE[p.type];
  return d;
};

/**
 * Play `uci` then the engine's reply line until the trades settle (two quiet plies in a row, at most 8)
 * and return those SANs plus the mover's net material change since fenBefore.
 */
export function lineAfter(fenBefore, uci, pv) {
  const g = new Chess(fenBefore);
  const me = g.turn();
  const start = balance(g, me);
  g.move(uciToMove(uci));
  const sans = [];
  let quiet = 0;
  for (const u of pv.slice(0, 8)) {
    const mv = g.move(uciToMove(u));
    sans.push(mv.san);
    quiet = mv.captured || mv.promotion || g.inCheck() ? 0 : quiet + 1;
    if (quiet === 2) break;
  }
  return { sans, net: balance(g, me) - start };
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
  let kind = null;
  if (opponentBlundered) parts.push(L('Lawan barusan blunder, tapi kamu nggak memanfaatkannya.', 'Your opponent just blundered, but you let it slide.'));

  const reply = after?.[0];
  if (reply) {
    const r = new Chess(game.fen()).move(uciToMove(reply.move));
    const line = reply.pv?.length ? lineAfter(fenBefore, uci, reply.pv) : null;
    const lost = line && line.net < 0 ? -line.net : 0;
    shapes.push({ orig: r.from, dest: r.to, brush: 'red' });
    kind = reply.mate > 0 ? 'mate' : r.captured && (lost || !line) ? 'capture' : 'reply';
    if (reply.mate > 0) {
      parts.push(L(`Rajamu jadi bahaya: lawan punya skakmat dalam ${reply.mate} langkah, mulai dari <b>${r.san}</b>.`,
        `Your king is in danger: they have mate in ${reply.mate}, starting with <b>${r.san}</b>.`));
    } else if (kind === 'capture') {
      const what = r.to === played.to
        ? L(`${pname(played.piece)} yang barusan kamu jalankan`, `the ${pname(played.piece)} you just moved`)
        : L(`${pname(r.captured)}mu di ${r.to}`, `your ${pname(r.captured)} on ${r.to}`);
      parts.push(L(`${cap(what)} bisa dimakan: <b>${r.san}</b>.`, `${cap(what)} can be taken: <b>${r.san}</b>.`));
    } else {
      const forked = bigTargets(new Chess(r.after), r.to, played.color);
      if (forked.length >= 2) {
        kind = 'fork';
        const list = forked.map((p) => `${pname(p.type)} (${p.square})`).join(L(' dan ', ' and '));
        parts.push(L(`Lawan bisa <b>FORK</b> lewat <b>${r.san}</b>: ${list} diserang sekaligus.`, `They can <b>FORK</b> with <b>${r.san}</b>, hitting your ${list} at once.`));
      } else {
        parts.push(L(`Balasan terkuat lawan: <b>${r.san}</b>.`, `Their best reply: <b>${r.san}</b>.`));
      }
    }
    // a trade that only looks fine: follow the line until the captures stop and count what's left
    if (lost && !reply.mate && line.sans.length > 1) {
      const seq = line.sans.slice(0, 5).join(' ');
      parts.push(L(`Lanjutannya <b>${seq}</b>, dan kamu rugi bahan senilai <b>${lost}</b> pion.`, `It goes <b>${seq}</b>, and you end up <b>${lost}</b> pawn${lost > 1 ? 's' : ''} of material down.`));
    }
  }

  const best = before[0];
  if (best.move !== uci) {
    const b = new Chess(fenBefore).move(uciToMove(best.move));
    if (best.mate > 0) parts.push(L(`Padahal kamu punya skakmat dalam ${best.mate}: <b>${b.san}</b>!`, `You had mate in ${best.mate}: <b>${b.san}</b>!`));
    else if (b.captured) parts.push(L(`Lebih bagus <b>${b.san}</b> (makan ${pname(b.captured)}).`, `Better was <b>${b.san}</b>, winning the ${pname(b.captured)}.`));
    else parts.push(L(`Lebih bagus <b>${b.san}</b>.`, `Better was <b>${b.san}</b>.`));
  }
  return { text: parts.join(' '), shapes, bestUci: best.move, kind };
}

/**
 * Why a (good) move works, in plain words + arrows: mate, check (direct/discovered/double), what it takes,
 * and which valuable pieces it now hits. Used to name the pattern after a puzzle or lesson step.
 */
export function motif(fenBefore, uci) {
  const g = new Chess(fenBefore);
  const mv = g.move(uciToMove(uci));
  const opp = mv.color === 'w' ? 'b' : 'w';
  const shapes = [{ orig: mv.from, dest: mv.to, brush: 'green' }];
  const san = `<b>${mv.san}</b>`;
  if (g.isCheckmate()) return { kind: 'mate', shapes, text: L(`${san} skakmat: raja lawan diskak dan nggak punya petak buat kabur.`, `${san} is mate: the king is in check with nowhere to go.`) };
  const kingSq = g.board().flat().find((p) => p?.type === 'k' && p.color === opp)?.square;
  const checkers = g.inCheck() ? g.attackers(kingSq, mv.color) : [];
  const direct = checkers.includes(mv.to);
  const targets = bigTargets(g, mv.to, opp).filter((p) => p.type !== 'k');
  targets.forEach((p) => shapes.push({ orig: mv.to, dest: p.square, brush: 'red' }));
  checkers.filter((s) => s !== mv.to).forEach((s) => shapes.push({ orig: s, dest: kingSq, brush: 'red' }));
  const list = targets.map((p) => L(`${pname(p.type)} ${p.square}`, `the ${pname(p.type)} on ${p.square}`)).join(L(' dan ', ' and '));
  const took = mv.captured ? L(` makan ${pname(mv.captured)},`, ` takes the ${pname(mv.captured)},`) : '';
  if (checkers.length > 1) return { kind: 'double', shapes, text: L(`${san}${took} <b>skak ganda</b>: dua bidak skak sekaligus, jadi raja wajib jalan.${list ? ` Lalu ${list} bisa dimakan.` : ''}`, `${san}${took} is a <b>double check</b>: two pieces give check, so the king must move.${list ? ` Then ${list} falls.` : ''}`) };
  if (checkers.length && !direct) return { kind: 'discovered', shapes, text: L(`${san}${took} membuka <b>skak terbuka</b> dari ${pname(g.get(checkers[0]).type)} ${checkers[0]}.${list ? ` Sementara lawan urus skak, ${list} diserang.` : ''}`, `${san}${took} uncovers a <b>discovered check</b> from the ${pname(g.get(checkers[0]).type)} on ${checkers[0]}.${list ? ` While they deal with it, ${list} is attacked.` : ''}`) };
  if (direct && targets.length) return { kind: 'fork', shapes, text: L(`${san}${took} <b>skak sambil nyerang</b> ${list}. Lawan wajib urus skak dulu, jadi itu lepas.`, `${san}${took} gives <b>check and attacks</b> ${list}. They must answer the check, so it falls.`) };
  if (targets.length >= 2) return { kind: 'fork', shapes, text: L(`${san}${took} <b>fork</b>: nyerang ${list} sekaligus. Lawan cuma bisa nyelamatin satu.`, `${san}${took} is a <b>fork</b>, hitting ${list} at once. They can only save one.`) };
  if (mv.captured) return { kind: 'capture', shapes, text: L(`${san} makan ${pname(mv.captured)}${targets.length ? `, sekalian nyerang ${list}` : ''}.`, `${san} wins the ${pname(mv.captured)}${targets.length ? ` and also hits ${list}` : ''}.`) };
  if (direct) return { kind: 'check', shapes, text: L(`${san} skak. Langkah paksa: lawan nggak punya waktu buat rencananya sendiri.`, `${san} is check. A forcing move: they get no time for their own plans.`) };
  if (targets.length) return { kind: 'threat', shapes, text: L(`${san} nyerang ${list}.`, `${san} attacks ${list}.`) };
  return { kind: 'quiet', shapes, text: L(`${san} langkah tenang tapi kuat: lihat lanjutannya untuk paham idenya.`, `${san} is a quiet but strong move: watch the follow-up to see the idea.`) };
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
  center: ['Langkah pertama paling enak biasanya rebut tengah: <b>e4/d4</b> kalau putih, <b>e5/d5</b> kalau hitam.', 'A good first move usually grabs the center: <b>e4/d4</b> as White, <b>e5/d5</b> as Black.'],
  queen: ['Ratu keluar terlalu cepat. Lawan bisa ngusir ratumu sambil ngembangin bidak, jadi kamu buang waktu. Keluarkan kuda dan gajah dulu.', 'Queen out too early. They can chase it while developing, and you lose time. Bring out knights and bishops first.'],
  rim: ['Kuda di pinggir papan itu lemah, cuma ngontrol sedikit petak. Taruh di tengah: c3/f3 (putih) atau c6/f6 (hitam).', '"A knight on the rim is dim." From the edge it controls few squares. Aim for c3/f3 or c6/f6.'],
  twice: ['Bidak yang sama jalan dua kali di pembukaan. Biasanya lebih baik keluarkan bidak lain dulu.', 'Same piece moved twice in the opening. Usually better to develop a new piece first.'],
  fpawn: ['Pion f itu tameng rajamu. Kalau didorong di awal, jalur ke raja jadi terbuka. Hati-hati!', 'Your f-pawn shields your king. Pushing it early opens lines toward your king. Careful!'],
  edge: ['Pion a/h di awal game jarang berguna. Fokus aja: rebut tengah, keluarkan bidak, rokade.', 'Edge pawns rarely help early on. Focus: center, develop, castle.'],
  castle: ['Udah langkah 10, rajamu masih di tengah. Rokade dulu biar raja aman dan benteng saling nyambung.', "Move 10 and your king's still in the middle. Castle to keep it safe and connect your rooks."],
};

/** One-time opening-principle tips. `seen` is a Set to avoid nagging. */
export function openingTip(chess, mv, seen) {
  const mine = chess.history({ verbose: true }).filter((m) => m.color === mv.color);
  const n = mine.length;
  if (n > 12) return null;
  const minorsHome = HOME[mv.color].filter((sq) => { const p = chess.get(sq); return p && p.color === mv.color && 'nb'.includes(p.type); }).length;
  const castled = mine.some((m) => m.san.startsWith('O-O'));
  const tip = (id) => (seen.has(id) ? null : (seen.add(id), L(...TIPS[id])));

  if (n === 1 && !['e4', 'd4', 'c4', 'Nf3', 'e5', 'd5', 'c5', 'e6', 'c6', 'Nf6', 'd6', 'g6'].includes(mv.san)) return tip('center');
  if (mv.piece === 'q' && n <= 5 && minorsHome >= 3 && !mv.captured) return tip('queen');
  if (mv.piece === 'n' && 'ah'.includes(mv.to[0])) return tip('rim');
  if (n >= 2 && n <= 8 && mv.piece !== 'p' && !mv.captured && !mv.san.includes('+') && mv.from === mine[n - 2].to && minorsHome >= 2) return tip('twice');
  if (mv.piece === 'p' && mv.from[0] === 'f' && n <= 8 && !castled) return tip('fpawn');
  if (mv.piece === 'p' && 'ah'.includes(mv.from[0]) && n <= 6) return tip('edge');
  if (n >= 10 && !castled && chess.get(mv.color === 'w' ? 'e1' : 'e8')?.type === 'k') return tip('castle');
  return null;
}
