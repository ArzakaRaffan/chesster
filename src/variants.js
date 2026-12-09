// Party variants on top of chessops (lichess's rules library). Pure JS, no DOM: the browser, the variant bot
// and the server all use this, so a move that is legal here is legal everywhere.
import { setupPosition } from 'chessops/variant';
import { Chess, normalizeMove } from 'chessops/chess';
import { SquareSet } from 'chessops/squareSet';
import { parseFen, makeFen } from 'chessops/fen';
import { parseUci, makeUci, makeSquare, squareRank } from 'chessops/util';
import { makeSanAndPlay } from 'chessops/san';
import { chessgroundDests, chessgroundMove } from 'chessops/compat';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * Fog of War: normal moves but no check at all (no pins, a king may step into attack and castle through it),
 * and taking the king wins, so even a lone king can still win. kingTaken survives clone(), so search and replays see the end.
 */
export class Fog extends Chess {
  kingAttackers() { return SquareSet.empty(); }
  hasInsufficientMaterial() { return false; }
  ctx() { return { ...super.ctx(), blockers: SquareSet.empty() }; }
  playCaptureAt(square, captured) {
    super.playCaptureAt(square, captured);
    if (captured.role === 'king') this.kingTaken = captured.color;
  }
  clone() { const pos = super.clone(); pos.kingTaken = this.kingTaken; return pos; }
  isVariantEnd() { return !!this.kingTaken; }
  variantOutcome() { return this.kingTaken ? { winner: this.kingTaken === 'white' ? 'black' : 'white' } : undefined; }
}

/** Squares `color` can see in Fog of War: its own pieces, everywhere they could move, and the square in front of each pawn. */
export function fogSquares(pos, color) {
  const p = pos.clone();
  if (p.turn !== color) { p.turn = color; p.epSquare = undefined; }
  let seen = p.board[color];
  for (const d of p.allDests().values()) seen = seen.union(d);
  for (const sq of p.board.pieces(color, 'pawn')) {
    const ahead = sq + (color === 'white' ? 8 : -8);
    if (ahead >= 0 && ahead < 64) seen = seen.with(ahead);
  }
  return seen;
}

/** What `color` knows: hidden pieces removed, the opponent's castling rights and the move counters wiped. */
export function fogView(pos, color) {
  const seen = fogSquares(pos, color);
  const view = pos.clone();
  view.kingTaken = undefined;
  for (const sq of pos.board.occupied.diff(seen)) view.board.take(sq);
  const setup = view.toSetup();
  setup.castlingRights = setup.castlingRights.intersect(SquareSet.backrank(color));
  setup.halfmoves = 0;
  return { fen: makeFen(setup), seen: [...seen].map(makeSquare) };
}

// rules: chessops rule set. how: rule lines. learn: what the variant trains. All text is { id, en }.
export const VARIANTS = [
  {
    id: 'threeCheck', rules: '3check', fen: `${START.split(' ').slice(0, 4).join(' ')} 3+3 0 1`, ic: 'bolt', c: 'var(--yellow)',
    name: { id: '3 Skak', en: 'Three-Check' },
    tag: { id: 'Skak 3 kali = menang', en: 'Check three times to win' },
    how: [
      { id: 'Aturan catur biasa, plus: siapa yang duluan ngasih <b>skak 3 kali</b> langsung menang.', en: 'Normal chess, plus: the first to give <b>three checks</b> wins.' },
      { id: 'Skakmat tetap menang juga.', en: 'Checkmate still wins too.' },
    ],
    learn: { id: 'Ngelatih mata buat nyari skak, dan sadar kapan rajamu kebuka.', en: 'Trains your eye for checks, and for when your own king is exposed.' },
  },
  {
    id: 'koth', rules: 'kingofthehill', fen: START, ic: 'crown', c: 'var(--orange)', hill: ['d4', 'e4', 'd5', 'e5'],
    name: { id: 'Raja Bukit', en: 'King of the Hill' },
    tag: { id: 'Bawa raja ke tengah', en: 'March your king to the middle' },
    how: [
      { id: 'Aturan catur biasa, plus: bawa <b>rajamu ke 4 petak tengah</b> (d4, e4, d5, e5) dan kamu menang.', en: 'Normal chess, plus: get <b>your king onto the four centre squares</b> (d4, e4, d5, e5) and you win.' },
      { id: 'Raja tetap nggak boleh jalan ke petak yang diserang.', en: 'Your king still cannot walk into check.' },
    ],
    learn: { id: 'Ngajarin kenapa petak tengah penting, dan kalau rajamu aktif di endgame.', en: 'Shows why the centre matters, and how an active king wins endgames.' },
  },
  {
    id: 'pawnWars', rules: 'chess', fen: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1', ic: 'pawn', c: 'var(--green)', promoteWins: true,
    name: { id: 'Perang Pion', en: 'Pawn Wars' },
    tag: { id: 'Pion pertama sampai ujung menang', en: 'First pawn to the end wins' },
    how: [
      { id: 'Cuma ada raja dan 8 pion. Pion pertama yang <b>sampai baris terakhir</b> langsung menang.', en: 'Only kings and eight pawns. The first pawn to <b>reach the last rank</b> wins.' },
      { id: 'Raja boleh bantu ngawal atau nahan pion lawan.', en: 'Kings can escort your pawns or stop theirs.' },
    ],
    learn: { id: 'Dasar endgame pion: pion bebas, mayoritas pion, dan raja yang ikut kerja.', en: 'Pawn endgame basics: passed pawns, majorities, and a working king.' },
  },
  {
    id: 'chess960', rules: 'chess', shuffle: true, ic: 'dice', c: 'var(--blue)',
    name: { id: 'Acak 960', en: 'Chess960' },
    tag: { id: 'Bidak belakang diacak', en: 'Shuffled back rank' },
    how: [
      { id: 'Bidak di baris belakang <b>diacak</b> (sama untuk dua pemain). Ada 960 kemungkinan posisi.', en: 'The back-rank pieces are <b>shuffled</b> (mirrored for both sides). There are 960 possible setups.' },
      { id: 'Rokade: geser raja ke bentengnya. Setelah rokade posisinya sama kayak catur biasa.', en: 'To castle, move your king onto its rook. You end up where normal castling puts you.' },
    ],
    learn: { id: 'Hafalan opening nggak kepake. Kamu harus mikir pakai prinsip: kembangin bidak, kuasai tengah, amankan raja.', en: 'Memorised openings are useless here. You play on principles: develop, take the centre, keep your king safe.' },
  },
  {
    id: 'crazyhouse', rules: 'crazyhouse', fen: `${START.split(' ')[0]}[] w KQkq - 0 1`, ic: 'sparkle', c: 'var(--pink)',
    name: { id: 'Titip Bidak', en: 'Crazyhouse' },
    tag: { id: 'Bidak yang dimakan jadi milikmu', en: 'Captured pieces join your army' },
    how: [
      { id: 'Bidak yang kamu makan masuk ke <b>kantongmu</b>.', en: 'Every piece you capture goes into <b>your pocket</b>.' },
      { id: 'Di giliranmu, kamu boleh <b>naruh bidak dari kantong</b> ke petak kosong mana aja, termasuk buat skak.', en: 'On your turn you may <b>drop a pocket piece</b> on any empty square, even to give check.' },
      { id: 'Pion nggak boleh ditaruh di baris 1 atau 8.', en: 'Pawns cannot be dropped on the first or last rank.' },
    ],
    learn: { id: 'Serangan ke raja jadi kerasa banget. Seru buat main bareng teman, nggak ada game yang membosankan.', en: 'King attacks everywhere. Great with friends: no game here is ever dull.' },
  },
  {
    id: 'atomic', rules: 'atomic', fen: START, ic: 'burst', c: 'var(--red)',
    name: { id: 'Atom', en: 'Atomic' },
    tag: { id: 'Tiap makan, meledak', en: 'Every capture explodes' },
    how: [
      { id: 'Tiap kali makan, <b>meledak</b>: bidak yang makan, yang dimakan, dan semua bidak (kecuali pion) di 8 petak sekitarnya hilang.', en: 'Every capture <b>explodes</b>: the capturer, the captured piece and every non-pawn around it vanish.' },
      { id: 'Ledakkan raja lawan = menang. Raja nggak boleh makan, dan dua raja yang nempel aman dari skak.', en: 'Blow up the enemy king to win. Kings cannot capture, and touching kings cannot check each other.' },
    ],
    learn: { id: 'Nyeleneh, tapi ngelatih ngitung: apa yang hilang kalau aku makan di sini?', en: 'Wild, but it trains counting: what disappears if I capture here?' },
  },
  {
    id: 'antichess', rules: 'antichess', fen: `${START.split(' ')[0]} w - - 0 1`, ic: 'reset', c: 'var(--purple)',
    name: { id: 'Catur Terbalik', en: 'Antichess' },
    tag: { id: 'Habiskan bidakmu duluan', en: 'Lose all your pieces first' },
    how: [
      { id: 'Kebalikan catur: yang <b>bidaknya habis duluan menang</b>.', en: 'Chess upside down: <b>run out of pieces first</b> and you win.' },
      { id: 'Kalau bisa makan, <b>wajib makan</b>. Raja cuma bidak biasa, nggak ada skak.', en: 'If you can capture, you <b>must</b>. The king is just a piece, there is no check.' },
      { id: 'Kalau nggak bisa jalan sama sekali, kamu juga menang.', en: 'If you have no legal move, you win too.' },
    ],
    learn: { id: 'Bikin otak kebalik dan ketawa. Diam-diam ngelatih ngelihat semua tangkapan di papan.', en: 'Flips your brain and makes you laugh. Secretly trains spotting every capture on the board.' },
  },
  {
    id: 'racingKings', rules: 'racingkings', fen: '8/8/8/8/8/8/krbnNBRK/qrbnNBRQ w - - 0 1', ic: 'checkered', c: 'var(--green)',
    name: { id: 'Balap Raja', en: 'Racing Kings' },
    tag: { id: 'Raja pertama ke baris 8', en: 'First king to rank 8' },
    how: [
      { id: 'Semua bidak mulai di bawah. Raja pertama yang sampai <b>baris 8</b> menang.', en: 'Everyone starts at the bottom. The first king to reach <b>rank 8</b> wins.' },
      { id: 'Dilarang ngasih skak sama sekali. Kalau raja putih sampai duluan, hitam masih dapat satu langkah buat nyusul (seri).', en: 'Giving check is not allowed at all. If White arrives first, Black gets one move to tie.' },
    ],
    learn: { id: 'Ngelatih ngatur jalur raja dan ngeblok petak pakai bidak lain.', en: 'Trains king routes and blocking squares with your other pieces.' },
  },
  {
    id: 'fog', rules: 'chess', fog: true, fen: START, ic: 'eye', c: 'var(--muted)',
    name: { id: 'Kabut Perang', en: 'Fog of War' },
    tag: { id: 'Cuma lihat yang bisa kamu jangkau', en: 'You only see what you can reach' },
    how: [
      { id: 'Kamu cuma bisa <b>lihat petak yang bisa dijangkau bidakmu</b>. Sisanya ketutup kabut, termasuk bidak lawan di sana.', en: 'You only <b>see the squares your pieces can reach</b>. The rest is fog, enemy pieces included.' },
      { id: '<b>Nggak ada skak.</b> Raja boleh jalan ke petak yang diserang, jadi bisa dimakan. <b>Makan raja lawan = menang.</b>', en: '<b>There is no check.</b> Kings may walk into attack and can be taken. <b>Take the enemy king to win.</b>' },
      { id: 'Main berdua di satu HP? Layar ditutup tiap ganti giliran, jadi jangan ngintip.', en: 'Two players on one phone? The screen covers up between turns, so no peeking.' },
    ],
    learn: { id: 'Ngelatih ngebayangin posisi lawan: kalau aku jadi dia, bidakku aku taruh di mana?', en: 'Trains picturing the other side: if I were them, where would my pieces be?' },
  },
  {
    id: 'horde', rules: 'horde', fen: 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1', ic: 'wall', c: 'var(--yellow)',
    name: { id: 'Gerombolan Pion', en: 'Horde' },
    tag: { id: '36 pion lawan pasukan lengkap', en: '36 pawns vs a full army' },
    how: [
      { id: 'Putih punya <b>36 pion</b> tanpa raja. Hitam pasukan biasa.', en: 'White has <b>36 pawns</b> and no king. Black has a normal army.' },
      { id: 'Putih menang kalau skakmat raja hitam. Hitam menang kalau semua pion putih habis.', en: 'White wins by mating Black. Black wins by eating every white pawn.' },
    ],
    learn: { id: 'Ngelatih struktur pion: rantai pion, celah, dan kapan nembus.', en: 'Trains pawn structure: chains, holes, and when to break through.' },
  },
];
export const VARIANT = Object.fromEntries(VARIANTS.map((v) => [v.id, v]));

/** Random Chess960 start: bishops on opposite colours, king between the rooks. Castling written as rook files. */
export function start960(rand = Math.random) {
  const rank = Array(8).fill(null);
  const free = () => rank.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
  const put = (spots, piece) => { const i = spots[Math.floor(rand() * spots.length)]; rank[i] = piece; };
  put([0, 2, 4, 6], 'b');
  put([1, 3, 5, 7], 'b');
  put(free(), 'q');
  put(free(), 'n');
  put(free(), 'n');
  const [r1, k, r2] = free();
  rank[r1] = 'r'; rank[k] = 'k'; rank[r2] = 'r';
  const back = rank.join('');
  const files = 'abcdefgh';
  const castle = `${files[r2].toUpperCase()}${files[r1].toUpperCase()}${files[r2]}${files[r1]}`;
  return `${back}/pppppppp/8/8/8/8/PPPPPPPP/${back.toUpperCase()} w ${castle} - 0 1`;
}

/** Start FEN for a variant (Chess960 rolls a fresh one). */
export const startFen = (id) => (VARIANT[id].shuffle ? start960() : VARIANT[id].fen);

/** chessops position from a FEN under a variant's rules. Throws on a bad FEN. */
export function positionOf(id, fen) {
  const setup = parseFen(fen).unwrap();
  if (!VARIANT[id].fog) return setupPosition(VARIANT[id].rules, setup).unwrap();
  const pos = new Fog(); // unvalidated on purpose: a fog view may lack the hidden enemy king
  pos.setupUnchecked(setup);
  return pos;
}

/** Every legal move (chessops Move objects), drops included. Castling is king-takes-rook, as chessops plays it. */
export function legalMoves(pos) {
  const ctx = pos.ctx();
  const out = [];
  const promos = pos.rules === 'antichess' ? ['queen', 'rook', 'bishop', 'knight', 'king'] : ['queen', 'rook', 'bishop', 'knight'];
  for (const [from, dests] of pos.allDests(ctx)) {
    const pawn = pos.board.pawn.has(from);
    for (const to of dests) {
      const last = squareRank(to) === 0 || squareRank(to) === 7;
      if (pawn && last) for (const promotion of promos) out.push({ from, to, promotion });
      else out.push({ from, to });
    }
  }
  if (pos.pockets) {
    const drops = pos.dropDests(ctx);
    for (const [role, n] of Object.entries(pos.pockets[pos.turn])) {
      if (n <= 0) continue;
      for (const to of drops) if (role !== 'pawn' || (squareRank(to) > 0 && squareRank(to) < 7)) out.push({ role, to });
    }
  }
  return out;
}

/**
 * Who won after `move` was just played into `pos` (null while the game goes on).
 * { winner: 'white'|'black'|undefined (draw), reason }
 */
export function resultOf(id, pos, move) {
  const v = VARIANT[id];
  if (v.promoteWins && move?.promotion) return { winner: pos.turn === 'white' ? 'black' : 'white', reason: 'promote' };
  const ctx = pos.ctx();
  const out = pos.outcome(ctx);
  if (!out) return pos.halfmoves >= 100 ? { winner: undefined, reason: 'fifty' } : null;
  if (pos.isCheckmate(ctx)) return { winner: out.winner, reason: 'mate' };
  if (pos.isVariantEnd()) return { winner: out.winner, reason: v.fog ? 'king' : { '3check': 'checks', kingofthehill: 'hill', atomic: 'explode', racingkings: 'race', horde: 'horde', antichess: 'empty' }[pos.rules] };
  if (pos.isStalemate(ctx)) return { winner: out.winner, reason: pos.rules === 'antichess' ? 'blocked' : 'stalemate' };
  return { winner: out.winner, reason: 'material' };
}

/** One game in progress: start FEN + moves, with legality, SAN, repetition and the result. */
export class VariantGame {
  constructor(id, fen = startFen(id)) {
    this.id = id;
    this.v = VARIANT[id];
    this.startFen = fen;
    this.pos = positionOf(id, fen);
    this.ucis = [];
    this.sans = [];
    this.seen = new Map([[this.key(), 1]]);
    this.result = null;
    this.last = null; // { move, before } for effects
  }

  key() { return makeFen(this.pos.toSetup()).split(' ').slice(0, 4).join(' '); }
  get turn() { return this.pos.turn; }
  fen() { return makeFen(this.pos.toSetup()); }
  /** chessground dests for the side to move. Chess960 castles king-onto-rook only. */
  dests() { return this.result ? new Map() : chessgroundDests(this.pos, { chess960: !!this.v.shuffle }); }
  dropSquares(role) {
    if (this.result || !this.pos.pockets || !(this.pos.pockets[this.turn][role] > 0)) return [];
    return [...this.pos.dropDests()].filter((s) => role !== 'pawn' || (squareRank(s) > 0 && squareRank(s) < 7)).map(makeSquare);
  }

  /** Parse and check a UCI move ('e2e4', 'e7e8q', 'N@f3', castling either way). Returns the normalised Move or null. */
  legal(uci) {
    if (this.result || typeof uci !== 'string') return null;
    const raw = parseUci(uci);
    if (!raw) return null;
    const move = 'from' in raw ? { ...normalizeMove(this.pos, raw), ...(raw.promotion ? { promotion: raw.promotion } : {}) } : raw;
    return this.pos.isLegal(move) ? move : null;
  }

  /** Play a UCI move. Returns its SAN, or null if illegal. */
  play(uci) {
    const move = this.legal(uci);
    if (!move) return null;
    const before = this.pos.clone();
    const raw = makeSanAndPlay(this.pos, move);
    const san = raw.startsWith('@') ? `P${raw}` : raw; // chessops writes pawn drops as '@e4'
    this.ucis.push(makeUci(move));
    this.sans.push(san);
    this.last = { move, before, san };
    const k = this.key();
    this.seen.set(k, (this.seen.get(k) || 0) + 1);
    this.result = resultOf(this.id, this.pos, move) || (this.seen.get(k) >= 3 ? { winner: undefined, reason: 'repetition' } : null);
    return san;
  }

  /** chessground lastMove for the move just played. */
  lastMove() { return this.last ? chessgroundMove(this.last.move) : undefined; }

  /** Movetext with headers, for the server's games table. `res` overrides the result (resign, time). */
  pgn(white = '?', black = '?', res = !this.result ? '*' : this.result.winner === 'white' ? '1-0' : this.result.winner === 'black' ? '0-1' : '1/2-1/2') {
    const moves = this.sans.map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' ');
    return `[Variant "${this.v.name.en}"]\n[White "${white}"]\n[Black "${black}"]\n[FEN "${this.startFen}"]\n[Result "${res}"]\n\n${moves} ${res}`;
  }
}
