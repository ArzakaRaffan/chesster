// Koran Kamu: every finished bot game prints its own front page. Headline from what happened, the key moment
// as a diagram, a quote from the bot, and your head-to-head record. Bots remember you through store.rivals.
import { Chess } from 'chess.js';
import { store, save } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { avatar } from './avatars.js';
import { miniBoard } from './mini.js';
import { viewer } from './watch.js';

const MAX = 30;
const QUOTES = {
  win: [
    { id: 'GG. Kali ini kamu lebih tajam.', en: 'GG. You were sharper today.' },
    { id: 'Oke, kamu menang. Tapi aku bakal balik.', en: "Fine, you win. But I'll be back." },
    { id: 'Jujur, aku nggak lihat langkah itu datang.', en: "Honestly, I didn't see that one coming." },
    { id: 'Catat ya: hari ini kamu yang menang.', en: 'Write it down: today was yours.' },
  ],
  loss: [
    { id: 'Jangan kapok ya. Main lagi besok?', en: 'No hard feelings. Rematch tomorrow?' },
    { id: 'Hampir! Tapi belum.', en: 'Close! But not yet.' },
    { id: 'Kamu bikin aku keringetan, serius.', en: 'You made me sweat, seriously.' },
    { id: 'Lihat lagi momen penentunya. Di situ kuncinya.', en: 'Look at the key moment again. That is where it turned.' },
  ],
  draw: [
    { id: 'Adil. Setengah buat kamu, setengah buat aku.', en: 'Fair. Half for you, half for me.' },
    { id: 'Nggak ada yang mau ngalah, ya?', en: 'Neither of us would budge, huh?' },
  ],
};

/** Head-to-head record vs a bot. */
export const rivalOf = (id) => store.rivals?.[id] || null;
export const recordText = (r) => (r ? L(`${r.w} menang · ${r.l} kalah · ${r.d} remis`, `${r.w} won · ${r.l} lost · ${r.d} drawn`) : '');

/** What the bot says when you sit down again. Null the first time you meet. */
export function rivalGreeting(bot) {
  const r = rivalOf(bot.id);
  if (!r) return null;
  const line = r.streak >= 3 && r.last === 'win' ? L(`${r.streak} kali beruntun kamu menang. Hari ini aku putus rekornya.`, `You've won ${r.streak} in a row. Today I end that streak.`)
    : r.last === 'win' ? L('Terakhir kamu menang. Aku udah latihan, lho.', "You won last time. I've been practising.")
      : r.last === 'loss' ? L('Datang buat balas dendam? Ayo.', 'Here for revenge? Come on then.')
        : L('Terakhir kita remis. Hari ini harus ada yang menang.', 'Last time was a draw. Today somebody wins.');
  return `<b>${bot.name}:</b> “${line}” <span class="muted small">(${recordText(r)})</span>`;
}

/**
 * Record the result against this bot and print a clip. Returns the clip id.
 * g: { bot, color, result, why, pgn, review: [{ ply, san, cls, score, bestScore, text }], resigned, flagged, level }
 */
export function printClip(g) {
  store.rivals ||= {};
  const r = store.rivals[g.bot.id] ||= { w: 0, l: 0, d: 0, streak: 0 };
  const k = { win: 'w', loss: 'l', draw: 'd' }[g.result];
  r[k]++;
  r.streak = r.last === g.result ? r.streak + 1 : 1;
  r.last = g.result;

  const c = new Chess();
  try { c.loadPgn(g.pgn); } catch { return null; }
  const h = c.history({ verbose: true });
  const mine = g.review.filter((e) => Number.isFinite(e.score)).sort((a, b) => a.ply - b.ply);
  // key moment: winning = the move that swung it most your way (or the mate); losing/drawing = your costliest move
  let key = null;
  if (g.result === 'win' && c.isCheckmate()) key = mine.at(-1);
  else if (g.result === 'win') key = mine.reduce((best, e, i) => { const gain = e.score - (i ? mine[i - 1].score : 0); return !best || gain > best.gain ? { ...e, gain } : best; }, null);
  else key = mine.reduce((worst, e) => { const loss = e.bestScore - e.score; return !worst || loss > worst.loss ? { ...e, loss } : worst; }, null);
  const count = (cls) => g.review.filter((e) => e.cls === cls).length;
  const clip = {
    id: Date.now().toString(36), date: new Date().toISOString().slice(0, 10), no: (store.clipNo = (store.clipNo || 0) + 1),
    bot: g.bot.id, botName: g.bot.name, elo: g.bot.elo, legend: !!g.bot.legend && !g.level, color: g.color,
    result: g.result, why: g.why, pgn: g.pgn, startPly: g.startPly || 0, moves: Math.ceil(h.length / 2),
    mate: c.isCheckmate(), resigned: !!g.resigned, comeback: g.result === 'win' && mine.some((e) => e.score < -300),
    firstWin: g.result === 'win' && r.w === 1, streak: r.streak,
    best: count('best'), blunders: count('blunder'), mistakes: count('mistake') + count('miss'),
    key: key && h[key.ply] ? { ply: key.ply, san: key.san, cls: key.cls, fen: h[key.ply].after, from: h[key.ply].from, to: h[key.ply].to, text: key.cls === 'best' || key.cls === 'good' ? '' : key.text || '' } : null,
    quote: Math.floor(Math.random() * QUOTES[g.result].length),
    record: { ...r },
  };
  store.clips = [clip, ...(store.clips || [])].slice(0, MAX);
  save();
  return clip.id;
}

function headline(c) {
  const b = c.botName, n = c.moves;
  if (c.result === 'win') {
    if (c.legend) return L(`Sejarah! Kamu Kalahkan ${b}`, `History! You Beat ${b}`);
    if (c.comeback) return L(`Comeback Gila! Sempat Ketinggalan, Kamu Balik Kalahkan ${b}`, `What a Comeback! You Were Losing, Then Beat ${b}`);
    if (c.streak >= 3) return L(`${c.streak} Kali Beruntun! ${b} Belum Bisa Ngalahin Kamu`, `${c.streak} in a Row! ${b} Still Can't Beat You`);
    if (c.firstWin) return L(`Akhirnya! Kemenangan Pertama atas ${b}`, `At Last! First Win over ${b}`);
    if (c.mate && n <= 25) return L(`Kilat! ${b} Kena Skakmat dalam ${n} Langkah`, `Lightning! ${b} Mated in ${n} Moves`);
    if (c.mate) return L(`${b} Kena Skakmat di Langkah ${n}`, `${b} Checkmated on Move ${n}`);
    return L(`${b} Tumbang!`, `${b} Goes Down!`);
  }
  if (c.result === 'draw') return L(`Damai di Papan: Kamu dan ${b} Berbagi Poin`, `Peace on the Board: You and ${b} Split the Point`);
  if (c.blunders === 0 && !c.resigned) return L(`Kalah Tipis dari ${b}, Tanpa Satu Blunder Pun`, `Narrow Loss to ${b}, Without a Single Blunder`);
  return L(`Hari Ini Milik ${b}. Besok Belum Tentu`, `Today Belonged to ${b}. Tomorrow Might Not`);
}

function subhead(c) {
  return L(`${c.why} setelah ${c.moves} langkah. ${c.best} langkah terbaik, ${c.blunders} blunder, ${c.mistakes} kesalahan.`,
    `${c.why} after ${c.moves} moves. ${c.best} best moves, ${c.blunders} blunders, ${c.mistakes} mistakes.`);
}

function lead(c) {
  if (!c.key) return '';
  const no = `${Math.floor(c.key.ply / 2) + 1}${c.key.ply % 2 ? '…' : '.'}`;
  if (c.result === 'win') {
    return c.key.san.endsWith('#')
      ? L(`Penutupnya rapi: <b>${no} ${c.key.san}</b>, skakmat. ${c.botName} nggak punya jalan keluar.`, `A clean finish: <b>${no} ${c.key.san}</b>, checkmate. ${c.botName} had nowhere to go.`)
      : L(`Momen penentunya di langkah <b>${no} ${c.key.san}</b>. Dari situ posisimu terus membaik sampai ${c.botName} nggak bisa nahan lagi.`, `The turning point was <b>${no} ${c.key.san}</b>. From there your position kept improving until ${c.botName} couldn't hold.`);
  }
  return L(`Titik baliknya di langkah <b>${no} ${c.key.san}</b>.`, `The turning point was <b>${no} ${c.key.san}</b>.`) + (c.key.text ? ` ${c.key.text}` : '');
}

const dateText = (iso) => new Intl.DateTimeFormat(store.lang === 'en' ? 'en-GB' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
const resultWord = (r) => ({ win: L('MENANG', 'WIN'), loss: L('KALAH', 'LOSS'), draw: L('REMIS', 'DRAW') })[r];

/** Small card for home and lists. */
export function clipCard(c, i = 0) {
  return `<a class="clip-card ${c.result}" href="#/paper/${c.id}" style="--i:${i}"><span class="clip-thumb">${c.key ? miniBoard(c.key.fen, { orientation: c.color, mark: [c.key.from, c.key.to] }) : avatar(c.bot)}</span>
    <span class="clip-txt"><small>${L('Koran Kamu', 'Your Paper')} · No. ${c.no} · ${resultWord(c.result)}</small><b>${headline(c)}</b></span></a>`;
}

export function paperScreen(app, id, sub) {
  const clips = store.clips || [];
  const c = clips.find((x) => x.id === id);
  if (c && sub === 'replay') return replay(app, c);
  if (c) return front(app, c);
  app.innerHTML = `<section class="page">
    <div class="page-head"><div class="grow"><p class="kicker">${L('Tiap game lawan bot jadi berita', 'Every bot game makes the news')}</p><h1>${L('Koran Kamu', 'Your Paper')}</h1></div>
      <div class="tabs"><a class="tab-link" href="#/archive">${icon('history')}${L('Game legendaris', 'Legendary games')}</a><button class="on">${icon('paper')}${L('Koranmu', 'Your paper')}</button></div></div>
    ${clips.length ? `<div class="clip-list scroll fill stagger">${clips.map(clipCard).join('')}</div>`
      : `<div class="empty"><p>${L('Belum ada berita. Selesaikan satu game lawan bot, nanti halaman depanmu dicetak di sini.', 'No news yet. Finish one game against a bot and your front page gets printed here.')}</p><a class="btn primary" href="#/play">${icon('swords')} ${L('Main lawan bot', 'Play a bot')}</a></div>`}
  </section>`;
  return null;
}

function front(app, c) {
  const q = QUOTES[c.result][c.quote] || QUOTES[c.result][0];
  const r = c.record;
  app.innerHTML = `<section class="page paper-page scroll">
    <header class="masthead"><a href="#/paper" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a>
      <div><b>${L('Koran Chesster', 'The Chesster Times')}</b><small>${dateText(c.date)} · ${L('Edisi pribadi', 'Personal edition')} No. ${c.no}</small></div></header>
    <p class="kicker">${resultWord(c.result)} · ${L('vs', 'vs')} ${c.botName} (${c.elo}) · ${c.color === 'white' ? L('kamu putih', 'you had White') : L('kamu hitam', 'you had Black')}</p>
    <h1 class="paper-head">${headline(c)}</h1>
    <p class="paper-sub">${subhead(c)}</p>
    <div class="paper-cols">
      <figure class="paper-fig">${c.key ? miniBoard(c.key.fen, { orientation: c.color, mark: [c.key.from, c.key.to] }) : ''}
        <figcaption>${c.key ? L(`Diagram: posisi setelah ${c.key.san}`, `Diagram: the position after ${c.key.san}`) : ''}</figcaption></figure>
      <div class="paper-body">
        <p class="paper-lead">${lead(c)}</p>
        <blockquote class="paper-quote">${avatar(c.bot)}<p>“${L(q)}”<cite>${c.botName}</cite></p></blockquote>
        <div class="paper-box"><h3>${L('Rekor kalian', 'Head to head')}</h3>
          <div class="h2h"><span><b data-count="${r.w}">${r.w}</b>${L('menang', 'won')}</span><span><b data-count="${r.d}">${r.d}</b>${L('remis', 'drawn')}</span><span><b data-count="${r.l}">${r.l}</b>${L('kalah', 'lost')}</span></div>
          <p class="muted small">${L(`${c.botName} bakal ingat hasil ini pas kalian ketemu lagi.`, `${c.botName} will remember this next time you meet.`)}</p></div>
        <div class="row"><a class="btn primary" href="#/review/${c.id}">${icon('chart')} ${L('Analisis game', 'Game review')}</a>
          <a class="btn" href="#/paper/${c.id}/replay">${icon('play')} ${L('Tonton ulang', 'Replay')}</a>
          <button class="btn" data-again>${icon('swords')} ${L('Tantang lagi', 'Rematch')}</button>
          <button class="btn" data-share>${icon('paper')} ${L('Salin judul', 'Copy headline')}</button></div>
      </div>
    </div>
  </section>`;
  app.querySelector('[data-again]').onclick = () => { store.lastBot = c.bot; save(); location.hash = '#/play'; };
  app.querySelector('[data-share]').onclick = (e) => {
    navigator.clipboard?.writeText(`${headline(c)}. ${subhead(c)} (Chesster)`);
    e.currentTarget.innerHTML = `${icon('check')} ${L('Tersalin', 'Copied')}`;
  };
  return null;
}

function replay(app, c) {
  const me = L('Kamu', 'You');
  const key = c.key ? [[`${Math.floor(c.key.ply / 2) + 1}${c.key.ply % 2 ? 'b' : 'w'}`, c.key.san, L('Momen penentu di koranmu.', 'The key moment from your paper.'), 'The key moment from your paper.']] : [];
  return viewer(app, {
    id: c.id, back: `#/paper/${c.id}`, name: headline(c), year: c.date.slice(0, 4),
    white: c.color === 'white' ? me : c.botName, black: c.color === 'black' ? me : c.botName,
    event: L('Koran Kamu', 'Your Paper'), story: subhead(c), pgn: c.pgn, notes: key,
    result: c.result === 'draw' ? '1/2-1/2' : (c.result === 'win') === (c.color === 'white') ? '1-0' : '0-1',
  });
}
