// Game Review (#/review/last or #/review/<clipId>): Stockfish reads a finished bot game (quick pass, then a deeper look at the key moments), then chess.com-style
// move labels (brilliant … blunder), accuracy, an eval graph, phase grades, and "try again" on the key moments.
import { Chess } from 'chess.js';
import { Board, gameHtml } from './board.js';
import { analyse } from './engine.js';
import { winChance, explain, motif, sanOf } from './coach.js';
import { judge, volatility, gameAcc, perf, mateOf, uciOf, terminal, validEntry } from './grading.js';
import { openingName } from './data/book.js';
import { store, save } from './store.js';
import { esc } from './online.js';
import { api } from './account.js';
import { analysisHref } from './analysis.js';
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
const PHASES = [['Pembukaan', 'Opening'], ['Tengah', 'Middlegame'], ['Akhir', 'Endgame']];
const grade = (acc) => (acc == null ? null : acc >= 90 ? 'best' : acc >= 80 ? 'excellent' : acc >= 65 ? 'good' : acc >= 50 ? 'inaccuracy' : 'mistake');
const pct = (a) => (a == null ? '–' : a.toFixed(1));
const evText = (sw) => {
  const m = mateOf(sw);
  if (m === 0) return '#';
  if (m !== undefined) return `${m > 0 ? '' : '-'}M${Math.abs(m)}`;
  return `${sw > 0 ? '+' : ''}${(sw / 100).toFixed(1)}`;
};

// Two passes: every position quickly, then the moments that decide the labels (slips, brilliancies) again, deeper.
const QUICK = { depth: 12, multipv: 2, movetime: 1000 };
const DEEP = { depth: 16, multipv: 2, movetime: 2500 };
const entryOf = (ls) => ({ s: ls.map((l) => l.score), m: ls.map((l) => l.move), pv: ls[0]?.pv.slice(0, 10) || [] });

// The analysis is cached on this device only (it can be recomputed, so it stays out of the synced store),
// keyed by the PGN so #/review/last and its clip share one entry. Oldest entries go first.
const CACHE = 'chesster.review';
const CACHE_MAX = 40;
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE)) || {}; } catch { return {}; } };
const cacheKey = (pgn) => { let h = 5381; for (let i = 0; i < pgn.length; i++) h = (h * 33 + pgn.charCodeAt(i)) | 0; return `v2:${(h >>> 0).toString(36)}:${pgn.length}`; };
function keep(key, an) {
  const all = readCache();
  delete all[key];
  all[key] = an;
  const keys = Object.keys(all);
  keys.slice(0, Math.max(0, keys.length - CACHE_MAX)).forEach((k) => delete all[k]);
  localStorage.setItem(CACHE, JSON.stringify(all));
}

/** Is `mv` as good as the engine's `best` (worth `score`), give or take some noise? */
export async function goodEnough(mv, best, score) {
  const c = new Chess(mv.after);
  if (uciOf(mv) === best || c.isCheckmate()) return true;
  if (c.isGameOver()) return false;
  const [l] = await analyse(mv.after, QUICK);
  return !!l && winChance(score) - winChance(-l.score) < 0.06;
}

/** Where to read the game from. 'last' prefers its printed clip so the analysis is cached once. */
function holderOf(id) {
  const clips = store.clips || [];
  if (id === 'last' || !id) {
    const g = store.lastGame;
    const clip = g?.clip && clips.find((c) => c.id === g.clip);
    return g ? { h: clip || g, start: g.startPly || 0, back: '#/play' } : null;
  }
  if (id === 'pgn') return store.imported ? { h: store.imported, start: 0, back: store.imported.back } : null;
  const c = clips.find((x) => x.id === id);
  return c ? { h: c, start: c.startPly || 0, back: `#/paper/${c.id}` } : null;
}

/** Review any game (an online game, a pasted PGN): it takes the one #/review/pgn slot. Throws if chess.js can't read the PGN. */
export function openReview({ pgn, color, opp, elo, back }) {
  const c = new Chess();
  c.loadPgn(pgn);
  if (c.history().length < 2) throw new Error('too short');
  c.removeComments();
  const head = c.getHeaders();
  const side = color === 'white' ? 'Black' : 'White';
  const tag = (v) => (v && v !== '?' ? v : '');
  store.imported = { pgn: c.pgn(), color, botName: opp ?? tag(head[side]), elo: elo ?? tag(head[`${side}Elo`]), back };
  save();
  location.hash = '#/review/pgn';
}

/** #/review/game/<id>/<side>: a finished online game from a profile, seen from `side`. */
function fetchGame(app, id, side) {
  const color = side === 'black' ? 'black' : 'white';
  app.innerHTML = `<section class="page"><p class="muted small dots">${L('Memuat', 'Loading')}</p></section>`;
  api(`/api/games/${encodeURIComponent(id)}`).then(({ game: g }) => {
    if (!app.isConnected || location.hash !== `#/review/game/${id}/${side}`) return;
    const opp = color === 'white' ? 'black' : 'white';
    openReview({ pgn: g.pgn, color, opp: g[`${opp}_name`], elo: g[`${opp}_rating`] ?? '', back: `#/u/${encodeURIComponent(g[`${color}_name`])}` });
  }).catch(() => {
    app.innerHTML = `<section class="page"><div class="empty"><p>${L('Game itu nggak bisa dibuka.', "That game couldn't be opened.")}</p><a class="btn" href="#/leaderboard">${L('Klasemen', 'Standings')}</a></div></section>`;
  });
  return null;
}

/** #/review/new: paste a PGN from anywhere and pick your side. */
function pasteScreen(app) {
  let color = 'white';
  app.innerHTML = `<section class="page"><div class="page-head"><a href="#/play" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a>
      <div class="grow"><p class="kicker">PGN · FEN</p><h1>${L('Analisis', 'Analysis')}</h1></div></div>
    <form class="pgn-form">
      <p class="lede">${L('Tempel PGN dari game mana aja (Lichess, Chess.com, turnamen), terus Stockfish nilai tiap langkah.', 'Paste a PGN from any game (Lichess, Chess.com, a tournament) and Stockfish grades every move.')}
        <a class="link" href="#/mistakes">${L('Atau ambil langsung pakai username', 'Or fetch them by username')}</a></p>
      <label class="field">PGN<textarea name="pgn" rows="9" spellcheck="false" autocomplete="off"></textarea></label>
      <div class="field">${L('Kamu main sebagai', 'You played')}<div class="seg"><button type="button" class="on" data-c="white">${L('Putih', 'White')}</button><button type="button" data-c="black">${L('Hitam', 'Black')}</button></div></div>
      <p class="bad-note" hidden></p>
      <button class="btn primary big">${icon('chart')} ${L('Analisis', 'Review')}</button>
    </form>
    <form class="pgn-form fen-form">
      <h2>${L('Papan analisis', 'Analysis board')}</h2>
      <p class="lede">${L('Gerakin bidak bebas buat dua sisi, Stockfish nunjukin tiga langkah terbaik. Kosongin FEN buat mulai dari awal.', 'Move freely for both sides while Stockfish shows its top three moves. Leave the FEN empty to start from the beginning.')}</p>
      <label class="field">FEN<input name="fen" autocomplete="off" spellcheck="false"></label>
      <p class="bad-note" hidden></p>
      <button class="btn big">${icon('target')} ${L('Buka papan', 'Open the board')}</button>
    </form></section>`;
  const form = app.querySelector('.pgn-form');
  form.querySelector('.seg').onclick = (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    color = b.dataset.c;
    form.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === b));
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const bad = form.querySelector('.bad-note');
    try {
      openReview({ pgn: form.pgn.value.slice(0, 50_000), color, back: '#/review/new' });
    } catch {
      bad.hidden = false;
      bad.textContent = L('PGN-nya nggak kebaca, atau langkahnya kurang dari dua. Cek lagi ya.', "That PGN can't be read, or it has fewer than two moves. Check it again.");
    }
  };
  const fenForm = app.querySelector('.fen-form');
  fenForm.onsubmit = (e) => {
    e.preventDefault();
    const fen = fenForm.fen.value.trim() || new Chess().fen();
    try {
      location.hash = analysisHref(new Chess(fen).fen());
    } catch {
      const bad = fenForm.querySelector('.bad-note');
      bad.hidden = false;
      bad.textContent = L('FEN-nya nggak valid.', "That FEN isn't valid.");
    }
  };
  form.pgn.focus();
  return null;
}

export function reviewScreen(app, id, gameId, side) {
  if (id === 'new') return pasteScreen(app);
  if (id === 'game') return fetchGame(app, gameId, side);
  const found = holderOf(id);
  const H = [];
  if (found) { const c = new Chess(); try { c.loadPgn(found.h.pgn); H.push(...c.history({ verbose: true })); } catch { /* bad pgn */ } }
  if (!found || !H.length) {
    app.innerHTML = `<section class="page"><div class="page-head"><div class="grow"><h1>${L('Analisis Game', 'Game Review')}</h1></div></div>
      <div class="empty"><p>${L('Belum ada game buat dianalisis. Selesaikan satu game lawan bot dulu.', 'No game to review yet. Finish a game against a bot first.')}</p>
      <div class="row"><a class="btn primary" href="#/play">${icon('swords')} ${L('Main lawan bot', 'Play a bot')}</a><a class="btn" href="#/review/new">${icon('chart')} ${L('Tempel PGN', 'Paste a PGN')}</a></div></div></section>`;
    return null;
  }
  const { h: g, back } = found;
  const N = H.length;
  const start = Math.min(found.start, N);
  const sans = H.map((m) => m.san);
  const fens = [H[0].before, ...H.map((m) => m.after)];
  const color = g.color === 'black' ? 'black' : 'white';
  const me = color[0], opp = me === 'w' ? 'b' : 'w';
  // bot games show the bot's face; any other game shows the opponent's initial
  const oppName = g.botName || (g.bot ? 'Bot' : L('Lawan', 'Opponent'));
  const botName = esc(oppName);
  const botAv = g.bot ? avatar(findBot(g.bot, g.elo)?.av || g.bot) : `<span class="av-dot">${esc(oppName[0].toUpperCase())}</span>`;

  app.innerHTML = gameHtml({
    cls: 'rv',
    ev: true,
    top: '<div class="pbar p-top"></div>',
    bottom: '<div class="pbar p-bot"></div>',
    panel: `<div class="panel-head"><a href="${back}" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a><h2>${L('Analisis Game', 'Game Review')}</h2><span class="rv-ev"></span></div>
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
  const key = cacheKey(g.pgn);
  const cached = readCache()[key];
  const an = [];
  if (Array.isArray(cached)) for (const e of cached.slice(0, N + 1)) { if (!validEntry(e)) break; an.push(e); }
  let R = null, bookTo = -1, ply = N, view = 'sum', mode = null, gone = false;
  const cycle = {};
  board.setMoves(sans);

  // ---------- stats (only plies from `start`, i.e. moves you actually played) ----------
  let S = null;
  function stats() {
    const openEnd = Math.min(30, Math.max(16, bookTo + 5));
    const phaseOf = (j) => (H[j].before.split(' ')[0].replace(/[pkPK\d/]/g, '').length <= 6 ? 2 : j < openEnd ? 0 : 1);
    const w = volatility(an.map((_, i) => whiteScore(i)));
    const items = (js) => js.map((j) => ({ acc: R[j].acc, w: w[j] }));
    const side = (c) => {
      const js = [];
      for (let j = start; j < N; j++) if (H[j].color === c) js.push(j);
      const count = Object.fromEntries(ORDER.map((k) => [k, js.filter((j) => R[j].k === k).length]));
      const phase = [0, 1, 2].map((p) => gameAcc(items(js.filter((j) => phaseOf(j) === p))));
      return { js, count, acc: gameAcc(items(js)), phase };
    };
    S = { [me]: side(me), [opp]: side(opp) };
  }

  // ---------- drawing ----------
  const whiteScore = (i) => (i % 2 ? -an[i].s[0] : an[i].s[0]);
  function drawBars() {
    const accChip = (c) => (S?.[c].acc != null ? `<span class="chip">${pct(S[c].acc)}%</span>` : '');
    const bar = (side) => (side === color
      ? `${youAvatar()}<span class="name">${L('Kamu', 'You')}</span><span class="right">${accChip(me)}</span>`
      : `${botAv}<span class="name">${botName}</span><span class="elo">${esc(g.elo || '')}</span><span class="right">${accChip(opp)}</span>`);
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
  const lineAt = (i) => (an[i]?.m[0] ? [{ move: an[i].m[0], score: an[i].s[0], mate: mateOf(an[i].s[0]), pv: an[i].pv }] : []);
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
      <tbody>${rows}</tbody><tfoot>${ph}</tfoot></table>
      <div class="row"><button class="link small" data-copy>${icon('paper')} ${L('Salin PGN', 'Copy PGN')}</button><a class="link small" href="${analysisHref(fens[N])}">${icon('target')} ${L('Papan analisis', 'Analysis board')}</a></div>`, mood);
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
      const e = explain(mv.before, r.uci, lineAt(j), lineAt(j + 1), r.why === 'punish');
      txt = e.text;
      shapes = [...e.shapes, ...blue];
      btn = `<div class="row"><button class="btn primary" data-retry="${j}">${icon('reset')} ${L('Coba lagi', 'Try again')}</button></div>`;
      mood = r.k === 'blunder' ? 'sad' : 'worried';
    } else if (BAD.includes(r.k)) {
      const pun = an[j + 1]?.m[0];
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
    coachEl.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = () => navigator.clipboard.writeText(g.pgn).then(() => { b.textContent = L('Tersalin', 'Copied'); })));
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
    const best = an[at].m[0], bestS = an[at].s[0];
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
      const ok = await goodEnough(mv, best, bestS);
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

  // positions to re-check deeply: around real slips (either side) and your brilliancies
  function critical() {
    const { R: quick } = judge(H, an);
    const out = new Set();
    for (let j = start; j < N; j++) {
      const k = quick[j].k;
      if (['mistake', 'blunder', 'miss'].includes(k) || (H[j].color === me && ['brilliant', 'great'].includes(k))) out.add(j).add(j + 1);
    }
    return [...out].filter((i) => !an[i].deep && an[i].m.length).sort((x, y) => x - y);
  }

  const progress = (head, done, total) => {
    const bar = $('.rv-prog i');
    if (bar) bar.style.width = `${(done / Math.max(1, total)) * 100}%`;
    const n = $('.rv-n');
    if (n) n.textContent = `${head} ${done}/${total}`;
  };
  const lines = async (fen, opts) => {
    const ls = await analyse(fen, opts);
    if (!ls.length) throw new Error('no lines');
    return ls;
  };

  async function run() {
    say(coachEl, `<h3>${L('Pino lagi baca game-mu…', 'Pino is reading your game…')}</h3><p class="muted small">${L('Stockfish ngecek tiap langkah, lalu momen pentingnya dicek ulang lebih dalam.', 'Stockfish checks every move, then looks deeper at the key moments.')}</p>
      <div class="rv-prog"><i></i></div><small class="rv-n muted"></small>`, 'think');
    drawGraph();
    show();
    try {
      for (let i = an.length; i <= N; i++) {
        const c = new Chess(fens[i]);
        const entry = c.isGameOver() ? terminal(c) : entryOf(await lines(fens[i], QUICK));
        if (gone) return;
        an.push(entry);
        progress(L('Baca', 'Reading'), an.length, N + 1);
        drawGraph();
        drawEval();
      }
      // a deeper look can move a label, which can make its neighbours critical too: a few rounds at most
      for (let round = 0; round < 3; round++) {
        const todo = critical();
        if (!todo.length) break;
        for (const [n, i] of todo.entries()) {
          progress(L('Cek ulang', 'Double-checking'), n, todo.length);
          const entry = { ...entryOf(await lines(fens[i], DEEP)), deep: 1 };
          if (gone) return;
          an[i] = entry;
        }
      }
    } catch {
      if (gone) return;
      talk(`<h3>${L('Engine-nya macet', 'The engine stopped')}</h3><p>${L('Analisis belum selesai. Coba muat ulang halaman, lalu buka lagi.', "The analysis didn't finish. Reload the page and open it again.")}</p>
        <div class="row"><button class="btn primary" data-reload>${icon('reset')} ${L('Muat ulang', 'Reload')}</button></div>`, 'sad');
      coachEl.querySelector('[data-reload]').onclick = () => location.reload();
      return;
    }
    keep(key, an);
    sfx('pop');
    ready();
  }

  drawBars();
  if (an.length === N + 1 && !critical().length) ready();
  else run();

  return () => {
    gone = true;
    if (an.length) keep(key, an); // half-read games pick up where they stopped
    document.removeEventListener('keydown', onKey);
    board.destroy();
  };
}
