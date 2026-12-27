// Party: chess variants, Hand & Brain (2v2) and the Variant Tour (a short roguelike run).
// Play a friend on the same device, a bot, or a friend online by link (the server referees variants too).
import { Chess } from 'chess.js';
import { Board, gameHtml } from './board.js';
import { VarBoard } from './varboard.js';
import { VARIANTS, VARIANT, VariantGame, startFen, fogView, positionOf } from './variants.js';
import { botMove, analyse } from './engine.js';
import { BOTS } from './play.js';
import { say } from './mascot.js';
import { store, save } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { avatar, youAvatar } from './avatars.js';
import { stamp, confetti, sfx, versus } from './fx.js';
import { confirmBox } from './ui.js';
import { miniBoard } from './mini.js';
import { bumpDaily } from './puzzles.js';
import { BUG_RULES } from './bughouse.js';
import { fourGame, fourThumb, ARMY } from './fourgame.js';
import { newGame as newFour, ROUNDS as FOUR_ROUNDS } from './four.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const other = (c) => (c === 'white' ? 'black' : 'white');
const sideName = (c) => (c === 'white' ? L('Putih', 'White') : L('Hitam', 'Black'));

// bot faces reused from the training bots, one per level
export const LEVEL = {
  easy: { name: { id: 'Gampang', en: 'Easy' }, bot: 'udin', elo: 400 },
  medium: { name: { id: 'Sedang', en: 'Medium' }, bot: 'joko', elo: 800 },
  hard: { name: { id: 'Susah', en: 'Hard' }, bot: 'laras', elo: 1200 },
};
export const foe = (level) => BOTS.find((b) => b.id === LEVEL[level].bot);

// ---------- variant bot in a worker ----------
let worker = null, jobs = 0;
const waiting = new Map();
export function varBotMove(variant, fen, level) {
  if (!worker) {
    worker = new Worker(new URL('./varbot.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { waiting.get(e.data.id)?.(e.data.uci); waiting.delete(e.data.id); };
  }
  const id = ++jobs;
  return new Promise((resolve) => { waiting.set(id, resolve); worker.postMessage({ id, variant, fen, level, ms: 2000 }); });
}

// ---------- shared with online.js ----------
const POCKET = ['queen', 'rook', 'bishop', 'knight', 'pawn'];
/** Crazyhouse pocket or Three-Check counter for one side ('' for other variants). */
export function vhud(game, color, dropRole = null) {
  const pos = game.pos;
  if (pos.pockets) {
    const p = pos.pockets[color];
    const has = POCKET.filter((r) => p[r] > 0);
    const sel = (r) => (dropRole === r && game.turn === color ? 'on' : '');
    return `<span class="pocket cg-wrap" title="${L('Kantong', 'Pocket')}">${has.map((r) => `<button data-drop="${r}" data-c="${color}" class="${sel(r)}"><piece class="${r} ${color}"></piece><b>${p[r]}</b></button>`).join('') || `<small>${L('kantong kosong', 'empty pocket')}</small>`}</span>`;
  }
  if (pos.remainingChecks) {
    const given = 3 - pos.remainingChecks[color];
    return `<span class="checks" title="${L(`${given} dari 3 skak`, `${given} of 3 checks`)}">${[0, 1, 2].map((i) => `<i class="${i < given ? 'on' : ''}"></i>`).join('')}</span>`;
  }
  return '';
}
/** Pocket pieces: tap one then a glowing square, or drag it straight onto the board. */
export function wirePockets(root, board) {
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-drop]');
    if (!b || !board.myTurn || b.dataset.c !== board.game.turn) return;
    board.selectDrop(b.dataset.drop);
    board.cg.dragNewPiece({ role: b.dataset.drop, color: b.dataset.c }, e);
  });
}
export const VREASON = () => ({
  mate: L('Skakmat', 'Checkmate'), checks: L('Skak ketiga', 'Third check'), hill: L('Raja sampai di bukit', 'King reached the hill'),
  explode: L('Raja meledak', 'King blown up'), king: L('Rajanya dimakan', 'The king was taken'), race: L('Raja sampai baris 8', 'King reached rank 8'), horde: L('Gerombolan pion habis', 'The horde is gone'),
  empty: L('Bidaknya habis duluan', 'Ran out of pieces first'), blocked: L('Nggak bisa jalan lagi, jadi menang', 'No moves left, which wins'),
  promote: L('Pion sampai ujung', 'Pawn reached the end'), stalemate: L('Pat, hasilnya remis', 'Stalemate'), material: L('Bidak nggak cukup buat menang', 'Insufficient material'),
  fifty: L('Aturan 50 langkah', '50-move rule'), repetition: L('Posisi berulang 3 kali', 'Threefold repetition'), resign: L('Menyerah', 'Resignation'), time: L('Waktu habis', 'Time out'),
});
/** Move list. `hideFor`: Fog of War viewer colour, whose opponent's moves show as a dot. */
export const movesHtml = (sans, hideFor = null) => {
  const cell = (i) => (i >= sans.length ? '' : hideFor && (i % 2 ? 'black' : 'white') !== hideFor ? '<i class="fogged">•••</i>' : sans[i]);
  let h = '';
  for (let i = 0; i < sans.length; i += 2) h += `<li><span class="n">${i / 2 + 1}.</span><span>${cell(i)}</span><span>${cell(i + 1)}</span></li>`;
  return h;
};
/** Little shout for what just happened (check count, explosion, promotion). */
export function variantStamp(game, wrap) {
  const { move, before } = game.last;
  const pos = game.pos;
  if (game.result) return;
  if (pos.rules === 'atomic' && 'from' in move && before.board.has(move.to)) return stamp(wrap, 'BOOM!', 'bad');
  if (pos.remainingChecks && pos.isCheck()) return stamp(wrap, L(`SKAK ${3 - pos.remainingChecks[before.turn]}/3`, `CHECK ${3 - pos.remainingChecks[before.turn]}/3`), 'gold');
  if (move.promotion) return stamp(wrap, L('PROMOSI!', 'PROMOTED!'), 'purple');
  if (pos.isCheck()) stamp(wrap, L('SKAK!', 'CHECK!'), 'info', { hold: 450 });
}

/** #/party, #/party/play, #/party/hb, #/party/tour[/play] */
export function partyScreen(app, sub, arg) {
  dropStale(store.party);
  if (sub === 'play') return localGame(app);
  if (sub === 'hb') return hbGame(app);
  if (sub === 'four') return fourGame(app);
  if (sub === 'tour') return arg === 'play' ? tourGame(app) : tourScreen(app);
  return hub(app);
}

// ---------- hub ----------
let pick = 'threeCheck', who = 'sofa', level = 'easy', color = 'white', flip = true, preset = 'hand', tc = '';
let fourSeats = ['me', 'bot', 'bot', 'bot'], fourTeams = false;
const HB = {
  hand: { me: { brain: 'bot', hand: 'me' }, name: { id: 'Kamu Hand, Pino Brain', en: 'You Hand, Pino Brain' }, desc: { id: 'Pino nyebut bidaknya, kamu cari langkah terbaik pakai bidak itu. Latihan paling ampuh buat nyari langkah.', en: 'Pino names the piece, you find its best move. The best drill for finding moves.' } },
  brain: { me: { brain: 'me', hand: 'bot' }, name: { id: 'Kamu Brain, Pino Hand', en: 'You Brain, Pino Hand' }, desc: { id: 'Kamu cuma milih bidak, Pino yang jalanin. Latihan mikir rencana: bidak mana yang harus kerja sekarang?', en: 'You only pick the piece, Pino moves it. Trains planning: which piece should work now?' } },
  duo: { me: { brain: 'me', hand: 'friend' }, name: { id: 'Kamu + teman lawan bot', en: 'You + a friend vs a bot' }, desc: { id: 'Satu device, satu tim. Kamu Brain, temanmu Hand. Diskusi boleh, tapi Hand cuma boleh gerakin bidak yang kamu sebut!', en: 'One device, one team. You are Brain, your friend is Hand. Talk all you like, but Hand may only move the piece you named!' } },
  four: { name: { id: '2 lawan 2, satu device', en: '2 vs 2 on one device' }, desc: { id: 'Empat orang, dua tim. Brain milih bidak di layar, Hand yang jalanin. Gantian pegang HP-nya.', en: 'Four players, two teams. Brain taps a piece type, Hand moves it. Pass the phone around.' } },
  online: { name: { id: '2 lawan 2, online', en: '2 vs 2 online' }, desc: { id: 'Tiap orang di HP-nya sendiri. Kamu dapat link, kirim ke 1 sampai 3 teman. Kursi yang kosong diisi bot.', en: 'Everyone on their own device. You get a link to send to one to three friends. Empty seats get a bot.' } },
};
const TOUR_LEVELS = ['easy', 'easy', 'medium', 'medium', 'hard'];

// saved games can come from an older version or another device (account sync): drop what this build can't run
function dropStale(p) {
  const known = (g) => Object.hasOwn(VARIANT, g.variant) && Object.hasOwn(LEVEL, g.level);
  if (p.cur && !known(p.cur)) p.cur = null;
  if (p.hb && !(Object.hasOwn(HB, p.hb.preset) && Object.hasOwn(LEVEL, p.hb.level))) p.hb = null;
  if (p.tour && !(Array.isArray(p.tour.order) && p.tour.order.every((v) => Object.hasOwn(VARIANT, v)))) p.tour = null;
}

function hub(app) {
  const p = store.party;
  const card = (id, i, thumb, name, tag, extra = '') => `<button class="vcard ${pick === id ? 'sel' : ''}" data-id="${id}" style="--i:${i}">
    <span class="vthumb">${thumb}</span><span class="vtxt"><b>${name}</b><small>${tag}</small></span>${extra}</button>`;
  const wins = (id) => (p.wins[id] ? `<span class="vwins">${icon('trophy')}${p.wins[id]}</span>` : '');
  const special = card('hb', 0, miniBoard('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', { mark: ['b1', 'g1'] }), 'Hand &amp; Brain', L('2 lawan 2: satu milih bidak, satu jalanin', '2 vs 2: one names the piece, one moves it'), wins('hb'))
    + card('bug', 1, `<span class="bug-thumb">${miniBoard('r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R')}${miniBoard('rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR', { orientation: 'black' })}</span>`, 'Bughouse', L('2 lawan 2 di dua papan, bidak dioper ke partner', '2 vs 2 on two boards, captures go to your partner'), wins('bughouse'))
    + card('four', 2, fourThumb(), L('Catur Berempat', 'Four-Player Chess'), L('4 pasukan di 1 papan, raja bisa dimakan', 'Four armies, one board, kings can be taken'), wins('four'))
    + card('tour', 3, `<span class="trip-thumb">${VARIANTS.slice(0, 5).map((v) => icon(v.ic)).join('')}</span>`, L('Tur Varian', 'Variant Tour'), L('5 varian acak, 3 nyawa. Tamatin semua!', '5 random variants, 3 lives. Clear them all!'),
      p.tourBest ? `<span class="vwins">${icon('star')}${p.tourBest}/5</span>` : '');
  const thumb = (v) => (v.fog ? fogView(positionOf(v.id, v.fen), 'white').fen : v.shuffle ? startFen(v.id) : v.fen);
  const cards = VARIANTS.map((v, i) => card(v.id, i + 4, miniBoard(thumb(v), { mark: v.hill || [] }), L(v.name), L(v.tag), wins(v.id))).join('');
  const resume = p.cur ? `<a class="btn primary" href="#/party/play">${icon('continue')} ${L(`Lanjut ${L(VARIANT[p.cur.variant].name)}`, `Resume ${L(VARIANT[p.cur.variant].name)}`)}</a>`
    : p.hb ? `<a class="btn primary" href="#/party/hb">${icon('continue')} ${L('Lanjut Hand & Brain', 'Resume Hand & Brain')}</a>`
    : p.four ? `<a class="btn primary" href="#/party/four">${icon('continue')} ${L('Lanjut Catur Berempat', 'Resume Four-Player Chess')}</a>` : '';
  app.innerHTML = `<section class="page party">
    <div class="page-head"><div class="grow"><p class="kicker">${L('Varian dan 2v2', 'Variants and 2v2')}</p><h1>${L('Pesta Catur', 'Chess Party')}</h1></div>${resume}</div>
    <div class="setup">
      <div class="setup-left">
        <p class="party-lede">${L('Catur yang aturannya dibengkokin dikit. Main bareng teman di satu HP, lawan bot, atau kirim link ke teman. Tiap mode diam-diam ngelatih satu skill catur.', 'Chess with the rules bent a little. Play a friend on one phone, a bot, or send a friend a link. Every mode quietly trains one real chess skill.')}</p>
        <div class="vgrid stagger">${special}${cards}</div>
      </div>
      <div class="detail"></div>
    </div></section>`;
  const $ = (s) => app.querySelector(s);
  const seg = (k, cur, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, label]) => `<button data-v="${v}" class="${cur === v ? 'on' : ''}">${label}</button>`).join('')}</div>`;
  const levelSeg = () => seg('level', level, Object.entries(LEVEL).map(([k, x]) => [k, L(x.name)]));
  const colorSeg = () => seg('color', color, [['white', `${icon('king')}${L('Putih', 'White')}`], ['black', `${icon('king', 'dark')}${L('Hitam', 'Black')}`], ['random', `${icon('dice')}${L('Acak', 'Random')}`]]);

  function drawDetail() {
    let body;
    if (pick === 'hb') {
      const h = HB[preset];
      body = `<div class="detail-head"><span class="vbadge">${icon('swords')}</span><div><h2>Hand &amp; Brain</h2><span class="tag">2v2</span></div></div>
        <div class="bio"><ul class="vrules"><li>${L('Tiap tim dua orang: <b>Brain</b> nyebut jenis bidak ("kuda!"), <b>Hand</b> harus jalan pakai bidak jenis itu.', 'Two per team: the <b>Brain</b> names a piece type ("knight!"), the <b>Hand</b> must move a piece of that type.')}</li>
          <li>${L('Brain nggak boleh bilang petaknya. Hand harus nebak rencananya.', 'Brain may not say the square. Hand has to guess the plan.')}</li></ul>
          <p class="note"><b>${L(h.name)}.</b> ${L(h.desc)}</p></div>
        <div class="opts">${seg('preset', preset, Object.entries(HB).map(([k, x]) => [k, L(x.name)]))}
          ${preset === 'four' ? '' : `${levelSeg()}${colorSeg()}`}
          ${preset === 'online' ? seg('tc', tc, [['', L('Santai', 'Casual')], ['5+0', '5+0'], ['3+2', '3+2']]) : ''}</div>
        <button class="btn primary big" data-go>${preset === 'online' ? `${icon('right')} ${L('Bikin link undangan', 'Make an invite link')}` : `${icon('play')} ${L('Mulai', 'Start')}`}</button>`;
    } else if (pick === 'bug') {
      body = `<div class="detail-head"><span class="vbadge">${icon('swords')}</span><div><h2>Bughouse</h2><span class="tag">2v2 · ${L('dua papan', 'two boards')}</span></div></div>
        <div class="bio"><ul class="vrules">${BUG_RULES().map((x) => `<li>${x}</li>`).join('')}</ul></div>
        <div class="opts">${seg('who', who === 'online' ? 'online' : 'bot', [['bot', `${icon('swords')}${L('Lawan bot', 'Vs bots')}`], ['online', `${icon('bolt')}${L('Lewat link', 'By link')}`]])}
          ${levelSeg()}${colorSeg()}${who === 'online' ? `<p class="muted small">${L('Kamu dapat link. Kirim ke 1 sampai 3 teman. Kursi yang kosong diisi bot dengan level di atas.', 'You get a link. Send it to one to three friends. Empty seats get a bot at the level above.')}</p>` : ''}
          ${seg('tc', tc, [['', L('Santai', 'Casual')], ['5+0', '5+0'], ['3+2', '3+2']])}</div>
        <button class="btn primary big" data-go>${icon(who === 'online' ? 'right' : 'play')} ${who === 'online' ? L('Bikin link undangan', 'Make an invite link') : L('Mulai main', 'Start game')}</button>`;
    } else if (pick === 'four') {
      const fourLink = who === 'online';
      const seatRow = (i) => `<div class="four-seat" style="--c:${ARMY[i].c}"><span class="dot"></span><b>${L(ARMY[i].name)}</b>
        <div class="seg" data-k="seat${i}">${[['me', L('Kamu', 'You')], ['friend', L('Teman', 'Friend')], ['bot', 'Bot']].map(([v, label]) => `<button data-v="${v}" class="${fourSeats[i] === v ? 'on' : ''}">${label}</button>`).join('')}</div></div>`;
      body = `<div class="detail-head"><span class="vbadge">${icon('crown')}</span><div><h2>${L('Catur Berempat', 'Four-Player Chess')}</h2><span class="tag">${L('2 sampai 4 orang', '2 to 4 players')}</span></div></div>
        <div class="bio"><ul class="vrules">
          <li>${L('Empat pasukan kecil (raja, benteng, kuda, gajah, 4 pion) di empat pojok, kayak <b>Chaturaji</b>, catur kuno dari India. Giliran muter searah jarum jam.', 'Four small armies (king, rook, knight, bishop, four pawns) in the four corners, like <b>Chaturaji</b>, an old Indian game. Turns go clockwise.')}</li>
          <li>${L('Nggak ada skak: <b>raja bisa dimakan</b>. Rajamu dimakan = kamu keluar, pasukanmu hilang.', 'No check: <b>kings can be taken</b>. Lose your king and you are out, your army leaves the board.')}</li>
          <li>${L(`Makan bidak dapat poin (pion 1, kuda/gajah 3, benteng/raja 5, ratu 9). Pion maju satu petak, jadi ratu di ujung. Menang: raja terakhir, atau poin terbanyak setelah ${FOUR_ROUNDS} ronde.`, `Captures score points (pawn 1, knight/bishop 3, rook/king 5, queen 9). Pawns step one square and queen on the far edge. Win: last king standing, or most points after ${FOUR_ROUNDS} rounds.`)}</li></ul>
          <p class="note"><b>${L('Kenapa bagus buat belajar', 'Why it helps you learn')}:</b> ${L('Ancaman datang dari tiga arah. Kamu kebiasa ngecek "bidak mana yang nggak dijaga?" sebelum tiap langkah.', 'Threats come from three sides. You get used to asking "what is undefended?" before every move.')}</p></div>
        <div class="opts">${seg('who', fourLink ? 'online' : 'sofa', [['sofa', `${icon('user')}${L('Satu HP', 'One device')}`], ['online', `${icon('bolt')}${L('Lewat link', 'By link')}`]])}
          ${fourLink ? `<p class="muted small">${L('Kamu dapat link. Kirim ke 1 sampai 3 teman, tiap orang main dari HP-nya sendiri. Kursi yang kosong diisi bot.', 'You get a link. Send it to one to three friends, each plays on their own device. Empty seats get a bot.')}</p>` : [0, 1, 2, 3].map(seatRow).join('')}
          ${seg('mode', fourTeams ? 'teams' : 'ffa', [['ffa', L('Semua lawan semua', 'Free-for-all')], ['teams', L('Tim 2v2 (Merah+Kuning)', 'Teams 2v2 (Red+Yellow)')]])}
          ${fourLink || fourSeats.includes('bot') ? levelSeg() : ''}</div>
        <button class="btn primary big" data-go>${fourLink ? `${icon('right')} ${L('Bikin link undangan', 'Make an invite link')}` : `${icon('play')} ${L('Mulai main', 'Start game')}`}</button>`;
    } else if (pick === 'tour') {
      body = `<div class="detail-head"><span class="vbadge">${icon('climb')}</span><div><h2>${L('Tur Varian', 'Variant Tour')}</h2><span class="tag">roguelike</span></div></div>
        <div class="bio"><ul class="vrules"><li>${L('5 varian diundi acak. Tiap varian satu duel lawan bot yang makin susah.', 'Five variants drawn at random. One duel each against a bot that keeps getting tougher.')}</li>
          <li>${L('Kamu punya <b>3 nyawa</b>. Kalah = nyawa berkurang dan ulang duelnya. Remis = ulang.', 'You get <b>3 lives</b>. Lose and you drop a life and replay. Draw = replay.')}</li>
          <li>${L('Sekali per tur kamu boleh <b>ganti varian</b> yang nggak kamu suka.', 'Once per tour you may <b>reroll</b> a variant you dislike.')}</li></ul>
          <p class="note">${L('Rekormu', 'Your best')}: ${p.tourBest || 0}/5</p></div>
        <a class="btn primary big" href="#/party/tour">${icon('play')} ${p.tour ? L('Lanjut tur', 'Continue tour') : L('Lihat rute', 'See the route')}</a>`;
    } else {
      const v = VARIANT[pick];
      const opts = who === 'bot' ? `${levelSeg()}${colorSeg()}`
        : who === 'sofa' && v.fog ? `<p class="muted small">${L('Main berdua di satu HP. Tiap ganti giliran papannya ketutup, oper HP-nya, terus tap <b>Aku siap</b>.', 'Two players, one device. The board covers up between turns: pass the phone, then tap <b>I\'m ready</b>.')}</p>`
        : who === 'sofa' ? `${seg('flip', flip ? '1' : '0', [['1', `${icon('flip')}${L('Diputar', 'Auto-flip')}`], ['0', L('Tetap', 'Fixed')]])}<p class="muted small">${L('Main berdua di satu HP. Diputar: HP-nya dioper tiap giliran. Tetap: duduk hadap-hadapan.', 'Two players, one device. Auto-flip: pass it every turn. Fixed: sit face to face.')}</p>`
          : `<p class="muted small">${L('Kamu dapat link undangan. Kirim ke temanmu, dia tinggal klik. Nggak perlu akun, nggak kena rating.', 'You get an invite link. Send it to your friend and they just open it. No account needed, never rated.')}</p>`;
      body = `<div class="detail-head"><span class="vbadge" style="--c:${v.c}">${icon(v.ic)}</span><div><h2>${L(v.name)}</h2><span class="tag">${L(v.tag)}</span></div></div>
        <div class="bio"><ul class="vrules">${v.how.map((h) => `<li>${L(h)}</li>`).join('')}</ul>
          <p class="note"><b>${L('Kenapa bagus buat belajar', 'Why it helps you learn')}:</b> ${L(v.learn)}</p></div>
        <div class="opts">${seg('who', who, [['sofa', `${icon('user')}${L('Satu HP', 'One device')}`], ['bot', `${icon('swords')}Bot`], ['online', `${icon('bolt')}${L('Lewat link', 'By link')}`]])}${opts}</div>
        <button class="btn primary big" data-go>${icon(who === 'online' ? 'right' : 'play')} ${who === 'online' ? L('Bikin link undangan', 'Make an invite link') : L('Mulai main', 'Start game')}</button>`;
    }
    $('.detail').innerHTML = body;
  }
  drawDetail();

  $('.vgrid').onclick = (e) => {
    const b = e.target.closest('.vcard');
    if (!b) return;
    pick = b.dataset.id;
    sfx('pop');
    app.querySelectorAll('.vcard').forEach((x) => x.classList.toggle('sel', x === b));
    drawDetail();
  };
  $('.detail').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.go !== undefined) return start();
    const s = b.closest('.seg');
    if (!s) return;
    const k = s.dataset.k, v = b.dataset.v;
    if (k === 'who') who = v;
    if (k === 'level') level = v;
    if (k === 'color') color = v;
    if (k === 'flip') flip = v === '1';
    if (k === 'preset') preset = v;
    if (k === 'tc') tc = v;
    if (k.startsWith('seat')) fourSeats[+k.slice(4)] = v;
    if (k === 'mode') fourTeams = v === 'teams';
    sfx('pop');
    drawDetail();
  };

  function start() {
    const mine = color === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : color;
    if (pick === 'hb' && preset === 'online') {
      p.bug = { kind: 'hb', color: mine, level, tc };
      save();
      location.hash = '#/bug/online';
      return;
    }
    if (pick === 'hb') {
      p.hb = { preset, color: preset === 'four' ? 'white' : mine, level, pgn: '' };
      p.cur = null;
      save();
      location.hash = '#/party/hb';
      return;
    }
    if (pick === 'four' && who === 'online') {
      p.bug = { kind: 'four', teams: fourTeams, level };
      save();
      location.hash = '#/bug/online';
      return;
    }
    if (pick === 'four') {
      // one "me" at most: a second one is a friend
      const seats = fourSeats.map((x, i) => (x === 'me' && fourSeats.indexOf('me') !== i ? 'friend' : x));
      p.four = { cfg: { seats, level }, g: newFour({ teams: fourTeams }) };
      save();
      location.hash = '#/party/four';
      return;
    }
    if (pick === 'bug') {
      p.bug = { color: mine, level, tc };
      save();
      location.hash = who === 'online' ? '#/bug/online' : '#/bug';
      return;
    }
    if (who === 'online') { location.hash = `#/online/new/${pick}`; return; }
    const players = who === 'bot' ? { [mine]: 'me', [other(mine)]: 'bot' } : { white: 'p1', black: 'p2' };
    p.cur = { variant: pick, fen: startFen(pick), ucis: [], players, level, flip };
    p.hb = null;
    save();
    location.hash = '#/party/play';
  }
  return null;
}

// ---------- variant game (same device or vs bot) ----------
function mountVariant(app, cfg) {
  const { variant, players } = cfg;
  const v = VARIANT[variant];
  let game = new VariantGame(variant, cfg.fen);
  for (const u of cfg.ucis || []) game.play(u);
  const humans = ['white', 'black'].filter((c) => players[c] !== 'bot');
  const solo = humans.length === 1 ? humans[0] : null; // vs bot: my colour
  const bot = foe(cfg.level);
  const nameOf = (c) => (players[c] === 'bot' ? bot.name : players[c] === 'me' ? L('Kamu', 'You') : L(`Pemain ${sideName(c)}`, `${sideName(c)} player`));
  const avOf = (c) => (players[c] === 'bot' ? avatar(bot.av) : players[c] === 'me' ? youAvatar() : `<span class="av-dot side-${c}"></span>`);
  const tool = (a, ic, label) => `<button data-a="${a}">${icon(ic)}<span>${label}</span></button>`;
  app.innerHTML = gameHtml({
    top: '<div class="pbar opp"></div>',
    bottom: '<div class="pbar me"></div>',
    panel: `<div class="panel-head"><a href="${cfg.back}" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${L(v.name)}</h2>${cfg.chip || ''}</div>
      <div class="coach"></div>
      <div class="tools">${tool('rules', 'book', L('Aturan', 'Rules'))}${tool('flip', 'flip', L('Putar', 'Flip'))}${cfg.undo === false || (v.fog && !solo) ? '' : tool('undo', 'undo', 'Undo')}${tool('resign', 'flag', L('Nyerah', 'Resign'))}</div>
      <ol class="moves"></ol>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const talk = (html, mood = 'happy', kind = '') => say(coachEl, html, mood, kind);
  const board = new VarBoard($('.board'), game, { orientation: solo || (cfg.flip || v.fog ? game.turn : 'white') });
  let over = false, gone = false, thinking = false;
  // Fog of War: vs a bot you see with your own eyes; on one phone the board covers up between turns
  const sofaFog = v.fog && !solo;
  board.viewer = v.fog ? solo || game.turn : null;

  const bar = (c) => `${avOf(c)}<span class="name">${nameOf(c)}</span>${players[c] === 'bot' ? `<span class="elo">${L(LEVEL[cfg.level].name)}</span>` : ''}
    <span class="right">${players[c] === 'bot' && thinking ? `<span class="think">${L('mikir…', 'thinking…')}</span>` : ''}<span class="vhud">${vhud(game, c, board.dropRole)}</span></span>`;
  function render() {
    const bottom = board.orientation, top = other(bottom);
    $('.opp').innerHTML = bar(top);
    $('.me').innerHTML = bar(bottom);
    $('.opp').classList.toggle('turn', !over && game.turn === top);
    $('.me').classList.toggle('turn', !over && game.turn === bottom);
    const ol = $('.moves');
    ol.innerHTML = movesHtml(game.sans, over ? null : board.viewer);
    ol.scrollTop = ol.scrollHeight;
    const btn = (a) => $(`[data-a=${a}]`);
    if (btn('undo')) btn('undo').disabled = over || thinking || !game.ucis.length;
    btn('resign').disabled = over;
  }
  board.onSync = render;
  wirePockets(app.querySelector('.board-col'), board);

  const turnText = (c) => (solo ? L('Giliranmu.', 'Your move.') : L(`Giliran <b>${sideName(c)}</b>.${cfg.flip ? ' Oper HP-nya!' : ''}`, `<b>${sideName(c)}</b> to move.${cfg.flip ? ' Pass the phone!' : ''}`));

  async function nextTurn() {
    if (game.result) return finish();
    const side = game.turn;
    if (players[side] === 'bot') {
      board.setUser(null);
      thinking = true;
      render();
      const fen = game.fen();
      const [uci] = await Promise.all([varBotMove(variant, fen, cfg.level), sleep(450)]);
      if (gone || over || game.fen() !== fen) return;
      thinking = false;
      board.move(uci);
      return afterMove();
    }
    if (sofaFog) return cover(side);
    if (!solo && cfg.flip && board.orientation !== side) { board.cg.toggleOrientation(); sfx('whoosh'); }
    board.setUser(side);
    if (game.ucis.length) talk(turnText(side), 'happy');
  }

  // one phone, Fog of War: hide the board until the next player taps in
  function cover(side) {
    board.viewer = side; // the move list redraws now, so it must already hide the last player's moves
    board.setUser(null);
    const el = document.createElement('div');
    el.className = 'fog-cover';
    el.innerHTML = `<p class="kicker">${L('Kabut Perang', 'Fog of War')}</p><h3>${L(`Giliran ${sideName(side)}`, `${sideName(side)} to move`)}</h3>
      <p>${L(`Oper HP ke pemain ${sideName(side)}. Yang lain jangan ngintip!`, `Pass the phone to ${sideName(side)}. Everyone else, no peeking!`)}</p>
      <button class="btn primary big">${icon('eye')} ${L('Aku siap', "I'm ready")}</button>`;
    board.wrap.append(el);
    talk(L(`Giliran <b>${sideName(side)}</b>. Tap <b>Aku siap</b> kalau HP-nya udah di tanganmu.`, `<b>${sideName(side)}</b> to move. Tap <b>I'm ready</b> once you hold the phone.`), 'think');
    el.querySelector('button').onclick = () => {
      el.remove();
      board.viewer = side;
      if (board.orientation !== side) board.cg.toggleOrientation();
      board.setUser(side);
      talk(L(`Giliranmu, <b>${sideName(side)}</b>.`, `Your move, <b>${sideName(side)}</b>.`), 'happy');
    };
  }
  board.onMove = () => afterMove();
  function afterMove() {
    cfg.onSave?.(game.ucis);
    if (!v.fog) variantStamp(game, board.wrap); // in the fog a shout would give the hidden move away
    nextTurn();
  }

  let showResult = () => {};
  function finish(resigned = null) {
    if (over) return;
    over = true;
    board.wrap.querySelector('.fog-cover')?.remove();
    board.viewer = null; // the fog lifts: everyone sees how it really stood
    board.setUser(null);
    const r = game.result || { winner: other(resigned), reason: 'resign' };
    const why = VREASON()[r.reason] || r.reason;
    const outcome = r.winner === undefined ? 'draw' : solo ? (r.winner === solo ? 'win' : 'loss') : 'win';
    const title = outcome === 'draw' ? L('Remis', 'Draw') : solo ? (outcome === 'win' ? L('Kamu menang!', 'You won!') : L(`${bot.name} menang`, `${bot.name} wins`)) : L(`${sideName(r.winner)} menang!`, `${sideName(r.winner)} wins!`);
    setTimeout(() => {
      if (gone) return;
      if (outcome === 'win') { stamp(board.wrap, solo ? L('MENANG!', 'YOU WIN!') : L(`${sideName(r.winner).toUpperCase()} MENANG!`, `${sideName(r.winner).toUpperCase()} WINS!`), 'mate', { big: true, hold: 1500 }); confetti(); sfx('win'); }
      else if (outcome === 'loss') { stamp(board.wrap, L('KALAH', 'LOST'), 'bad', { big: true, hold: 1200 }); sfx('lose'); }
      else stamp(board.wrap, L('REMIS', 'DRAW'), 'info', { big: true, hold: 1200 });
    }, 300);
    showResult = () => {
      const actions = (cfg.endActions || []).map((a, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-act="${i}">${a.label}</button>`).join('');
      talk(`<h3>${title}</h3><p class="muted">${why}</p><p class="tip">${icon('bulb')}<span>${L(v.learn)}</span></p><div class="row">${actions}</div>`,
        outcome === 'win' ? 'wow' : outcome === 'loss' ? 'sad' : 'think', outcome);
      coachEl.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => cfg.endActions[+b.dataset.act].fn()));
    };
    showResult();
    render();
    cfg.onEnd?.(r, outcome);
  }

  function undo() {
    const back = solo && players[other(solo)] === 'bot' ? (game.turn === solo ? 2 : 1) : 1;
    const ucis = game.ucis.slice(0, Math.max(0, game.ucis.length - back));
    game = new VariantGame(variant, game.startFen);
    for (const u of ucis) game.play(u);
    board.game = game;
    board.dropRole = null;
    board.clearFx();
    cfg.onSave?.(game.ucis);
    talk(L('Langkah ditarik. Coba lagi!', 'Move taken back. Try again!'));
    nextTurn();
    render();
  }

  $('.tools').onclick = async (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (!a) return;
    if (a === 'flip') { board.cg.toggleOrientation(); render(); return; }
    if (a === 'rules') {
      talk(`<b>${L(v.name)}</b><ul class="vrules">${v.how.map((h) => `<li>${L(h)}</li>`).join('')}</ul><div class="row"><button class="btn" data-ok>${L('Siap', 'Got it')}</button></div>`, 'think');
      coachEl.querySelector('[data-ok]').onclick = () => (over ? showResult() : talk(turnText(game.turn)));
      return;
    }
    if (over) return;
    if (a === 'undo' && !thinking) undo();
    if (a === 'resign') {
      const loser = solo || game.turn;
      const ok = await confirmBox({ title: L('Nyerah nih?', 'Resign?'), text: solo ? L(`${bot.name} bakal menang.`, `${bot.name} takes the win.`) : L(`${sideName(loser)} nyerah, ${sideName(other(loser))} menang.`, `${sideName(loser)} resigns and ${sideName(other(loser))} wins.`),
        ok: L('Ya, nyerah', 'Yes, resign'), cancel: L('Lanjut main', 'Keep playing'), danger: true, icon: 'flag' });
      if (ok && !over && !gone) finish(loser);
    }
  };

  render();
  const first = !game.ucis.length;
  talk(first ? `${L(v.how[0])}${solo ? ` ${L(`Kamu pegang <b>${sideName(solo)}</b>.`, `You have <b>${sideName(solo)}</b>.`)}` : ''}` : L('Lanjut game tadi!', 'Picking up where you left off!'), 'happy');
  const intro = first && cfg.intro !== false
    ? versus({ name: nameOf(solo || 'white'), sub: L(v.name), av: avOf(solo || 'white'), color: '#5cc8ff' }, { name: nameOf(solo ? other(solo) : 'black'), sub: solo ? L(LEVEL[cfg.level].name) : sideName('black'), av: avOf(solo ? other(solo) : 'black'), color: '#ff6b6b' })
    : Promise.resolve();
  intro.then(() => { if (!gone) nextTurn(); });
  return () => { gone = true; board.destroy(); };
}

function localGame(app) {
  const p = store.party;
  const cur = p.cur;
  if (!cur || !VARIANT[cur.variant]) { p.cur = null; location.hash = '#/party'; return null; }
  const solo = Object.values(cur.players).includes('bot');
  return mountVariant(app, {
    ...cur, back: '#/party',
    onSave: (ucis) => { cur.ucis = ucis; save(); },
    onEnd: (r, outcome) => {
      p.cur = null;
      if (solo) {
        bumpDaily('games');
        if (outcome === 'win') p.wins[cur.variant] = (p.wins[cur.variant] || 0) + 1;
      }
      save();
    },
    endActions: [
      { label: L('Main lagi', 'Play again'), fn: () => {
        const players = solo ? { white: cur.players.black, black: cur.players.white } : cur.players;
        p.cur = { ...cur, fen: startFen(cur.variant), ucis: [], players };
        save();
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      } },
      { label: L('Ganti mode', 'Other modes'), fn: () => { location.hash = '#/party'; } },
    ],
  });
}

// ---------- Hand & Brain ----------
export const ROLE = { p: { id: 'Pion', en: 'Pawn' }, n: { id: 'Kuda', en: 'Knight' }, b: { id: 'Gajah', en: 'Bishop' }, r: { id: 'Benteng', en: 'Rook' }, q: { id: 'Ratu', en: 'Queen' }, k: { id: 'Raja', en: 'King' } };
export const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const handDepth = (elo) => Math.max(1, Math.min(12, Math.round(1 + (elo - 400) / 120))); // same scale as botMove

function hbGame(app) {
  const p = store.party;
  const cur = p.hb;
  if (!cur || !HB[cur.preset]) { p.hb = null; location.hash = '#/party'; return null; }
  const elo = LEVEL[cur.level].elo;
  const bot = foe(cur.level);
  const mine = cur.color;
  const four = cur.preset === 'four';
  // seats: 'me' | 'friend' | 'bot', or 'human' when four people share the device
  const teams = four ? { white: { brain: 'human', hand: 'human' }, black: { brain: 'human', hand: 'human' } }
    : { [mine]: HB[cur.preset].me, [other(mine)]: { brain: 'bot', hand: 'bot' } };
  const seatName = (s) => ({ me: L('Kamu', 'You'), friend: L('Teman', 'Friend'), bot: 'Pino' }[s]);
  const teamLine = (c) => {
    const t = teams[c];
    if (four) return L(`Tim ${sideName(c)}`, `${sideName(c)} team`);
    if (c !== mine) return `${bot.name} &amp; ${bot.name}`;
    return `Brain: ${seatName(t.brain)} · Hand: ${seatName(t.hand)}`;
  };
  app.innerHTML = gameHtml({
    top: '<div class="pbar opp"></div>',
    bottom: '<div class="pbar me"></div>',
    panel: `<div class="panel-head"><a href="#/party" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>Hand &amp; Brain</h2><span class="chip">${L(HB[cur.preset].name)}</span></div>
      <div class="coach"></div>
      <div class="tools"><button data-a="flip">${icon('flip')}<span>${L('Putar', 'Flip')}</span></button><button data-a="resign">${icon('flag')}<span>${L('Nyerah', 'Resign')}</span></button></div>
      <ol class="moves"></ol>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const talk = (html, mood = 'happy', kind = '') => say(coachEl, html, mood, kind);
  const board = new Board($('.board'), { orientation: mine });
  if (cur.pgn) { try { board.chess.loadPgn(cur.pgn); } catch { cur.pgn = ''; } }
  let over = false, gone = false, phase = '';
  const sideOf = () => (board.chess.turn() === 'w' ? 'white' : 'black');

  const bar = (c) => `${c === mine && !four ? youAvatar() : four ? `<span class="av-dot side-${c}"></span>` : avatar(bot.av)}<span class="name">${teamLine(c)}</span>
    <span class="right">${sideOf() === c && phase && !over ? `<span class="chip">${phase}</span>` : ''}</span>`;
  function render() {
    const bottom = board.orientation, top = other(bottom);
    $('.opp').innerHTML = bar(top);
    $('.me').innerHTML = bar(bottom);
    $('.opp').classList.toggle('turn', !over && sideOf() === top);
    $('.me').classList.toggle('turn', !over && sideOf() === bottom);
    const ol = $('.moves');
    ol.innerHTML = movesHtml(board.chess.history());
    ol.scrollTop = ol.scrollHeight;
    $('[data-a=resign]').disabled = over;
  }
  board.onSync = render;

  const legalOf = (role) => board.chess.moves({ verbose: true }).filter((m) => m.piece === role);
  const uciOf = (m) => m.from + m.to + (m.promotion || '');
  function askRole(side) {
    const roles = ['p', 'n', 'b', 'r', 'q', 'k'].filter((r) => legalOf(r).length);
    return new Promise((resolve) => {
      const who = four ? L(`Brain ${sideName(side)}`, `${sideName(side)} Brain`) : seatName(teams[side].brain);
      talk(`<b>${who}</b>, ${L('pilih bidak yang harus jalan:', 'pick the piece type to move:')}
        <div class="roles cg-wrap">${roles.map((r) => `<button data-role="${r}"><piece class="${PIECE[r]} ${side}"></piece><span>${L(ROLE[r])}</span></button>`).join('')}</div>`, 'think');
      coachEl.querySelectorAll('[data-role]').forEach((b) => (b.onclick = () => { sfx('pop'); resolve(b.dataset.role); }));
    });
  }

  let coachLine = null; // best move with the named piece, for feedback after a human Hand moves
  let feedback = '';    // that feedback, kept on screen until the human team's next turn
  async function turn() {
    if (board.chess.isGameOver()) return finish();
    const side = sideOf(), t = teams[side];
    const fen = board.chess.fen();
    board.only = null;
    board.setUser(null);
    if (four && board.orientation !== side) board.cg.toggleOrientation();
    let role, botUci = null;
    if (t.brain === 'bot') {
      phase = 'Brain';
      render();
      const [uci] = await Promise.all([botMove(fen, elo), sleep(500)]);
      if (gone || over) return;
      botUci = uci;
      role = board.chess.get(uci.slice(0, 2)).type;
      stamp(board.wrap, L(ROLE[role]).toUpperCase() + '!', 'info', { hold: 700 });
      sfx('pop');
    } else {
      phase = 'Brain';
      render();
      role = await askRole(side);
      if (gone || over) return;
    }
    phase = `Hand · ${L(ROLE[role])}`;
    if (t.hand === 'bot') {
      render();
      if (t.brain !== 'bot') talk(L(`Kamu pilih <b>${L(ROLE[role])}</b>. Pino yang jalanin…`, `You picked the <b>${L(ROLE[role])}</b>. Pino moves it…`), 'think');
      const only = legalOf(role).map(uciOf);
      const uci = botUci || (await analyse(fen, { depth: handDepth(elo), only }))[0]?.move || only[0];
      await sleep(400);
      if (gone || over) return;
      board.move(uci);
      saveGame();
      return turn();
    }
    board.only = role;
    board.setUser(side);
    const handWho = four ? L(`Hand ${sideName(side)}`, `${sideName(side)} Hand`) : seatName(t.hand);
    talk(feedback + (t.brain === 'bot' ? L(`Pino bilang: <b>${L(ROLE[role])}</b>! ${handWho}, cari langkah terbaik pakai ${L(ROLE[role]).toLowerCase()}.`, `Pino says: <b>${L(ROLE[role])}</b>! ${handWho}, find the best ${L(ROLE[role]).toLowerCase()} move.`)
      : L(`<b>${L(ROLE[role])}</b>! ${handWho}, jalanin.`, `<b>${L(ROLE[role])}</b>! ${handWho}, your move.`)), 'happy');
    feedback = '';
    coachLine = four ? null : analyse(fen, { depth: 10, only: legalOf(role).map(uciOf) });
  }

  board.onMove = async (mv) => {
    if (over) return;
    board.setUser(null);
    board.only = null;
    saveGame();
    if (board.chess.inCheck() && !board.chess.isCheckmate()) stamp(board.wrap, L('SKAK!', 'CHECK!'), 'info', { hold: 450 });
    const line = coachLine;
    coachLine = null;
    if (line) {
      const [best] = await line;
      if (gone || over) return;
      const hit = !best || best.move === uciOf(mv);
      if (hit) {
        stamp(board.wrap, L('MANTAP!', 'GREAT!'), 'good');
        feedback = L(`<b>${mv.san}</b>, persis pilihan Pino!`, `<b>${mv.san}</b>, exactly Pino's pick!`);
      } else {
        const san = new Chess(mv.before).move({ from: best.move.slice(0, 2), to: best.move.slice(2, 4), promotion: best.move[4] }).san;
        feedback = L(`Tadi kamu main <b>${mv.san}</b>. Pino ngincer <b>${san}</b>.`, `You played <b>${mv.san}</b>. Pino had <b>${san}</b> in mind.`);
      }
      talk(feedback, hit ? 'wow' : 'think');
      feedback = `<p class="muted small">${feedback}</p>`;
    }
    turn();
  };
  const saveGame = () => { cur.pgn = board.chess.pgn(); save(); };

  function finish(resigned = null) {
    if (over) return;
    over = true;
    phase = '';
    board.setUser(null);
    const c = board.chess;
    const winner = resigned ? other(resigned) : c.isCheckmate() ? (c.turn() === 'w' ? 'black' : 'white') : null;
    const why = resigned ? L('Menyerah', 'Resignation') : c.isCheckmate() ? L('Skakmat', 'Checkmate') : c.isStalemate() ? L('Pat', 'Stalemate') : L('Remis', 'Draw');
    const won = !four && winner === mine;
    const title = !winner ? L('Remis', 'Draw') : four ? L(`Tim ${sideName(winner)} menang!`, `${sideName(winner)} team wins!`) : won ? L('Tim kamu menang!', 'Your team won!') : L(`${bot.name} menang`, `${bot.name} wins`);
    if (winner && (four || won)) { stamp(board.wrap, L('MENANG!', 'WIN!'), 'mate', { big: true, hold: 1500 }); confetti(); sfx('win'); }
    else if (winner) { stamp(board.wrap, L('KALAH', 'LOST'), 'bad', { big: true, hold: 1200 }); sfx('lose'); }
    else stamp(board.wrap, L('REMIS', 'DRAW'), 'info', { big: true, hold: 1200 });
    if (won) p.wins.hb = (p.wins.hb || 0) + 1;
    if (!four) bumpDaily('games');
    p.hb = null;
    save();
    talk(`<h3>${title}</h3><p class="muted">${why}</p><div class="row"><button class="btn primary" data-again>${L('Main lagi', 'Play again')}</button><a class="btn" href="#/party">${L('Ganti mode', 'Other modes')}</a></div>`, won || four ? 'wow' : winner ? 'sad' : 'think', won ? 'win' : '');
    coachEl.querySelector('[data-again]').onclick = () => {
      p.hb = { ...cur, color: four ? 'white' : other(cur.color), pgn: '' };
      save();
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    };
    render();
  }

  $('.tools').onclick = async (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'flip') { board.cg.toggleOrientation(); render(); }
    if (a === 'resign' && !over) {
      const loser = four ? sideOf() : mine;
      const ok = await confirmBox({ title: L('Nyerah nih?', 'Resign?'), text: L(`Tim ${sideName(loser)} nyerah.`, `${sideName(loser)} team resigns.`), ok: L('Ya, nyerah', 'Yes, resign'), cancel: L('Lanjut main', 'Keep playing'), danger: true, icon: 'flag' });
      if (ok && !over && !gone) finish(loser);
    }
  };

  board.sync();
  if (!cur.pgn) talk(L(HB[cur.preset].desc), 'happy');
  (cur.pgn ? Promise.resolve() : sleep(900)).then(() => { if (!gone) turn(); });
  return () => { gone = true; board.destroy(); };
}

// ---------- Variant Tour ----------
const newTour = () => ({ order: VARIANTS.map((v) => v.id).sort(() => Math.random() - 0.5).slice(0, TOUR_LEVELS.length), stage: 0, lives: 3, reroll: 1, game: null });

function tourScreen(app) {
  const p = store.party;
  const t = p.tour;
  const done = t && t.stage >= TOUR_LEVELS.length;
  const dead = t && t.lives <= 0;
  const stops = t ? t.order.map((id, i) => {
    const v = VARIANT[id];
    const state = i < t.stage ? 'past' : i === t.stage && !dead ? 'here' : 'next';
    return `<li class="stop ${state}" style="--i:${i}"><span class="stop-n">${i < t.stage ? icon('check') : i + 1}</span>
      <span class="vbadge" style="--c:${v.c}">${icon(v.ic)}</span>
      <span class="stop-txt"><b>${L(v.name)}</b><small>${L(v.tag)} · ${L(LEVEL[TOUR_LEVELS[i]].name)}</small></span>
      <span class="stop-foe">${avatar(foe(TOUR_LEVELS[i]).av)}</span></li>`;
  }).join('') : '';
  let card;
  if (!t) {
    card = `<h2>${L('Tur Varian', 'Variant Tour')}</h2><p>${L('Lima varian, lima duel, tiga nyawa. Rutenya diundi tiap tur.', 'Five variants, five duels, three lives. A new route every tour.')}</p>
      <p class="muted">${L('Rekor', 'Best')}: ${p.tourBest || 0}/5</p><button class="btn primary big" data-new>${icon('play')} ${L('Mulai tur', 'Start the tour')}</button>`;
  } else if (done) {
    card = `<h2>${icon('trophy')} ${L('Tur tamat!', 'Tour cleared!')}</h2><p>${L('Lima varian ditaklukin. Kamu raja pesta.', 'Five variants conquered. You rule the party.')}</p><button class="btn primary big" data-new>${icon('reset')} ${L('Tur baru', 'New tour')}</button>`;
  } else if (dead) {
    card = `<h2>${L('Tur selesai', 'Tour over')}</h2><p>${L(`Kamu sampai di perhentian ${t.stage + 1}.`, `You made it to stop ${t.stage + 1}.`)}</p><button class="btn primary big" data-new>${icon('reset')} ${L('Coba lagi', 'Try again')}</button>`;
  } else {
    const v = VARIANT[t.order[t.stage]];
    card = `<div class="hud"><span class="chip heart">${icon('heart')} <b>${t.lives}</b></span><span class="chip">${icon('climb')} ${t.stage + 1}/5</span>${t.reroll ? `<span class="chip">${icon('dice')} ${t.reroll}</span>` : ''}</div>
      <h2>${L(v.name)}</h2><ul class="vrules">${v.how.map((h) => `<li>${L(h)}</li>`).join('')}</ul>
      <a class="btn primary big" href="#/party/tour/play">${icon('swords')} ${t.game ? L('Lanjut duel', 'Continue duel') : L(`Duel lawan ${foe(TOUR_LEVELS[t.stage]).name}`, `Duel ${foe(TOUR_LEVELS[t.stage]).name}`)}</a>
      ${t.reroll && !t.game ? `<button class="btn" data-reroll>${icon('dice')} ${L('Ganti varian ini', 'Reroll this variant')}</button>` : ''}
      <button class="btn subtle" data-quit>${L('Akhiri tur', 'End tour')}</button>`;
  }
  app.innerHTML = `<section class="page party">
    <div class="page-head"><a href="#/party" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><div class="grow"><p class="kicker">${L('Pesta Catur', 'Chess Party')}</p><h1>${L('Tur Varian', 'Variant Tour')}</h1></div></div>
    <div class="trip">${t ? `<ol class="route stagger">${stops}</ol>` : `<div class="route-empty">${routeIcons()}</div>`}<div class="card trip-card">${card}</div></div></section>`;
  const fresh = () => { p.tour = newTour(); save(); tourScreen(app); };
  app.querySelector('[data-new]')?.addEventListener('click', fresh);
  app.querySelector('[data-reroll]')?.addEventListener('click', () => {
    const unused = VARIANTS.map((v) => v.id).filter((id) => !t.order.includes(id));
    t.order[t.stage] = unused[Math.floor(Math.random() * unused.length)];
    t.reroll--;
    save();
    sfx('good');
    tourScreen(app);
  });
  app.querySelector('[data-quit]')?.addEventListener('click', async () => {
    const ok = await confirmBox({ title: L('Akhiri tur?', 'End the tour?'), text: L('Progres tur ini hilang.', 'This tour is thrown away.'), ok: L('Akhiri', 'End tour'), cancel: L('Lanjut', 'Keep going'), danger: true, icon: 'flag', mood: 'sad' });
    if (ok) { p.tour = null; save(); tourScreen(app); }
  });
  return null;
}
// the empty route before a tour: every variant icon, greyed out
const routeIcons = () => VARIANTS.map((v) => `<span class="vbadge" style="--c:${v.c}">${icon(v.ic)}</span>`).join('');

function tourGame(app) {
  const p = store.party;
  const t = p.tour;
  if (!t || t.lives <= 0 || t.stage >= TOUR_LEVELS.length) { location.hash = '#/party/tour'; return null; }
  const variant = t.order[t.stage], lvl = TOUR_LEVELS[t.stage];
  if (!t.game || t.game.variant !== variant) {
    const mine = t.stage % 2 ? 'black' : 'white';
    t.game = { variant, fen: startFen(variant), ucis: [], players: { [mine]: 'me', [other(mine)]: 'bot' } };
    save();
  }
  const g = t.game;
  return mountVariant(app, {
    ...g, level: lvl, back: '#/party/tour', undo: false,
    chip: `<span class="chip heart">${icon('heart')} ${t.lives}</span>`,
    onSave: (ucis) => { g.ucis = ucis; save(); },
    onEnd: (r, outcome) => {
      t.game = null;
      if (outcome === 'win') { t.stage++; p.tourBest = Math.max(p.tourBest || 0, t.stage); p.wins[variant] = (p.wins[variant] || 0) + 1; }
      if (outcome === 'loss') t.lives--;
      bumpDaily('games');
      save();
    },
    endActions: [{ label: `${icon('climb')} ${L('Balik ke rute', 'Back to the route')}`, fn: () => { location.hash = '#/party/tour'; } }],
  });
}
