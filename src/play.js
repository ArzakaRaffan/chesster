// Play vs a bot (training bots + legends), with Pino coaching. mountGame is also used by Climb.
import { Chess } from 'chess.js';
import { Board, gameHtml, moveInputHtml, wireMoveInput } from './board.js';
import { botMove, coachAnalyse } from './engine.js';
import { classify, explain, hanging, openingTip, winChance, botLine, hintNudge, MARK, BADGE, VALUE } from './coach.js';
import { missedMate } from './grading.js';
import { say } from './mascot.js';
import { store, save } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { avatar, youAvatar } from './avatars.js';
import { LEGENDS, LEGEND_NOTE, bookMove, systemMove } from './data/legends.js';
import { isBook, openingName } from './data/book.js';
import { confirmBox } from './ui.js';
import { stamp, badge, confetti, versus, sfx } from './fx.js';
import { bumpDaily } from './puzzles.js';
import { makeClock, tcOf, tcPicker, DEFAULT_TC } from './clock.js';
import { printClip, rivalGreeting, rivalOf, recordText } from './paper.js';
import { rate, rdNow, shown, keepRecent, RD_START } from './glicko.js';
import { streamChat } from './stream.js';

export const BOTS = [
  { id: 'kiki', elo: 250, name: 'Kiki', bio: { id: 'Umur 7 tahun, baru hafal cara jalan kuda. Pas buat pemanasan.', en: "Seven years old and just learned how the knight moves. Perfect warm-up." } },
  { id: 'ucok', elo: 320, name: 'Leo', style: 'pawns', tag: { id: 'Pendorong pion', en: 'Pawn pusher' }, bio: { id: 'Anak SD yang yakin semua pion bisa jadi ratu. Pionnya maju terus, bidak lain sering lupa dikeluarin.', en: 'A schoolkid convinced every pawn will promote. Pawns march, pieces stay home.' } },
  { id: 'udin', elo: 400, name: 'Sam', bio: { id: 'Baru belajar catur minggu lalu. Sering lupa bidaknya lagi diserang.', en: 'Started chess last week. Often forgets his pieces are under attack.' } },
  { id: 'sari', elo: 550, name: 'Sofia', style: 'solid', tag: { id: 'Santai & aman', en: 'Calm & safe' }, bio: { id: 'Santai banget. Hobinya tukar-tukaran bidak.', en: 'Super chill. Loves trading pieces.' } },
  { id: 'mira', elo: 640, name: 'Mira', style: 'aggro', tag: { id: 'Tukang skak', en: 'Check addict' }, bio: { id: 'Kapten tim catur SMA. Prinsipnya: kalau bisa skak, skak dulu, mikir belakangan. Lawan yang panik biasanya kalah.', en: "High-school team captain. Her rule: if you can check, check, and think later. Panicky opponents usually lose." } },
  { id: 'joko', elo: 700, name: 'Jake', style: 'queen', tag: { id: 'Ratu keluar cepat', en: 'Early queen' }, bio: { id: "Doyan jebakan murahan. Awas Scholar's Mate!", en: "Loves cheap traps. Watch out for Scholar's Mate!" } },
  { id: 'rina', elo: 850, name: 'Aiko', bio: { id: 'Mainnya rapi, jarang ngasih bidak gratis. Main online tiap pulang sekolah di Osaka.', en: 'Plays tidy and rarely gives anything away. Plays online after school in Osaka.' } },
  { id: 'harun', elo: 950, name: 'Grandpa Hans', style: 'solid', tag: { id: 'Pertahanan baja', en: 'Iron defence' }, bio: { id: 'Pensiunan kepala sekolah dari Hamburg, main di taman tiap sore sejak 1978. Rokade dulu, nyerang belakangan. Susah banget dibobol.', en: 'Retired headmaster from Hamburg who has played in the park every evening since 1978. Castles first, attacks later. Very hard to crack.' } },
  { id: 'bambang', elo: 1000, name: 'Coach Ben', bio: { id: 'Juara klub catur kotanya. Dia target besar pertamamu!', en: 'His town club champion. Your first big target!' } },
  { id: 'gilang', elo: 1050, name: 'Gil', style: 'queen', tag: { id: 'Ratu ke mana-mana', en: 'Queen everywhere' }, bio: { id: 'Streamer catur dari São Paulo. Ratunya selalu keluar duluan dan nyari-nyari makanan. Kalau ratunya bisa kamu usir sambil ngeluarin bidak, dia kerepotan.', en: 'A chess streamer from São Paulo. His queen always comes out first, hunting snacks. Chase it while you develop and he struggles.' } },
  { id: 'rudi', elo: 1100, name: 'Rudy', style: 'aggro', tag: { id: 'Penyerang', en: 'Attacker' }, bio: { id: 'Raja blitz di Washington Square Park. Mainnya cepat, suka nyerang raja.', en: 'Blitz king of Washington Square Park. Plays fast and loves a kingside attack.' } },
  { id: 'laras', elo: 1200, name: 'Lara', bio: { id: 'Jago taktik. Salah dikit, langsung dihukum.', en: 'Sharp tactician. One slip and she pounces.' } },
  { id: 'dewi', elo: 1350, name: 'Ms. Devi', bio: { id: 'Guru matematika di Mumbai. Ngitung variasi serapi ngitung rumus, jarang kepeleset.', en: 'Math teacher in Mumbai. Calculates lines like formulas and rarely slips.' } },
  { id: 'prof', elo: 1500, name: 'Professor Knight', bio: { id: 'Bos terakhir. Kalau bisa ngalahin dia, kamu udah jauh di atas 1000.', en: "The final boss. Beat him and you're well past 1000." } },
  { id: 'robo', elo: 1800, name: 'Robo-X', bio: { id: 'Robot latihan tingkat atas. Nggak kenal capek, nggak kenal kasihan.', en: 'Top-tier training robot. Never tired, never merciful.' } },
].map((b) => ({ ...b, av: b.id }));
const LEVELS = [400, 600, 800, 1000, 1200];
const LEGEND_BOTS = LEGENDS.map((l) => ({ ...l, av: l.id, legend: true })).sort((a, b) => a.elo - b.elo);
export const ALL = [...BOTS, ...LEGEND_BOTS];
const LEGEND_GROUPS = [
  [{ id: 'Catur Indonesia', en: 'Indonesian chess' }, ['utut', 'susanto', 'irene', 'kipas']],
  [{ id: 'Streamer yang jatuh cinta sama catur', en: 'Streamers who fell for chess' }, ['jynxzi', 'ludwig', 'xqc', 'samay', 'tyler1']],
  [{ id: 'Kreator catur', en: 'Chess creators' }, ['agadmator', 'botez', 'cramling', 'rudolf', 'rosen', 'levy', 'finegold', 'hikaru']],
  [{ id: 'Juara dunia', en: 'World champions' }, ['steinitz', 'lasker', 'capablanca', 'alekhine', 'euwe', 'botvinnik', 'smyslov', 'tal', 'petrosian', 'spassky', 'fischer', 'karpov', 'kasparov', 'kramnik', 'anand', 'carlsen', 'ding', 'gukesh']],
  [{ id: 'Ratu catur', en: 'Queens of chess' }, ['polgar', 'menchik', 'gaprindashvili', 'chiburdanidze', 'humpy', 'hou']],
  [{ id: 'Jenius tanpa mahkota', en: 'Uncrowned geniuses' }, ['morphy', 'ivanchuk']],
  [{ id: 'Tokoh publik yang main catur', en: 'Famous people who play chess' }, ['franklin', 'duchamp', 'bogart', 'kubrick', 'gates', 'harrelson']],
];
/** Bot by id (falls back to elo for saves from v1). */
export const findBot = (id, elo) => ALL.find((b) => b.id === id) || BOTS.find((b) => b.elo === elo);

// Bot rating: Glicko like online, counted only for no-help games from the normal start.
const BOT_RD = 50; // a bot's elo is an estimate, so it carries a little doubt too
const skillScore = () => Math.round((store.puzzleRating + Math.max(store.bestBot, 400)) / 2);
const isRated = (cur) => !!cur && !cur.assisted && !cur.fromArchive && !cur.stream; // chat suggestions are help too
/** { r, rd, n, at } with rd grown by the idle days; before the first rated game it starts from the home skill score. */
export const botRating = () => (store.botRating ? { ...store.botRating, rd: rdNow(store.botRating.rd, store.botRating.at) } : { r: skillScore(), rd: RD_START, n: 0, at: null });
function rateBot(elo, score) {
  const before = botRating(), t = Date.now();
  const next = rate(before, elo, BOT_RD, score);
  store.botRating = { ...next, n: before.n + 1, at: t };
  store.botHistory = keepRecent([...(store.botHistory.length ? store.botHistory : [[t, before.r]]), [t, next.r]]);
  return next.r - before.r;
}
/** Starting another game abandons a rated one you already moved in: that is a loss, like leaving on chess.com. */
export async function leaveRated() {
  const cur = store.current;
  const bot = cur && findBot(cur.bot, cur.elo);
  if (!bot || !isRated(cur) || !cur.pgn) return true;
  const game = new Chess();
  game.loadPgn(cur.pgn);
  if (game.history().length < (cur.color === 'white' ? 1 : 2)) return true;
  const ok = await confirmBox({
    title: L('Game rated belum selesai', 'Rated game in progress'),
    text: L(`Game lawan ${bot.name} masih jalan. Kalau mulai game baru, yang itu dihitung kalah.`, `Your game vs ${bot.name} is still on. Start a new one and that one counts as a loss.`),
    ok: L('Hitung kalah, lanjut', 'Count it as a loss'), cancel: L('Batal', 'Cancel'), danger: true, icon: 'flag',
  });
  if (!ok) return false;
  rateBot(cur.level || bot.elo, 0);
  store.current = null;
  save();
  return true;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// The bot talks back, only about things you can already see on the board (never hints at your mistakes).
const QUIPS = {
  take: { id: ['Makasih ya!', 'Nyam.', 'Aku ambil ini.', 'Lumayan.'], en: ['Thanks!', 'Yum.', "I'll take that.", 'Not bad.'] },
  check: { id: ['Skak! Hati-hati.', 'Rajamu lagi aku lihatin.', 'Halo, raja.'], en: ['Check! Careful.', "I'm watching your king.", 'Hello, king.'] },
  ouch: { id: ['Aduh!', 'Waduh, sakit.', 'Hmm, nggak kepikiran.', 'Oke, itu bagus.'], en: ['Ouch!', 'That hurts.', "Didn't see that.", 'Okay, nice one.'] },
};
const PRAISE = { id: ['Langkah terbaik!', 'Persis pilihan engine!', 'Mantap, itu langkahnya.', 'Rapi banget.'], en: ['Best move!', 'Exactly what the engine wanted!', "That's the one.", 'Very clean.'] };
const sideName = (c) => (c === 'white' ? L('putih', 'White') : L('hitam', 'Black'));
const restart = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

/**
 * opts: { bot, color: 'white'|'black', pgn?, help: { warn, hints, undo, threats, feedback }, stream?, intro?, greet?,
 *         onSave(pgn), onHelp(help), onEnd(result, { usedHelp }) -> optional html for the result card, endActions: [{ label, href?, fn? }] }
 * Returns a cleanup function.
 */
export function mountGame(root, opts) {
  const { bot, color } = opts;
  const help = opts.help;
  const me = color[0];
  const tool = (a, ic, label, cls = '') => `<button data-a="${a}" class="${cls}">${icon(ic)}<span>${label}</span><small></small></button>`;
  root.innerHTML = gameHtml({
    top: `<div class="pbar opp">${avatar(bot.av)}<span class="name">${bot.name}</span><span class="elo">${bot.elo}</span><span class="mat"></span><span class="right"><span class="think"></span></span><span class="say" aria-live="polite"></span>${opts.clock?.base ? '<span class="clock"></span>' : ''}</div>`,
    bottom: `<div class="pbar me">${youAvatar()}<span class="name">${L('Kamu', 'You')}</span><span class="mat"></span><span class="right"></span>${opts.clock?.base ? '<span class="clock"></span>' : ''}</div>`,
    ev: help.feedback,
    panel: `${help.feedback ? '<p class="bot-line" aria-live="polite"></p>' : ''}<div class="coach"></div>${opts.stream ? '<div class="chat"></div>' : ''}
      <div class="tools">${opts.stream ? '' : tool('hint', 'bulb', 'Hint')}${help.threats ? tool('threat', 'eye', L('Ancaman', 'Threats')) : ''}${opts.stream ? '' : tool('undo', 'undo', 'Undo')}${tool('resign', 'flag', L('Nyerah', 'Resign'))}</div>
      <p class="opening"></p>
      ${moveInputHtml()}
      <ol class="moves"></ol>`,
  });
  const $ = (s) => root.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'), { orientation: color, premove: true });
  wireMoveInput($('.kbd-move'), board);
  const chat = opts.stream ? streamChat($('.chat'), board, me) : null;
  const wrap = board.wrap;
  if (opts.pgn) { try { board.chess.loadPgn(opts.pgn); } catch { /* bad save -> new game */ } }
  board.sync();
  // ponytail: flagging always loses, even vs a lone king (FIDE would call that a draw)
  const myIdx = me === 'w' ? 0 : 1;
  const clock = opts.clock?.base
    ? makeClock(opts.clock, myIdx ? [$('.opp .clock'), $('.me .clock')] : [$('.me .clock'), $('.opp .clock')],
      (i) => finish(i === myIdx ? 'loss' : 'win', i === myIdx ? L('Waktumu habis', 'You ran out of time') : L(`Waktu ${bot.name} habis`, `${bot.name} ran out of time`)), opts.clock.times)
    : null;
  if (clock && board.chess.history().length) clock.start(board.chess.turn() === 'w' ? 0 : 1);
  const saveGame = () => opts.onSave?.(board.chess.pgn(), clock?.times());

  let pre = null;          // engine lines for the position where it's my turn
  let lastScore = null;    // my score after my previous move
  let busy = true, over = false, gone = false, showThreats = false, usedHelp = false;
  const review = {};       // ply -> entry
  const botBook = new Set(); // plies where the bot played theory
  const seenTips = new Set();
  const bookSym = icon('book');

  const talk = (html, mood, kind) => say(coachEl, html, mood, kind);
  let quipT = 0;
  // assisted games: the bot says what each of its moves is about, on its own line so Pino's feedback stays put
  const planLine = (text) => {
    const el = $('.bot-line');
    el.innerHTML = text ? `<b>${bot.name}</b> ${text}` : '';
    el.classList.remove('pop'); void el.offsetWidth; el.classList.toggle('pop', !!text);
  };
  let hintPly = -1; // the position the last hint was asked in: a second press there shows the arrow
  const quip = (kind, chance = 1) => {
    if (Math.random() > chance) return;
    const el = $('.opp .say');
    el.textContent = pick(L(QUIPS[kind]));
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(quipT);
    quipT = setTimeout(() => el.classList.remove('on'), 2600);
  };

  function render() {
    const c = board.chess;
    if (showThreats && !over) {
      const mine = hanging(c, me).map((sq) => ({ orig: sq, brush: 'red' }));
      const theirs = c.turn() === me ? hanging(c, me === 'w' ? 'b' : 'w').map((sq) => ({ orig: sq, brush: 'green' })) : [];
      board.layers.threat = [...mine, ...theirs];
    } else board.layers.threat = [];
    board.drawShapes();
    let diff = 0;
    for (const row of c.board()) for (const p of row) if (p && p.type !== 'k') diff += (p.color === me ? 1 : -1) * VALUE[p.type];
    $('.me .mat').textContent = diff > 0 ? `+${diff}` : '';
    $('.opp .mat').textContent = diff < 0 ? `+${-diff}` : '';
    $('.me').classList.toggle('turn', !over && c.turn() === me);
    $('.opp').classList.toggle('turn', !over && c.turn() !== me);
    const h = c.history();
    let html = '';
    for (let i = 0; i < h.length; i += 2) {
      const cell = (j) => {
        if (j >= h.length) return '<span></span>';
        const r = review[j];
        return `<span class="${r ? r.cls : botBook.has(j) ? 'book' : ''} ${h[j].endsWith('#') ? 'mate-mv' : ''}">${h[j]}${r ? MARK[r.cls] || '' : ''}</span>`;
      };
      html += `<li><span class="n">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}</li>`;
    }
    const op = openingName(c);
    $('.opening').innerHTML = op ? `${icon('book')}<span>${op}</span>` : '';
    const ol = $('.moves');
    ol.innerHTML = html;
    ol.scrollTop = ol.scrollHeight;
    ol.scrollLeft = ol.scrollWidth;
    $('.me .right').innerHTML = Number.isFinite(help.warn) && help.feedback ? `<span class="chip shield" title="${L('Tameng blunder', 'Blunder shield')}">${icon('shield')} ${help.warn}</span>` : '';
    const btn = (a) => $(`[data-a=${a}]`);
    if (!opts.stream) { // streamer games have no hint or undo: chat is the help
      btn('hint').querySelector('small').textContent = Number.isFinite(help.hints) ? help.hints : '';
      btn('undo').querySelector('small').textContent = Number.isFinite(help.undo) ? help.undo : '';
      btn('hint').disabled = (!help.hints && hintPly !== h.length) || over;
      btn('undo').disabled = !help.undo || over || h.length < 2;
    }
    btn('resign').disabled = over;
    if (btn('threat')) { btn('threat').disabled = over; btn('threat').classList.toggle('on', showThreats); }
  }
  board.onSync = render;

  const setEval = (myScore) => { const e = $('.evalbar div'); if (e) e.style.height = `${50 + 50 * winChance(myScore)}%`; };

  async function nextTurn() {
    if (checkEnd()) return;
    board.setUser(color); // premoves stay allowed during the bot's turn
    if (board.chess.turn() === me) {
      pre = coachAnalyse(board.chess.fen());
      chat?.turn(board.chess, pre);
      busy = false;
      board.playPremove();
      return;
    }
    busy = true;
    $('.think').textContent = L('mikir…', 'thinking…');
    const fen = board.chess.fen();
    const ply = board.chess.history().length;
    const book = systemMove(bot.system, board.chess) || bookMove(bot.book, board.chess.history());
    // Botez Gambit: now and then the queen just wanders off.
    const queens = !book && bot.quirk === 'botez' && ply > 10 && Math.random() < 0.05 ? board.chess.moves({ verbose: true }).filter((m) => m.piece === 'q') : [];
    const quirky = queens.length ? pick(queens).san : null;
    const avoid = bot.quirk === 'nof6' ? ['f7f6', 'f2f3'] : [];
    const instant = book || quirky;
    const [uci] = await Promise.all([instant ? null : botMove(fen, bot.elo, avoid, bot.style), sleep(instant ? 350 : 400 + Math.random() * 500)]);
    if (gone || over || board.chess.fen() !== fen) return;
    $('.think').textContent = '';
    badge(board.fx, board.el, null);
    const mv = board.move(instant || uci) || board.move(await botMove(fen, bot.elo, avoid, bot.style));
    if (gone || over) return;
    if (mv) clock?.press(1 - myIdx);
    if (mv && ply < 30 && isBook(board.chess.fen())) {
      botBook.add(ply);
      if (help.feedback) badge(board.fx, board.el, mv.to, board.orientation, 'book', bookSym);
    }
    if (mv && quirky) stamp(wrap, 'BOTEZ GAMBIT?!', 'gold');
    if (mv && help.feedback) planLine(botLine(mv.before, mv.from + mv.to + (mv.promotion || '')));
    else if (mv && board.chess.inCheck() && !board.chess.isCheckmate()) stamp(wrap, L('SKAK!', 'CHECK!'), 'bad', { hold: 450 });
    if (mv && chat) chat.botMoved(mv, board.chess);
    else if (mv && !board.chess.isGameOver() && !help.feedback) { // assisted games have the plan line instead
      if (mv.captured && VALUE[mv.captured] >= 3) quip('take', 0.7);
      else if (board.chess.inCheck()) quip('check', 0.4);
    }
    saveGame();
    nextTurn();
  }

  board.onMove = async (mv) => {
    if (over) return;
    busy = true;
    clock?.press(myIdx);
    board.layers.hint = [];
    board.layers.coach = [];
    const ply = board.chess.history().length - 1;
    const uci = mv.from + mv.to + (mv.promotion || '');
    const mate = board.chess.isCheckmate();
    if (mv.promotion) stamp(wrap, L('PROMOSI!', 'PROMOTED!'), 'purple');
    else if (board.chess.inCheck() && !mate) stamp(wrap, L('SKAK!', 'CHECK!'), 'info', { hold: 450 });
    if (mv.captured && VALUE[mv.captured] >= 5 && !mate) quip('ouch');
    if (help.feedback && !mate) talk(`<span class="dots">${L('Pino lagi mikir', 'Pino is thinking')}</span>`, 'think');
    const before = await pre;
    const after = board.chess.isGameOver() ? [] : await coachAnalyse(mv.after);
    if (gone || over) return;

    const best = before[0];
    const myScore = after[0] ? -after[0].score : mate ? 100000 : 0;
    const drop = winChance(best.score) - winChance(myScore);
    const oppErred = lastScore !== null && winChance(best.score) - winChance(lastScore) >= 0.25;
    let cls = uci === best.move || mate ? 'best' : classify(drop);
    if (oppErred && drop >= 0.2 && winChance(myScore) > -0.3) cls = 'miss';
    if (missedMate(best.score, myScore) && ['good', 'inaccuracy'].includes(cls)) cls = 'miss';
    if (ply < 30 && ['best', 'good', 'inaccuracy'].includes(cls) && isBook(mv.after)) cls = 'book';
    const entry = { ply, san: mv.san, cls, fenBefore: mv.before, best: best.move, bestScore: best.score, score: myScore };
    if (!['best', 'good', 'book'].includes(cls)) Object.assign(entry, explain(mv.before, uci, before, after, oppErred && cls === 'miss'));
    review[ply] = entry;
    if (!mate) chat?.played({ uci, cls, mv });
    if (help.feedback) {
      setEval(myScore);
      if (!mate && board.chess.history().length === ply + 1) badge(board.fx, board.el, mv.to, board.orientation, cls, cls === 'book' ? bookSym : BADGE[cls]);
    }
    render();

    // Blunder shield: offer a take-back before the bot punishes it.
    if (cls === 'blunder' && help.warn > 0 && !mate) {
      sfx('bad');
      board.setLayer('coach', entry.shapes);
      clock?.stop(); // nobody's time runs while you decide
      const typing = document.activeElement === $('.kbd-move') ? $('.kbd-move') : null;
      const undo = await new Promise((resolve) => {
        talk(`<b>${L('Eits, tunggu!', 'Hold on!')}</b> ${entry.text}
          <div class="row"><button class="btn primary" data-r="1">${icon('shield')} ${L('Tarik langkah', 'Take it back')}${Number.isFinite(help.warn) ? ` (${help.warn})` : ''}</button>
          <button class="btn" data-r="0">${L('Lanjut aja', 'Play on')}</button></div>`, 'worried', 'warn');
        coachEl.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => resolve(b.dataset.r === '1')));
        coachEl.querySelector('[data-r="1"]').focus({ preventScroll: true }); // keyboard: Enter takes it back, Tab then Enter plays on
      });
      if (gone) return;
      typing?.focus({ preventScroll: true });
      board.setLayer('coach', []);
      clock?.start(undo ? myIdx : 1 - myIdx);
      if (undo) {
        help.warn--; usedHelp = true; opts.onHelp?.(help);
        delete review[ply];
        if (help.feedback) setEval(lastScore ?? 0);
        board.undo();
        busy = false;
        board.setUser(color);
        talk(L('Oke! Sebelum jalan, cek dulu: bidak mana yang lagi diserang? Habis kamu jalan, apa yang jadi nggak terjaga?', "Okay! Before you move, check: what's under attack? After your move, what's left undefended?"), 'happy');
        return;
      }
    }

    lastScore = myScore;
    const big = mv.captured && VALUE[mv.captured] >= 3;
    if (!mate && help.feedback) { // no-help games stay silent: the review comes at the end
      if (cls === 'blunder') { stamp(wrap, 'BLUNDER!!', 'bad', { big: true }); sfx('bad'); }
      else if (oppErred && (cls === 'best' || cls === 'good')) stamp(wrap, L('KENA!', 'PUNISHED!'), 'gold');
      else if (cls === 'best' && big && help.feedback) stamp(wrap, L('MANTAP!', 'GREAT!'), 'good');
      else if (cls === 'best' && help.feedback) sfx('good');
    }
    if (help.feedback) {
      const tip = ['best', 'good', 'inaccuracy'].includes(cls) ? openingTip(board.chess, mv, seenTips) : null;
      const tipHtml = tip ? `<p class="tip">${icon('bulb')}<span>${tip}</span></p>` : '';
      if (oppErred && (cls === 'best' || cls === 'good')) talk(L('Lawan salah langkah, dan kamu langsung manfaatin!', 'They slipped, and you punished it right away!') + tipHtml, 'wow');
      else if (cls === 'book') {
        const op = openingName(board.chess);
        talk(L(`<b>Langkah teori.</b> Ini opening standar yang udah dimainkan ribuan master${op ? `: <b>${op}</b>` : ''}.`, `<b>Book move.</b> Standard opening theory played by countless masters${op ? `: <b>${op}</b>` : ''}.`) + tipHtml, 'happy');
      }
      else if (cls === 'best') talk(pick(L(PRAISE)) + tipHtml, 'happy');
      else if (cls === 'good') talk(L('Langkah bagus.', 'Good move.') + tipHtml, 'happy');
      else {
        const head = { inaccuracy: L('Kurang akurat (?!)', 'Inaccuracy (?!)'), mistake: L('Kesalahan (?)', 'Mistake (?)'), miss: L('Kesempatan lewat', 'Missed chance'), blunder: 'Blunder (??)' }[cls];
        const mood = { inaccuracy: 'think', mistake: 'worried', miss: 'think', blunder: 'sad' }[cls];
        talk(`<b>${head}.</b> ${entry.text}${tipHtml}`, mood, cls === 'blunder' ? 'bad' : '');
        board.setLayer('coach', entry.shapes);
      }
    } else if (!mate && !chat) talk(L('Fokus! Review-nya nanti setelah game selesai.', "Focus! You'll get the review after the game."), 'think');
    render();
    saveGame();
    nextTurn();
  };

  function checkEnd() {
    const c = board.chess;
    if (!c.isGameOver()) return false;
    const result = c.isCheckmate() ? (c.turn() === me ? 'loss' : 'win') : 'draw';
    const why = c.isCheckmate() ? L('Skakmat', 'Checkmate') : c.isStalemate() ? L('Pat, hasilnya remis', 'Stalemate') : c.isThreefoldRepetition() ? L('Posisi berulang 3 kali', 'Threefold repetition')
      : c.isInsufficientMaterial() ? L('Bidak nggak cukup buat mat', 'Insufficient material') : L('Aturan 50 langkah', '50-move rule');
    finish(result, why);
    return true;
  }

  let showResult = () => {};
  let endNote = '';
  function finish(result, why, resigned = false) {
    if (over) return;
    over = true;
    clock?.stop();
    busy = true;
    board.setUser(null);
    board.layers.coach = [];
    const finalPgn = board.chess.pgn();
    const mate = board.chess.isCheckmate();
    setTimeout(() => {
      if (gone) return;
      if (result === 'win') { stamp(wrap, mate ? L('SKAKMAT #', 'CHECKMATE #') : L('MENANG!', 'YOU WIN!'), 'mate', { big: true, hold: 1500 }); confetti(); sfx('win'); }
      else if (result === 'loss') { stamp(wrap, resigned ? L('MENYERAH', 'RESIGNED') : L('SKAKMAT #', 'CHECKMATE #'), 'bad', { big: true, hold: 1200 }); sfx('lose'); }
      else { stamp(wrap, L('REMIS', 'DRAW'), 'info', { big: true, hold: 1200 }); }
    }, mate ? 500 : 0);
    showResult = () => {
      board.onMove = () => {};
      $('.moves').classList.remove('hidden');
      board.chess.loadPgn(finalPgn);
      board.layers.coach = [];
      board.setUser(null);
      renderResult(result, why);
    };
    // the full Game Review (#/review/last) reads this
    store.lastGame = { pgn: finalPgn, color, bot: bot.id, botName: bot.name, elo: bot.elo, result, why, startPly: opts.startPly || 0, date: new Date().toISOString().slice(0, 10) };
    save();
    endNote = opts.onEnd?.(result, { usedHelp, why, resigned, pgn: finalPgn, review: Object.values(review) }) || '';
    if (chat) { chat.end(result); endNote += chat.summary(); }
    renderResult(result, why);
  }

  function renderResult(result, why) {
    const entries = Object.values(review);
    const count = (k) => entries.filter((e) => e.cls === k).length;
    const crown = result === 'win' && !usedHelp;
    const title = { win: crown ? L('Menang tanpa bantuan!', 'Won with no help!') : L('Kamu menang!', 'You won!'), loss: L('Kalah kali ini', 'Lost this one'), draw: L('Remis', 'Draw') }[result];
    const bad = entries.filter((e) => ['blunder', 'mistake', 'miss'].includes(e.cls));
    const kind = (c) => (c === 'miss' ? L('kesempatan lewat', 'missed chance') : c === 'blunder' ? 'blunder' : L('kesalahan', 'mistake'));
    const list = bad.map((e, i) => `<li><button class="link" data-i="${i}">${L('Langkah', 'Move')} ${Math.floor(e.ply / 2) + 1}: <b>${e.san}${MARK[e.cls] || ''}</b></button> <span class="muted">${kind(e.cls)}</span></li>`).join('');
    const actions = (opts.endActions || []).map((a, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-act="${i}">${a.label}</button>`).join('');
    const chip = (k, txt, i) => `<span class="${k}" style="--i:${i}">${txt}</span>`;
    talk(`<h3>${crown ? icon('crown') : ''} ${title}</h3><p class="muted">${why}</p>${endNote}
      <div class="summary">${count('book') ? chip('book', `${icon('book')} ${count('book')} ${L('teori', 'book')}`, 0) : ''}${chip('best',`★ ${count('best')} ${L('terbaik', 'best')}`, 0)}${chip('inaccuracy', `?! ${count('inaccuracy')}`, 1)}${chip('mistake', `? ${count('mistake')}`, 2)}${chip('miss', `✗ ${count('miss')} ${L('terlewat', 'missed')}`, 3)}${chip('blunder', `?? ${count('blunder')}`, 4)}</div>
      <a class="btn gold rv-go" href="#/review/last">${icon('chart')} ${L('Analisis game lengkap', 'Full game review')}</a>
      ${bad.length ? `<p>${L('Atau langsung coba lagi momen pentingnya:', 'Or jump straight into the key moments:')}</p><ol class="review">${list}</ol>` : `<p>${L('Nggak ada kesalahan besar. Mantap!', 'No big mistakes. Well played!')}</p>`}
      <div class="row">${actions}</div>`, result === 'win' ? 'wow' : result === 'draw' ? 'think' : 'sad', result);
    coachEl.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => { const a = opts.endActions[+b.dataset.act]; a.fn ? a.fn() : (location.hash = a.href); }));
    coachEl.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => retry(bad[+b.dataset.i])));
    render();
  }

  // Replay a mistake position and let the player find a better move.
  function retry(e) {
    const backHtml = `<div class="row"><button class="btn" data-back>${icon('left')} ${L('Balik ke hasil', 'Back to results')}</button></div>`;
    let fails = 0;
    $('.moves').classList.add('hidden');
    board.load(e.fenBefore);
    board.layers.coach = [];
    board.setUser(color);
    talk(`<b>Retry:</b> ${L(`Di sini kamu main <b>${e.san}</b>.`, `Here you played <b>${e.san}</b>.`)} ${e.text || ''} ${L('Cari langkah yang lebih bagus!', 'Find a better move!')}${backHtml}`, 'think');
    const wireBack = () => (coachEl.querySelector('[data-back]').onclick = () => showResult());
    wireBack();
    board.onMove = async (mv) => {
      board.setUser(null);
      const uci = mv.from + mv.to + (mv.promotion || '');
      let ok = uci === e.best;
      if (!ok && !board.chess.isGameOver()) {
        const [l] = await coachAnalyse(mv.after);
        ok = winChance(e.bestScore) - winChance(-l.score) < 0.08;
      } else if (!ok) ok = board.chess.isCheckmate();
      if (gone) return;
      if (ok) {
        stamp(wrap, L('BENAR!', 'CORRECT!'), 'good');
        talk(L(`<b>${mv.san}</b>, betul! Itu jauh lebih bagus.`, `<b>${mv.san}</b>, correct! Much better.`) + backHtml, 'wow');
      } else {
        fails++;
        sfx('bad');
        board.undo();
        board.setUser(color);
        if (fails >= 2) board.setLayer('coach', [{ orig: e.best.slice(0, 2), dest: e.best.slice(2, 4), brush: 'green' }]);
        talk(`${L('Belum pas.', 'Not quite.')} ${fails >= 2 ? L('Ikuti panah hijau.', 'Follow the green arrow.') : L('Coba lagi!', 'Try again!')}${backHtml}`, 'worried');
      }
      wireBack();
    };
  }

  $('.tools').onclick = async (ev) => {
    const a = ev.target.closest('button')?.dataset.a;
    if (!a || over) return;
    if (a === 'threat') { showThreats = !showThreats; if (showThreats) usedHelp = true; render(); return; }
    if (a === 'resign') {
      const ok = await confirmBox({
        title: L('Nyerah nih?', 'Resign?'),
        text: L(`${bot.name} bakal dapat poin penuh. Masih ada peluang balik lho, yakin?`, `${bot.name} takes the full point. There may still be a comeback, are you sure?`),
        ok: L('Ya, nyerah', 'Yes, resign'), cancel: L('Lanjut main', 'Keep playing'), danger: true, icon: 'flag',
      });
      if (ok && !over && !gone) finish('loss', L('Kamu menyerah', 'You resigned'), true);
      return;
    }
    if (busy || board.chess.turn() !== me) return;
    const now = board.chess.history().length;
    if (a === 'hint' && (help.hints > 0 || hintPly === now)) {
      // first press names the idea (that's the hint you pay for), a second press in the same position adds the arrow
      const first = hintPly !== now;
      if (first) { hintPly = now; help.hints--; usedHelp = true; opts.onHelp?.(help); }
      const [l] = await pre;
      if (gone || over || board.chess.history().length !== now) return;
      if (first) talk(`${hintNudge(board.chess.fen(), l.move)} ${L('Masih buntu? Tekan <b>Hint</b> lagi buat lihat panahnya.', 'Still stuck? Press <b>Hint</b> again for the arrow.')}`, 'think');
      else {
        board.setLayer('hint', [{ orig: l.move.slice(0, 2), dest: l.move.slice(2, 4), brush: 'green' }]);
        talk(L('Coba ikuti panah hijau. Pikirin juga <i>kenapa</i> itu langkah bagus.', 'Try the green arrow. And think about <i>why</i> it works.'), 'happy');
      }
    }
    if (a === 'undo' && help.undo > 0 && board.chess.history().length >= 2) {
      help.undo--; usedHelp = true; opts.onHelp?.(help);
      const n = board.chess.history().length;
      board.undo(2);
      hintPly = -1;
      if (help.feedback) planLine(null);
      for (const k of Object.keys(review)) if (+k >= n - 2) delete review[k];
      for (const k of botBook) if (k >= n - 2) botBook.delete(k);
      lastScore = null;
      board.layers.hint = []; board.layers.coach = [];
      pre = coachAnalyse(board.chess.fen());
      pre.then((l) => { if (!gone && help.feedback && l[0]) setEval(l[0].score); });
      board.setUser(color);
      talk(L('Langkah ditarik. Coba lagi!', 'Move taken back. Try again!'), 'happy');
    }
    render();
  };

  const greet = opts.greet || (opts.pgn ? L('Lanjut game tadi. Semangat!', 'Picking up where you left off. You got this!')
    : L(`Lawanmu <b>${bot.name}</b> (${bot.elo}). Kamu pegang <b>${sideName(color)}</b>. Gas!`, `You're facing <b>${bot.name}</b> (${bot.elo}). You have <b>${sideName(color)}</b>. Let's go!`));
  if (chat) chat.say(greet); // on stream Pino talks in chat, the bubble waits for the result card
  else talk(greet, 'happy');
  if (help.feedback) setEval(0);
  if (help.feedback && board.chess.turn() === me) planLine(board.chess.history().length ? L('Giliranmu, aku nunggu.', "Your move, I'm waiting.") : L('Kamu duluan. Aku siap!', "You go first. I'm ready!"));
  render();
  const intro = opts.intro
    ? versus({ name: L('Kamu', 'You'), sub: sideName(color), av: youAvatar(), color: '#5cc8ff' }, { name: bot.name, sub: `${bot.elo}`, av: avatar(bot.av), color: bot.legend ? '#ffb347' : '#ff6b6b' })
    : Promise.resolve();
  intro.then(() => { if (!gone) nextTurn(); });
  // leaving or refreshing mid-game keeps the time already spent, so walking away is no free thinking time
  const keepTime = () => { if (clock && !over && board.chess.history().length) saveGame(); };
  addEventListener('pagehide', keepTime);
  return () => { keepTime(); removeEventListener('pagehide', keepTime); gone = true; clearTimeout(quipT); clock?.stop(); chat?.destroy(); board.destroy(); };
}

/** #/play (pick opponent) and #/play/game */
export function playScreen(app, sub) {
  return sub === 'game' ? playGame(app) : setup(app, sub === 'stream');
}

let tab = 'bots';
function setup(app, streamFirst) {
  // your level, same formula as the home rank: puzzle rating and strongest bot beaten
  const me = skillScore();
  const fit = BOTS.find((b) => b.elo >= me - 60) || BOTS.at(-1);
  let sel = findBot(store.lastBot) || fit, color = 'white', assisted = !streamFirst, stream = !!streamFirst, level = null, tc = store.lastTc ?? DEFAULT_TC;
  const levelsOf = (b) => LEVELS.filter((x) => x < b.elo - 100);
  const pickLevel = (b) => { const ls = levelsOf(b); return ls.length ? ls.reduce((a, x) => (Math.abs(x - me) < Math.abs(a - me) ? x : a)) : null; };
  if (sel.legend) level = pickLevel(sel);
  if (sel.legend) tab = 'legends';
  const crowns = store.crowns;
  const br = botRating();
  const helpNote = () => (stream
    ? L('Kamu lagi live. Penonton di chat kasih saran langkah, ada yang jago, ada yang asal. Pilih sendiri mana yang bener. Nggak ngaruh ke rating.', "You're live. Chat suggests moves, some smart, some trolling. You decide who's right. Rating stays put.")
    : assisted
    ? L('Hint, undo, peringatan blunder, panah ancaman, eval bar, dan masukan tiap langkah. Nggak ngaruh ke rating.', 'Hints, undo, blunder warnings, threat arrows, eval bar, and feedback on every move. Rating stays put.')
    : L(`Kayak game beneran. Pino diam sampai game selesai, lalu kasih review. Dihitung ke rating bot kamu (${shown(br.r, br.rd)}).`, `Like a real game. Pino stays quiet until the end, then reviews it. Counts toward your bot rating (${shown(br.r, br.rd)}).`));
  app.innerHTML = `<section class="page">
    <div class="page-head"><h1 class="grow">${L('Main vs Bot', 'Play a Bot')}</h1>
      <div class="tabs"><button data-t="bots">${icon('swords')}${L('Bot latihan', 'Training bots')}</button><button data-t="legends">${icon('crown')}${L('Legenda', 'Legends')}</button><a class="tab-link" href="#/online">${icon('user')}${L('Online', 'Online')}</a></div></div>
    <div class="setup">
      <div class="setup-left"><div class="bots stagger"></div></div>
      <div class="detail"></div>
    </div></section>`;
  const $ = (s) => app.querySelector(s);
  const drawBots = () => {
    app.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const row = (b, i) => `<button class="bot ${b === sel ? 'sel' : ''}" data-id="${b.id}" style="--i:${i}">
      ${avatar(b.av)}<b>${b.name}</b><span class="elo">${b.elo}</span>
      ${b === fit ? `<span class="fit">${L('pas buatmu', 'your level')}</span>` : ''}<span class="crown">${crowns[b.id] === 2 ? icon('crown') : crowns[b.id] === 1 ? icon('star') : ''}</span></button>`;
    let n = 0;
    $('.bots').innerHTML = tab === 'bots' ? BOTS.map(row).join('')
      : LEGEND_GROUPS.map(([h, ids]) => `<h4 class="bots-head">${L(h)}</h4>${LEGEND_BOTS.filter((b) => ids.includes(b.id)).map((b) => row(b, n++)).join('')}`).join('');
  };
  const drawDetail = () => {
    $('.detail').innerHTML = `<div class="detail-head">${avatar(sel.av)}<div><h2>${sel.name}</h2>
        <span class="chip">${icon('bolt')} ${level || sel.elo}</span> ${sel.tag ? `<span class="tag">${L(sel.tag)}</span>` : ''}
        ${rivalOf(sel.id) ? `<p class="h2h-line">${icon('swords')} ${L('Rekor kalian', 'Your record')}: ${recordText(rivalOf(sel.id))}</p>` : ''}</div></div>
      <div class="bio">${L(sel.bio)}${sel.era ? `<p class="note">${L('Zaman dia belum ada rating Elo. Angka di atas itu perkiraan kekuatan bot ini, bukan rating asli.', 'There was no Elo rating in their day. The number above is this bot\'s estimated strength, not a real rating.')}</p>` : ''}${sel.legend ? `<p class="note">${L(LEGEND_NOTE)}</p>` : `<p class="note">${L('Menang tanpa bantuan dapat mahkota. Udah dapat? Naik ke bot berikutnya.', 'Win with no help to earn a crown, then move up to the next bot.')}</p>`}</div>
      <div class="opts">
        <div class="seg" data-k="color"><button data-v="white" class="${color === 'white' ? 'on' : ''}">${icon('king')}${L('Putih', 'White')}</button><button data-v="black" class="${color === 'black' ? 'on' : ''}">${icon('king', 'dark')}${L('Hitam', 'Black')}</button><button data-v="random" class="${color === 'random' ? 'on' : ''}">${icon('dice')}${L('Acak', 'Random')}</button></div>
        ${sel.legend && levelsOf(sel).length ? `<p class="muted small">${L('Kekuatan lawan (opening & gayanya tetap sama)', 'Strength (same openings and style)')}</p><div class="seg" data-k="level">${levelsOf(sel).map((x) => `<button data-v="${x}" class="${level === x ? 'on' : ''}">${x}</button>`).join('')}<button data-v="" class="${level ? '' : 'on'}">${L('Asli', 'Full')}</button></div>` : ''}
        ${tcPicker(tc)}
        <div class="seg" data-k="help"><button data-v="1" class="${assisted ? 'on' : ''}">${icon('buoy')}${L('Dibantu', 'Assisted')}</button><button data-v="0" class="${assisted || stream ? '' : 'on'}">${icon('fire')}${L('Tanpa bantuan', 'No help')}</button><button data-v="s" class="${stream ? 'on' : ''}">${icon('live')}${L('Streamer', 'Streamer')}</button></div>
        <p class="muted small"><span class="help-note">${helpNote()}</span> <a class="link" href="#/leaderboard">${L('Klasemen', 'Standings')}</a> · <a class="link" href="#/review/new">${L('Analisis', 'Analysis')}</a></p>
      </div>
      <button class="btn primary big" data-go>${icon('play')} ${L('Mulai main', 'Start game')}</button>`;
  };
  drawBots(); drawDetail();
  app.querySelector('.tabs').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.t === tab) return;
    tab = b.dataset.t;
    drawBots();
  };
  $('.bots').onclick = (e) => {
    const b = e.target.closest('.bot');
    if (!b) return;
    sel = findBot(b.dataset.id);
    level = sel.legend ? pickLevel(sel) : null;
    sfx('pop');
    app.querySelectorAll('.bot').forEach((x) => x.classList.toggle('sel', x === b));
    drawDetail();
  };
  const start = () => {
    const c = color === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : color;
    store.lastBot = sel.id;
    store.lastTc = tc;
    store.current = { bot: sel.id, color: c, assisted, stream, pgn: '', level, tc };
    save();
    location.hash = '#/play/game';
  };
  $('.detail').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.go !== undefined) {
      leaveRated().then((go) => go && start());
      return;
    }
    const seg = b.closest('.seg');
    if (!seg) return;
    seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    if (seg.dataset.k === 'color') color = b.dataset.v;
    else if (seg.dataset.k === 'tc') tc = b.dataset.v;
    else if (seg.dataset.k === 'level') { level = +b.dataset.v || null; drawDetail(); }
    else { assisted = b.dataset.v === '1'; stream = b.dataset.v === 's'; $('.help-note').textContent = helpNote(); }
  };
  return null;
}

function playGame(app) {
  const cur = store.current;
  const found = cur && findBot(cur.bot, cur.elo);
  // a legend at a chosen strength keeps its openings and style, only plays weaker
  const bot = found && cur.level ? { ...found, elo: cur.level } : found;
  if (!bot) { store.current = null; location.hash = '#/play'; return null; }
  cur.bot = bot.id;
  const help = cur.assisted
    ? { warn: Infinity, hints: Infinity, undo: Infinity, threats: true, feedback: true }
    : { warn: 0, hints: 0, undo: 0, threats: false, feedback: false };
  const tc = tcOf(cur.tc);
  let clipId = null;
  return mountGame(app, {
    bot, color: cur.color, pgn: cur.pgn, help, stream: !!cur.stream, startPly: cur.startPly || 0,
    clock: tc?.base ? { ...tc, times: cur.clock } : null,
    intro: !cur.started,
    greet: cur.started ? null : cur.stream ? L(`Kamu <b>live</b> lawan <b>${bot.name}</b>, pegang <b>${sideName(cur.color)}</b>. Chat bakal ngasih saran. Ada yang jago, ada yang asal. Kamu yang mutusin.`, `You're <b>live</b> vs <b>${bot.name}</b> with <b>${sideName(cur.color)}</b>. Chat will backseat. Some of them know chess, some don't. You decide.`) : cur.fromArchive ? L(`Posisinya dari game legendaris. Sekarang kamu pegang <b>${sideName(cur.color)}</b> lawan <b>${bot.name}</b>. Bisa lebih bagus dari aslinya?`, `This position is from a legendary game. Now you have <b>${sideName(cur.color)}</b> against <b>${bot.name}</b>. Can you beat the original?`)
      : rivalGreeting(bot) && `${rivalGreeting(bot)} ${L(`Kamu pegang <b>${sideName(cur.color)}</b>.`, `You have <b>${sideName(cur.color)}</b>.`)}`,
    onSave: (pgn, times) => { cur.pgn = pgn; cur.clock = times; cur.started = true; save(); },
    onEnd: (result, { usedHelp, why, resigned, pgn, review }) => {
      store.current = null;
      let note = '';
      if (isRated(cur)) {
        const d = rateBot(bot.elo, result === 'win' ? 1 : result === 'draw' ? 0.5 : 0);
        const { r, rd } = botRating();
        note = `<p class="rating-change">${L('Rating bot', 'Bot rating')}: <b>${shown(r, rd)}</b> <span class="${d >= 0 ? 'green' : 'red'}">(${d >= 0 ? '+' : ''}${d})</span></p>`;
      } else if (!cur.fromArchive) note = `<p class="rating-change muted">${cur.stream ? L('Mode streamer, rating nggak berubah.', 'Streamer game, rating unchanged.') : L('Mode dibantu, rating nggak berubah.', 'Assisted game, rating unchanged.')}</p>`;
      if (!cur.fromArchive) clipId = printClip({ bot, color: cur.color, result, why, resigned, pgn, review, level: cur.level, startPly: cur.startPly || 0 });
      if (clipId && store.lastGame) store.lastGame.clip = clipId; // one analysis, cached on the clip
      store.games++;
      if (result === 'win') {
        store.wins++;
        if (!cur.fromArchive) {
          store.bestBot = Math.max(store.bestBot, bot.elo);
          if (!cur.level) store.crowns[bot.id] = Math.max(store.crowns[bot.id] || 0, usedHelp || cur.stream ? 1 : 2);
        }
      }
      save();
      bumpDaily('games');
      return note;
    },
    endActions: [
      ...(cur.fromArchive ? [] : [{ label: `${icon('paper')} ${L('Baca koranmu', 'Read your paper')}`, fn: () => { location.hash = clipId ? `#/paper/${clipId}` : '#/paper'; } }]),
      cur.fromArchive
        ? { label: L('Balik ke arsip', 'Back to archive'), href: `#/archive/${cur.fromArchive}` }
        : { label: L('Main lagi', 'Play again'), fn: () => { store.current = { ...cur, pgn: '', clock: null, started: false }; save(); restart(); } },
      { label: L('Ganti lawan', 'New opponent'), href: '#/play' },
    ],
  });
}
