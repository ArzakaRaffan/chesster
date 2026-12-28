// Streamer mode: a fake live chat next to the board. Regulars suggest moves in their own style,
// the engine quietly grades every suggestion, and over many games you learn whose advice to trust.
import { Chess } from 'chess.js';
import { analyse } from './engine.js';
import { winChance, hanging, VALUE, pname } from './coach.js';
import { store, save } from './store.js';
import { L } from './i18n.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const uciOf = (m) => m.from + m.to + (m.promotion || '');

// Suggestion pickers get the position and the legal moves; each returns one move or null.
const forcing = (c, ms) => {
  const score = (m) => (m.captured ? VALUE[m.captured] * 10 : 0) + (m.san.includes('#') ? 1000 : m.san.includes('+') ? 15 : 0);
  const top = ms.filter((m) => score(m) > 0).sort((a, b) => score(b) - score(a));
  return top.length ? pick(top.slice(0, 2)) : null;
};
const safe = (c, ms, me) => {
  const castle = ms.find((m) => m.san.startsWith('O-O'));
  if (castle) return castle;
  const loose = hanging(c, me);
  const rescue = ms.filter((m) => loose.includes(m.from) && !c.attackers(m.to, me === 'w' ? 'b' : 'w').length);
  if (rescue.length) return rescue.sort((a, b) => VALUE[b.piece] - VALUE[a.piece])[0];
  const home = me === 'w' ? '1' : '8';
  // knights and bishops off the back rank, toward the middle (no knight on the rim)
  const develop = ms.filter((m) => 'nb'.includes(m.piece) && m.from[1] === home && !m.captured && !'ah'.includes(m.to[0]));
  return develop.length ? pick(develop) : null;
};
const troll = (c, ms, me) => {
  const opp = me === 'w' ? 'b' : 'w';
  // a big piece walking onto a square the other side covers: the "trust me, it's a brilliant" sac
  const sacs = ms.filter((m) => VALUE[m.piece] >= 3 && m.piece !== 'k' && c.attackers(m.to, opp).length && !m.san.includes('#'));
  return sacs.length ? sacs.sort((a, b) => VALUE[b.piece] - VALUE[a.piece])[0] : null;
};
const pawns = (c, ms) => {
  const push = ms.filter((m) => m.piece === 'p' && !m.captured);
  return push.length ? pick(push) : null;
};

// The regulars. `gm` is the engine's first choice but only types now and then.
const REGULARS = [
  { id: 'tactics', name: 'forkfather', color: 'var(--red)', find: forcing,
    say: { id: ['{m}!! makan', '{m} jelas lah', 'main {m} aja', '{m}, gratis itu'], en: ['{m}!! take it', '{m} obviously', 'just play {m}', "{m}, it's free"] } },
  { id: 'safe', name: 'castle_kate', color: 'var(--blue)', find: safe,
    say: { id: ['{m} dulu, aman', 'pelan-pelan, {m}', '{m}. jangan buru-buru'], en: ['{m} first, stay safe', 'slow down, {m}', '{m}. no rush'] } },
  { id: 'troll', name: 'sac_everything', color: 'var(--orange)', find: troll,
    say: { id: ['korbanin {p}. {m}. percaya', '{m} lalu berdoa', '{m}, ini brilian, gw liat di youtube'], en: ['sac the {p}. {m}. trust', '{m} and pray', "{m}, it's a brilliant, saw it on youtube"] } },
  { id: 'pawns', name: 'pawnstorm99', color: 'var(--purple)', find: pawns,
    say: { id: ['dorong {m}!!', '{m}, pion itu jiwanya catur', 'BADAI PION {m}'], en: ['push {m}!!', '{m}, pawns are the soul of chess', 'PAWN STORM {m}'] } },
  { id: 'gm', name: 'quiet_gm', color: 'var(--green)', find: null,
    say: { id: ['{m}.', '{m} rapi', 'pertimbangkan {m}'], en: ['{m}.', '{m} is clean', 'consider {m}'] } },
];
const GM_CHANCE = 0.35; // how often the strong regular types: rare enough that you still have to judge the others
const CROWD = ['knightowl', 'el_peon', 'blitzbrain', 'zugzwang_zoe', 'rookie_ray', 'enpassant_fan', 'midgame_mo', 'lurker42', 'bishop_pair', 'endgame_ella', 'castle_crash', 'tempo_tim'];
const REACT = {
  best: { id: ['rapi', 'itu langkahnya', 'langkah engine!!', 'momen GM'], en: ['clean', "that's the move", 'engine move!!', 'GM moment'] },
  good: { id: ['oke oke', 'solid', 'aman'], en: ['ok ok', 'solid', 'fine'] },
  book: { id: ['teori', 'hafal opening nih'], en: ['theory', 'knows the opening'] },
  inaccuracy: { id: ['hmm', 'agak lambat', '?!'], en: ['hmm', 'kinda slow', '?!'] },
  mistake: { id: ['nooo', 'kenapa', 'itu salah'], en: ['nooo', 'why', "that's a mistake"] },
  miss: { id: ['ada yang kelewat!!', 'tadi ada sesuatu'], en: ['you missed it!!', 'there was something there'] },
  blunder: { id: ['RIP', 'F', 'NOOOO', 'blunder alert', 'sakit liatnya'], en: ['RIP', 'F', 'NOOOO', 'blunder alert', 'i felt that'] },
  took: { id: ['dia makan', 'aduh', 'yah {p}-nya'], en: ['he took it', 'ouch', 'there goes the {p}'] },
  check: { id: ['hati-hati', 'rajanya dikejar'], en: ['careful', 'king in danger'] },
  win: { id: ['GG', '!!!', 'W', 'klip ini', 'GGGG'], en: ['GG', '!!!', 'W', 'clip it', 'GGGG'] },
  loss: { id: ['GG next', 'F', 'kurang beruntung'], en: ['GG go next', 'F', 'unlucky'] },
  draw: { id: ['remis?? oke', 'seri'], en: ['draw?? ok', 'peace'] },
  told: { id: ['tuh kan', 'udah gw bilang'], en: ['told you', 'see?'] },
  trolled: { id: ['wkwk beneran dimainin', 'tugas gw selesai'], en: ['lmao he actually did it', 'my work here is done'] },
  dont: { id: ['jangan dengerin {n}', '{n} lagi-lagi'], en: ['never listen to {n}', '{n} strikes again'] },
};
// viewer swing per move grade: chat loves drama, so a blunder pulls people in too
const SWING = { best: 0.1, good: 0.01, book: 0.02, inaccuracy: -0.03, mistake: 0.04, miss: -0.02, blunder: 0.18 };
const GOOD = 0.08, BAD = 0.2; // win-chance drop vs the best move: under GOOD is right, from BAD on is wrong

/**
 * Mount the chat in `el`. board: the game's Board (for arrows), me: 'w' | 'b'.
 * Returns { say(html), turn(chess, pre), played({ uci, cls, mv }), botMoved(mv, chess), end(result), summary(), destroy() }.
 */
export function streamChat(el, board, me) {
  el.innerHTML = `<div class="chat-head"><span class="live">LIVE</span><span class="viewers"></span></div><ol class="chat-log" aria-live="polite"></ol>`;
  const log = el.querySelector('.chat-log');
  let viewers = 60 + Math.floor(Math.random() * 40), peak = viewers;
  let timers = [], round = null, rounds = 0;
  const trust = store.streamTrust || (store.streamTrust = {});

  const showViewers = () => { el.querySelector('.viewers').textContent = `${viewers} ${L('penonton', 'viewers')}`; };
  const post = (name, color, html, cls = '') => {
    const li = document.createElement('li');
    li.className = cls;
    li.innerHTML = `<b style="color:${color}">${name}</b> ${html}`;
    log.append(li);
    while (log.children.length > 60) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  };
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const crowd = (lines, vars = {}, n = 1, gap = 350) => {
    for (let i = 0; i < n; i++) {
      later(200 + i * gap + Math.random() * 200, () => post(pick(CROWD), 'var(--muted)', esc(fill(pick(L(lines)), vars))));
    }
  };
  const fill = (s, v) => s.replace('{m}', v.m ?? '').replace('{p}', v.p ?? '').replace('{n}', v.n ?? '');
  const arrow = (uci) => board.setLayer('chat', uci ? [{ orig: uci.slice(0, 2), dest: uci.slice(2, 4), brush: 'blue' }] : []);
  let shown = null;
  log.addEventListener('click', (e) => {
    const b = e.target.closest('[data-uci]');
    if (!b || b.disabled) return;
    shown = shown === b.dataset.uci ? null : b.dataset.uci;
    arrow(shown);
  });
  log.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-uci]'); if (b && !b.disabled && e.pointerType === 'mouse') arrow(b.dataset.uci); });
  log.addEventListener('pointerout', (e) => { if (e.target.closest('[data-uci]') && e.pointerType === 'mouse') arrow(shown); });
  showViewers();
  const mod = (html) => post('Pino', 'var(--accent-ink)', html, 'mod');
  mod(L('Chat, sopan ya. Klik saran langkah buat lihat panahnya.', 'Chat, be nice. Tap a suggested move to see its arrow.'));

  return {
    say: mod, // html from our own code only
    // my turn: a few regulars type their idea, and the engine grades them in the background
    turn(chess, pre) {
      timers.forEach(clearTimeout); timers = [];
      const fen = chess.fen();
      const ms = chess.moves({ verbose: true });
      const ply = chess.history().length;
      const picks = [];
      for (const r of REGULARS) {
        const mv = r.find ? r.find(chess, ms, me) : null;
        if (mv && !picks.some((p) => uciOf(p.mv) === uciOf(mv))) picks.push({ r, mv });
      }
      const chosen = picks.sort(() => Math.random() - 0.5).slice(0, 2 + (Math.random() < 0.5 ? 1 : 0));
      const gmTalks = ply >= 6 && Math.random() < GM_CHANCE;
      const thisRound = { fen, chosen, graded: null, id: ++rounds };
      round = thisRound;
      const type = ({ r, mv }, i) => later(700 + i * 1100 + Math.random() * 600, () => {
        if (round !== thisRound) return;
        const line = esc(pick(L(r.say))).replace('{m}', `<button class="sugg" data-round="${thisRound.id}" data-uci="${uciOf(mv)}">${esc(mv.san)}</button>`).replace('{p}', esc(pname(mv.piece)));
        post(r.name, r.color, line);
      });
      chosen.forEach(type);
      thisRound.graded = pre.then(async (lines) => {
        const best = lines[0];
        if (!best) return [];
        if (gmTalks) {
          const mv = new Chess(fen).move({ from: best.move.slice(0, 2), to: best.move.slice(2, 4), promotion: best.move[4] });
          if (!chosen.some((p) => uciOf(p.mv) === best.move)) { const g = { r: REGULARS.at(-1), mv }; chosen.push(g); type(g, chosen.length - 1); }
        }
        const ucis = chosen.map((p) => uciOf(p.mv));
        const got = ucis.length ? await analyse(fen, { depth: 10, movetime: 600, multipv: ucis.length, only: ucis }) : [];
        return chosen.map((p) => {
          const u = uciOf(p.mv);
          const line = u === best.move ? best : got.find((l) => l.move === u);
          const drop = line ? winChance(best.score) - winChance(line.score) : 1;
          return { ...p, uci: u, verdict: drop < GOOD ? 'good' : drop >= BAD ? 'bad' : 'meh' };
        });
      });
    },
    // after my move: the chat judges it, whoever called it gets credit, and the viewer count moves
    async played({ uci, cls, mv }) {
      const r0 = round;
      round = null;
      shown = null; arrow(null);
      const graded = r0 ? await r0.graded : [];
      // only suggestions that already showed up count: a line nobody saw can't earn or lose trust
      const mine = r0 ? [...log.querySelectorAll(`[data-round="${r0.id}"]`)] : [];
      const seen = new Set(mine.map((b) => b.dataset.uci));
      for (const b of log.querySelectorAll('.sugg')) b.disabled = true;
      for (const g of graded) {
        if (!seen.has(g.uci) || g.verdict === 'meh') continue;
        const t = trust[g.r.id] || (trust[g.r.id] = [0, 0]);
        t[1]++; if (g.verdict === 'good') t[0]++;
      }
      save();
      const followed = graded.find((g) => g.uci === uci && seen.has(g.uci));
      if (followed?.verdict === 'bad') {
        later(300, () => post(followed.r.name, followed.r.color, esc(pick(L(REACT.trolled)))));
        crowd(REACT.dont, { n: followed.r.name }, 1);
      } else if (followed?.verdict === 'good') later(300, () => post(followed.r.name, followed.r.color, esc(pick(L(REACT.told)))));
      crowd(REACT[cls] || REACT.good, {}, cls === 'blunder' || cls === 'best' ? 3 : 1);
      if (['mistake', 'blunder', 'miss'].includes(cls)) {
        const right = graded.find((g) => g.verdict === 'good' && seen.has(g.uci) && g.uci !== uci);
        if (right) later(1400, () => post('Pino', 'var(--accent-ink)', L(`${esc(right.r.name)} benar tadi: <b>${esc(right.mv.san)}</b>`, `${esc(right.r.name)} had it: <b>${esc(right.mv.san)}</b>`), 'mod'));
      }
      const swing = (SWING[cls] ?? 0) + (mv.captured ? 0.04 : 0) + (mv.san.includes('+') ? 0.03 : 0);
      viewers = Math.max(3, Math.round(viewers * (1 + swing) + (Math.random() * 6 - 3)));
      peak = Math.max(peak, viewers);
      showViewers();
    },
    botMoved(mv, chess) {
      if (mv.captured && VALUE[mv.captured] >= 3) crowd(REACT.took, { p: pname(mv.captured) }, 2);
      else if (chess.inCheck() && !chess.isCheckmate()) crowd(REACT.check, {}, 1);
    },
    end(result) {
      round = null;
      timers.forEach(clearTimeout); timers = [];
      crowd(REACT[result], {}, result === 'win' ? 6 : 3, 220);
      if (result === 'win') { viewers = Math.round(viewers * 1.3); peak = Math.max(peak, viewers); showViewers(); }
      store.streamPeak = Math.max(store.streamPeak || 0, peak);
      save();
    },
    // end card: peak viewers and the running trust record of every regular
    summary() {
      const rows = REGULARS.filter((r) => trust[r.id]?.[1]).map((r) => {
        const [ok, n] = trust[r.id];
        return `<li><b style="color:${r.color}">${r.name}</b><span>${ok}/${n} ${L('benar', 'right')}</span><i style="--p:${Math.round((100 * ok) / n)}%"></i></li>`;
      }).join('');
      return `<p class="stream-peak">${L('Puncak penonton', 'Peak viewers')}: <b>${peak}</b>${store.streamPeak > peak ? ` <span class="muted">(${L('rekor', 'best')} ${store.streamPeak})</span>` : ''}</p>
        ${rows ? `<p class="muted small">${L('Siapa yang bisa dipercaya:', 'Whose advice holds up:')}</p><ol class="trust">${rows}</ol>` : ''}`;
    },
    destroy() { timers.forEach(clearTimeout); timers = []; round = null; },
  };
}
