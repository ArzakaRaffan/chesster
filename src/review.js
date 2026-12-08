// Game Review (#/review/last or #/review/<clipId>): one Stockfish pass over a finished bot game, then chess.com-style
// move labels (brilliant … blunder), accuracy, an eval graph, phase grades, and "try again" on the key moments.
import { Chess } from 'chess.js';
import { Board, gameHtml } from './board.js';
import { analyse } from './engine.js';
import { winChance, classify, explain, motif, hanging, VALUE, sanOf } from './coach.js';
import { isBook, openingName } from './data/book.js';
import { store, save } from './store.js';
import { findBot } from './play.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { avatar, youAvatar } from './avatars.js';
import { badge, stamp, sfx } from './fx.js';

const KINDS = {
  brilliant: ['!!', 'Brilian', 'Brilliant'],
  great: ['!', 'Hebat', 'Great'],
  best: ['★', 'Terbaik', 'Best'],
  excellent: ['✓', 'Keren', 'Excellent'],
  good: ['•', 'Oke', 'Good'],
  book: [null, 'Teori', 'Book'],
  inaccuracy: ['?!', 'Kurang akurat', 'Inaccuracy'],
  mistake: ['?', 'Kesalahan', 'Mistake'],
  miss: ['✗', 'Kesempatan lewat', 'Miss'],
  blunder: ['??', 'Blunder', 'Blunder'],
};
const ORDER = Object.keys(KINDS);
const BAD = ['inaccuracy', 'mistake', 'miss', 'blunder'];
const LOUD = ['brilliant', 'great', ...BAD]; // marked in the move list and on the graph
const sym = (k) => KINDS[k][0] || icon('book');
const kname = (k) => L(KINDS[k][1], KINDS[k][2]);
const chip = (k) => `<span class="rv-sym ${k}">${sym(k)}</span>`;
const label = (j) => `${Math.floor(j / 2) + 1}${j % 2 ? '…' : '.'}`;
const uciOf = (m) => m.from + m.to + (m.promotion || '');
const mateOf = (s) => (Math.abs(s) > 90000 ? Math.sign(s) * (100000 - Math.abs(s)) : undefined);
const PHASES = [['Pembukaan', 'Opening'], ['Tengah', 'Middlegame'], ['Akhir', 'Endgame']];

// lichess accuracy: per-move from the drop in win% (0-100), game = average of mean and harmonic mean
const wp = (s) => 50 + 50 * winChance(s);
const moveAcc = (sB, sA) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, wp(sB) - wp(sA))) - 3.1669));
const gameAcc = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length + a.length / a.reduce((x, y) => x + 1 / Math.max(1, y), 0)) / 2 : null);
// ponytail: rough accuracy -> rating curve (vs bots, one game). Labelled an estimate in the UI.
const PERF = [[0, 100], [40, 250], [50, 400], [60, 650], [70, 950], [78, 1250], [85, 1600], [90, 1900], [94, 2250], [97, 2600], [100, 2900]];
const perf = (acc) => {
  for (let i = 1; i < PERF.length; i++) {
    const [a0, r0] = PERF[i - 1], [a1, r1] = PERF[i];
    if (acc <= a1) return Math.round((r0 + ((acc - a0) / (a1 - a0)) * (r1 - r0)) / 50) * 50;
  }
  return 2900;
};
const grade = (acc) => (acc == null ? null : acc >= 90 ? 'best' : acc >= 80 ? 'excellent' : acc >= 65 ? 'good' : acc >= 50 ? 'inaccuracy' : 'mistake');
const pct = (a) => (a == null ? '–' : a.toFixed(1));
const evText = (sw) => {
  const m = mateOf(sw);
  if (m === 0) return '#';
  if (m !== undefined) return `${m > 0 ? '' : '-'}M${Math.abs(m)}`;
  return `${sw > 0 ? '+' : ''}${(sw / 100).toFixed(1)}`;
};

/** A piece (not pawn/king) left en prise on purpose, and the opponent really can take it. */
function isSac(mv) {
  if ('pk'.includes(mv.piece)) return false;
  if (mv.captured && VALUE[mv.captured] >= VALUE[mv.piece]) return false;
  const c = new Chess(mv.after);
  if (c.isGameOver() || !hanging(c, mv.color).includes(mv.to)) return false;
  return c.moves({ verbose: true }).some((m) => m.to === mv.to);
}

/** Label every ply. an[i] = [score for side to move, best uci, 2nd-best score] at position i. */
function judge(H, an) {
  const R = [];
  let bookTo = -1;
  for (let i = 0; i < H.length; i++) {
    const mv = H[i], uci = uciOf(mv);
    const [sB, best, s2] = an[i];
    const sA = -an[i + 1][0];
    const wb = winChance(sB), wa = winChance(sA);
    const drop = Math.max(0, wb - wa);
    const prev = R[i - 1];
    const recapture = i > 0 && H[i - 1].captured && H[i - 1].to === mv.to;
    let k;
    if (i < 30 && bookTo === i - 1 && drop < 0.1 && isBook(mv.after)) { k = 'book'; bookTo = i; }
    else if (drop < 0.03 && wb < 0.85 && wa > -0.2 && isSac(mv)) k = 'brilliant';
    else if (uci === best && s2 != null && wb - winChance(s2) >= 0.3 && Math.abs(wb) < 0.9 && !recapture && !new Chess(mv.before).inCheck()) k = 'great';
    else if (uci === best || drop < 0.01) k = 'best';
    else if (prev && prev.drop >= 0.2 && drop >= 0.15 && wa > -0.3) k = 'miss';
    else if (drop < 0.03) k = 'excellent';
    else if (drop < 0.1) k = 'good';
    else k = classify(drop);
    R.push({ k, drop, uci, best, acc: moveAcc(sB, sA) });
  }
  return { R, bookTo };
}

/** Where to read the game from. 'last' prefers its printed clip so the analysis is cached once. */
function holderOf(id) {
  const clips = store.clips || [];
  if (id === 'last' || !id) {
    const g = store.lastGame;
    const clip = g?.clip && clips.find((c) => c.id === g.clip);
    return g ? { h: clip || g, start: g.startPly || 0, back: '#/play' } : null;
  }
  const c = clips.find((x) => x.id === id);
  return c ? { h: c, start: c.startPly || 0, back: `#/paper/${c.id}` } : null;
}

export function reviewScreen(app, id) {
  const found = holderOf(id);
  const H = [];
  if (found) { const c = new Chess(); try { c.loadPgn(found.h.pgn); H.push(...c.history({ verbose: true })); } catch { /* bad pgn */ } }
  if (!found || !H.length) {
    app.innerHTML = `<section class="page"><div class="page-head"><div class="grow"><h1>${L('Analisis Game', 'Game Review')}</h1></div></div>
      <div class="empty"><p>${L('Belum ada game buat dianalisis. Selesaikan satu game lawan bot dulu.', 'No game to review yet. Finish a game against a bot first.')}</p>
      <a class="btn primary" href="#/play">${icon('swords')} ${L('Main lawan bot', 'Play a bot')}</a></div></section>`;
    return null;
  }
  const { h: g, back } = found;
  const N = H.length;
  const start = Math.min(found.start, N);
  const sans = H.map((m) => m.san);
  const fens = [H[0].before, ...H.map((m) => m.after)];
  const color = g.color === 'black' ? 'black' : 'white';
  const me = color[0], opp = me === 'w' ? 'b' : 'w';
  const botAv = avatar(findBot(g.bot, g.elo)?.av || g.bot);
  const botName = g.botName || 'Bot';

  app.innerHTML = gameHtml({
    cls: 'rv',
    ev: true,
    top: '<div class="pbar p-top"></div>',
    bottom: '<div class="pbar p-bot"></div>',
    panel: `<div class="panel-head"><a href="${back}" class="back">${icon('left')}</a><h2>${L('Analisis Game', 'Game Review')}</h2><span class="rv-ev"></span></div>
      <div class="rv-graph" role="slider" aria-label="${L('Grafik evaluasi', 'Evaluation graph')}"></div>
      <div class="coach"></div>
      <div class="ctrl">
        <button data-c="first" title="${L('Awal', 'Start')}">${icon('first')}</button>
        <button data-c="prev" title="${L('Mundur', 'Back')}">${icon('prev')}</button>
        <button data-c="sum" title="${L('Ringkasan', 'Summary')}">${icon('chart')}</button>
        <button data-c="next" title="${L('Maju', 'Forward')}">${icon('next')}</button>
        <button data-c="last" title="${L('Akhir', 'End')}">${icon('last')}</button>
        <button data-c="flip" title="${L('Balik papan', 'Flip board')}">${icon('flip')}</button>
      </div>
      <ol class="moves"></ol>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'), { orientation: color });
  board.setUser(null);
  let an = Array.isArray(g.an) && g.an.length === N + 1 ? g.an : [];
  let R = null, bookTo = -1, ply = N, view = 'sum', mode = null, gone = false;
  const cycle = {};
  board.setMoves(sans);

  // ---------- stats (only plies from `start`, i.e. moves you actually played) ----------
  let S = null;
  function stats() {
    const openEnd = Math.min(30, Math.max(16, bookTo + 5));
    const phaseOf = (j) => (H[j].before.split(' ')[0].replace(/[pkPK\d/]/g, '').length <= 6 ? 2 : j < openEnd ? 0 : 1);
    const side = (c) => {
      const js = [];
      for (let j = start; j < N; j++) if (H[j].color === c) js.push(j);
      const count = Object.fromEntries(ORDER.map((k) => [k, js.filter((j) => R[j].k === k).length]));
      const phase = [0, 1, 2].map((p) => gameAcc(js.filter((j) => phaseOf(j) === p).map((j) => R[j].acc)));
      return { js, count, acc: gameAcc(js.map((j) => R[j].acc)), phase };
    };
    S = { [me]: side(me), [opp]: side(opp) };
  }

  // ---------- drawing ----------
  const whiteScore = (i) => (i % 2 ? -an[i][0] : an[i][0]);
  function drawBars() {
    const accChip = (c) => (S?.[c].acc != null ? `<span class="chip">${pct(S[c].acc)}%</span>` : '');
    const bar = (side) => (side === color
      ? `${youAvatar()}<span class="name">${L('Kamu', 'You')}</span><span class="right">${accChip(me)}</span>`
      : `${botAv}<span class="name">${botName}</span><span class="elo">${g.elo || ''}</span><span class="right">${accChip(opp)}</span>`);
    const o = board.orientation;
    $('.pbar.p-bot').innerHTML = bar(o);
    $('.pbar.p-top').innerHTML = bar(o === 'white' ? 'black' : 'white');
  }

  function drawGraph() {
    const n = Math.max(1, N);
    const ys = an.map((_, i) => 50 - 50 * winChance(whiteScore(i)));
    const pts = ys.map((y, i) => `${i},${y.toFixed(1)}`).join(' ');
    const dots = R ? R.map((r, j) => (j >= start && LOUD.includes(r.k) && r.k !== 'inaccuracy'
      ? `<i class="rv-dot k-${r.k}" style="left:${((j + 1) / n) * 100}%;top:${ys[j + 1]}%" title="${label(j)} ${sans[j]}"></i>` : '')).join('') : '';
    $('.rv-graph').innerHTML = `<svg viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true">
      ${ys.length > 1 ? `<polygon points="0,100 ${pts} ${ys.length - 1},100"/>` : ''}<line x1="0" x2="${n}" y1="50" y2="50"/></svg>${dots}<i class="rv-cur"></i>`;
    placeCursor();
  }
  const placeCursor = () => { const c = $('.rv-cur'); if (c) c.style.left = `${(ply / Math.max(1, N)) * 100}%`; };

  function drawMoves() {
    let html = '';
    for (let i = 0; i < N; i += 2) {
      const cell = (j) => {
        if (j >= N) return '<span></span>';
        const k = R?.[j]?.k;
        const loud = k && j >= start && (LOUD.includes(k) || k === 'book');
        return `<span class="ply ${j === ply - 1 ? 'cur' : ''} ${j < start ? 'pre' : ''} ${loud ? `k-${k}` : ''}" data-p="${j}">${sans[j]}${loud && k !== 'book' ? `<i class="rv-mk">${KINDS[k][0]}</i>` : ''}</span>`;
      };
      html += `<li><span class="n">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}</li>`;
    }
    const ol = $('.moves');
    ol.innerHTML = html;
    ol.querySelector('.cur')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function drawEval() {
    if (!an[ply]) { $('.rv-ev').textContent = ''; return; }
    const sw = whiteScore(ply);
    const mine = board.orientation === 'white' ? sw : -sw;
    $('.evalbar div').style.height = `${50 + 50 * winChance(mine)}%`;
    $('.rv-ev').textContent = evText(sw);
  }

  // ---------- coach ----------
  const lineAt = (i) => (an[i]?.[1] ? [{ move: an[i][1], score: an[i][0], mate: mateOf(an[i][0]) }] : []);
  const talk = (html, mood) => { say(coachEl, html, mood); wireCoach(); };

  function summary() {
    const m = S[me], o = S[opp];
    const bad = m.js.filter((j) => BAD.includes(R[j].k));
    const worst = bad.sort((a, b) => R[b].drop - R[a].drop)[0];
    const phases = m.phase.map((a, p) => [a, p]).filter(([a]) => a != null);
    const weak = phases.length >= 2 ? phases.reduce((x, y) => (y[0] < x[0] ? y : x)) : null;
    const parts = [];
    if (!m.js.length) parts.push(L('Kamu belum sempat jalan di game ini.', "You didn't get to move in this game."));
    else if (!m.count.blunder && !m.count.mistake) parts.push(L('Bersih: nggak ada blunder atau kesalahan besar. Mantap!', 'Clean: no blunders or big mistakes. Nice!'));
    else if (worst != null) parts.push(L(`Momen penentunya di <b>${label(worst)} ${sans[worst]}</b>. Cek kenapa, lalu coba lagi.`, `The turning point was <b>${label(worst)} ${sans[worst]}</b>. See why, then try it again.`));
    if (m.count.brilliant) parts.push(L(`Ada ${m.count.brilliant} langkah brilian juga!`, `Plus ${m.count.brilliant} brilliant move${m.count.brilliant > 1 ? 's' : ''}!`));
    if (weak && weak[0] < 75) parts.push(L(`Fase terlemahmu: <b>${PHASES[weak[1]][0].toLowerCase()}</b>.`, `Weakest phase: <b>${PHASES[weak[1]][1].toLowerCase()}</b>.`));
    const rows = ORDER.map((k) => `<tr data-k="${k}"><td class="${m.count[k] ? '' : 'zero'}">${m.count[k]}</td><td>${chip(k)} ${kname(k)}</td><td class="${o.count[k] ? '' : 'zero'}">${o.count[k]}</td></tr>`).join('');
    const ph = PHASES.map((p, i) => `<tr><td>${grade(m.phase[i]) ? chip(grade(m.phase[i])) : '–'}</td><td>${L(p[0], p[1])}</td><td>${grade(o.phase[i]) ? chip(grade(o.phase[i])) : '–'}</td></tr>`).join('');
    const mood = m.acc == null ? 'think' : m.acc >= 80 ? 'wow' : m.acc >= 60 ? 'happy' : 'think';
    talk(`<h3>${L('Akurasi kamu', 'Your accuracy')}: ${pct(m.acc)}%</h3>
      <div class="row"><button class="btn primary" data-go="${start + 1}">${icon('play')} ${L('Mulai review', 'Start review')}</button>${worst != null ? `<button class="btn" data-go="${worst + 1}">${icon('target')} ${L('Momen penentu', 'Key moment')}</button>` : ''}</div>
      ${m.acc != null ? `<p>${L(`Main kayak pemain sekitar <b>${perf(m.acc)}</b>`, `You played like a <b>${perf(m.acc)}</b>`)} <span class="muted">(${L('perkiraan', 'estimate')})</span>. ${parts.join(' ')}</p>` : `<p>${parts.join(' ')}</p>`}
      <table class="rv-tab"><thead><tr><th>${youAvatar()}<b>${pct(m.acc)}</b></th><th>${L('Akurasi', 'Accuracy')}</th><th><b>${pct(o.acc)}</b>${botAv}</th></tr></thead>
      <tbody>${rows}</tbody><tfoot>${ph}</tfoot></table>`, mood);
    board.setLayer('rv', []);
  }

  function note(j) {
    const mv = H[j], r = R[j], mine = mv.color === me;
    const who = mine ? '' : `${botName}: `;
    const bestSan = r.best && r.best !== r.uci ? sanOf(mv.before, r.best) : null;
    const blue = bestSan ? [{ orig: r.best.slice(0, 2), dest: r.best.slice(2, 4), brush: 'blue' }] : [];
    let txt = '', shapes = [], btn = '', mood = 'happy';
    if (j < start) {
      txt = L('Langkah ini terjadi sebelum kamu ambil alih, jadi nggak dinilai.', 'This move came before you took over, so it is not graded.');
    } else if (r.k === 'book') {
      const op = openingName(board.chess); // the board sits right after this move
      txt = `${who}${L(`Langkah teori${op ? ` (<b>${op}</b>)` : ''}. Hafalan pembukaan kepakai!`, `Book move${op ? ` (<b>${op}</b>)` : ''}. Opening prep pays off!`)}`;
    } else if (BAD.includes(r.k) && mine) {
      const e = explain(mv.before, r.uci, lineAt(j), lineAt(j + 1), r.k === 'miss');
      txt = e.text;
      shapes = [...e.shapes, ...blue];
      btn = `<div class="row"><button class="btn primary" data-retry="${j}">${icon('reset')} ${L('Coba lagi', 'Try again')}</button></div>`;
      mood = r.k === 'blunder' ? 'sad' : 'worried';
    } else if (BAD.includes(r.k)) {
      const pun = an[j + 1]?.[1];
      const punSan = pun ? sanOf(mv.after, pun) : null;
      const got = H[j + 1] && (uciOf(H[j + 1]) === pun || ['brilliant', 'great', 'best', 'excellent'].includes(R[j + 1]?.k));
      txt = L(`${botName} salah langkah (${kname(r.k).toLowerCase()}).`, `${botName} slipped (${kname(r.k).toLowerCase()}).`);
      if (punSan) {
        txt += ' ' + L(`Hukumannya: <b>${punSan}</b>.`, `The punishment: <b>${punSan}</b>.`);
        txt += ' ' + (got ? L('Dan kamu nemu. Mantap!', 'And you found it. Nice!') : H[j + 1] ? L(`Kamu main <b>${sans[j + 1]}</b>, jadi kesempatannya lewat.`, `You played <b>${sans[j + 1]}</b>, so the chance slipped away.`) : '');
        shapes = [{ orig: pun.slice(0, 2), dest: pun.slice(2, 4), brush: 'green' }];
        if (!got && H[j + 1]) btn = `<div class="row"><button class="btn primary" data-punish="${j}">${icon('target')} ${L('Cari hukumannya', 'Find the punishment')}</button></div>`;
      }
      mood = 'wow';
    } else if (['brilliant', 'great', 'best'].includes(r.k)) {
      const m = motif(mv.before, r.uci);
      const lead = r.k === 'brilliant' ? L('Pengorbanan yang berani, dan benar! ', 'A bold sacrifice, and it works! ')
        : r.k === 'great' ? L('Ini satu-satunya langkah bagus di posisi ini. ', 'The only good move in this position. ') : '';
      txt = `${who}${lead}${m.text}`;
      shapes = m.shapes;
      mood = r.k === 'best' ? 'happy' : 'wow';
    } else {
      txt = `${who}${L(`Langkah ${kname(r.k).toLowerCase()}.`, `${kname(r.k)} move.`)}${bestSan ? ` ${L(`Yang terbaik menurut engine: <b>${bestSan}</b>.`, `Engine's best: <b>${bestSan}</b>.`)}` : ''}`;
      shapes = blue;
    }
    talk(`<p class="rv-head">${j >= start ? chip(r.k) : ''}<b>${label(j)} ${mv.san}</b>${j >= start ? ` <span class="k-${r.k}">${kname(r.k)}</span>` : ''}</p><p>${txt}</p>${btn}`, mood);
    board.setLayer('rv', shapes);
  }

  function wireCoach() {
    coachEl.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => goto(+b.dataset.go)));
    coachEl.querySelectorAll('[data-retry]').forEach((b) => (b.onclick = () => retry(+b.dataset.retry, true)));
    coachEl.querySelectorAll('[data-punish]').forEach((b) => (b.onclick = () => retry(+b.dataset.punish, false)));
    coachEl.querySelectorAll('[data-back]').forEach((b) => (b.onclick = () => goto(ply)));
    coachEl.querySelectorAll('tr[data-k]').forEach((tr) => (tr.onclick = () => {
      const k = tr.dataset.k;
      const js = [];
      for (let j = start; j < N; j++) if (R[j].k === k) js.push(j);
      if (!js.length) return;
      cycle[k] = ((cycle[k] ?? -1) + 1) % js.length;
      goto(js[cycle[k]] + 1);
    }));
  }

  // ---------- navigation ----------
  function show() {
    drawMoves();
    placeCursor();
    drawEval();
    $('[data-c=sum]').classList.toggle('on', view === 'sum');
    if (!R) return; // the progress bubble stays up while the engine works
    if (view === 'sum') summary();
    else if (ply === 0) { talk(L('Posisi awal. Tekan ▶ atau panah kanan buat maju.', 'Starting position. Press ▶ or the right arrow to step forward.'), 'happy'); board.setLayer('rv', []); }
    else note(ply - 1);
    if (ply > 0 && view !== 'sum' && ply - 1 >= start) badge(board.fx, board.el, H[ply - 1].to, board.orientation, R[ply - 1].k, sym(R[ply - 1].k));
  }

  function goto(p, stepped = false) {
    p = Math.max(0, Math.min(N, p));
    view = 'moves';
    board.setUser(null);
    board.onMove = () => {};
    if (stepped && !mode && p === ply + 1) board.move(sans[ply]);
    else board.setMoves(sans.slice(0, p));
    mode = null;
    ply = p;
    show();
  }

  // Replay a position and let the player find the better move (their own slip, or the punishment of the bot's).
  function retry(j, own) {
    const at = own ? j : j + 1;
    const best = an[at][1], bestS = an[at][0];
    const backBtn = `<div class="row"><button class="btn" data-back>${icon('left')} ${L('Balik ke review', 'Back to review')}</button></div>`;
    let fails = 0;
    mode = { at };
    board.setMoves(sans.slice(0, at));
    board.setLayer('rv', []);
    board.setUser(color);
    talk(`<b>${L('Coba lagi', 'Try again')}:</b> ${own
      ? L(`di sini kamu main <b>${sans[j]}</b>. Cari langkah yang lebih bagus!`, `here you played <b>${sans[j]}</b>. Find a better move!`)
      : L(`${botName} barusan main <b>${sans[j]}</b>. Cari langkah yang menghukumnya!`, `${botName} just played <b>${sans[j]}</b>. Find the move that punishes it!`)}${backBtn}`, 'think');
    board.onMove = async (mv) => {
      board.setUser(null);
      let ok = uciOf(mv) === best || board.chess.isCheckmate();
      if (!ok && !board.chess.isGameOver()) {
        const [l] = await analyse(mv.after, { depth: 11, movetime: 800 });
        ok = !!l && winChance(bestS) - winChance(-l.score) < 0.06;
      }
      if (gone || mode?.at !== at) return;
      if (ok) {
        stamp(board.wrap, L('BENAR!', 'CORRECT!'), 'good');
        talk(L(`<b>${mv.san}</b>, betul! Itu jauh lebih bagus.`, `<b>${mv.san}</b>, correct! Much better.`) + backBtn, 'wow');
      } else {
        fails++;
        sfx('bad');
        board.undo();
        board.setUser(color);
        if (fails >= 2 && best) board.setLayer('rv', [{ orig: best.slice(0, 2), dest: best.slice(2, 4), brush: 'green' }]);
        talk(`${L('Belum pas.', 'Not quite.')} ${fails >= 2 ? L('Ikuti panah hijau.', 'Follow the green arrow.') : L('Coba lagi!', 'Try again!')}${backBtn}`, 'worried');
      }
    };
  }

  $('.ctrl').onclick = (e) => {
    const a = e.target.closest('button')?.dataset.c;
    if (a === 'first') goto(0);
    if (a === 'last') goto(N);
    if (a === 'prev') goto(ply - 1);
    if (a === 'next') goto(ply + 1, true);
    if (a === 'sum' && R) { if (mode) goto(ply); view = 'sum'; show(); }
    if (a === 'flip') { board.cg.toggleOrientation(); drawBars(); board.drawShapes(); board.clearFx(); show(); }
  };
  $('.moves').onclick = (e) => { const p = e.target.closest('[data-p]'); if (p) goto(+p.dataset.p + 1); };
  $('.rv-graph').onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    goto(Math.round(((e.clientX - r.left) / r.width) * N));
  };
  const onKey = (e) => {
    if (e.target.closest?.('input')) return;
    if (e.key === 'ArrowRight') goto(ply + 1, true);
    if (e.key === 'ArrowLeft') goto(ply - 1);
    if (e.key === 'Home') goto(0);
    if (e.key === 'End') goto(N);
  };
  document.addEventListener('keydown', onKey);

  function ready() {
    ({ R, bookTo } = judge(H, an));
    stats();
    drawBars();
    drawGraph();
    show();
  }

  drawBars();
  if (an.length === N + 1) ready();
  else {
    say(coachEl, `<h3>${L('Pino lagi baca game-mu…', 'Pino is reading your game…')}</h3><p class="muted small">${L('Stockfish ngecek tiap langkah. Sekitar setengah menit.', 'Stockfish checks every move. About half a minute.')}</p>
      <div class="rv-prog"><i></i></div><small class="rv-n muted"></small>`, 'think');
    drawGraph();
    show();
    (async () => {
      for (let i = an.length; i <= N; i++) {
        if (gone) return;
        const c = new Chess(fens[i]);
        if (c.isGameOver()) an.push([c.isCheckmate() ? -100000 : 0, null, null]);
        else {
          const ls = await analyse(fens[i], { depth: 11, multipv: 2, movetime: 800 });
          if (gone) return;
          an.push([ls[0]?.score ?? 0, ls[0]?.move ?? null, ls[1]?.score ?? null]);
        }
        const bar = $('.rv-prog i');
        if (bar) bar.style.width = `${(an.length / (N + 1)) * 100}%`;
        const n = $('.rv-n');
        if (n) n.textContent = `${an.length}/${N + 1}`;
        drawGraph();
        drawEval();
      }
      g.an = an; // cached on the clip (or lastGame), so the next visit is instant
      save();
      sfx('pop');
      ready();
    })();
  }

  return () => { gone = true; document.removeEventListener('keydown', onKey); board.destroy(); };
}
