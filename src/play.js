// A game vs a bot, with Pino coaching. Used by free play and by the Climb run.
import { Board } from './board.js';
import { botMove, coachAnalyse } from './engine.js';
import { classify, explain, hanging, openingTip, winChance, MARK, VALUE } from './coach.js';
import { say } from './mascot.js';

export const BOTS = [
  { elo: 400, name: 'Udin', emoji: '🐣', bio: 'Baru belajar. Sering lupa bidaknya lagi diserang.' },
  { elo: 550, name: 'Sari', emoji: '🐢', bio: 'Santai, suka tukar-tukaran bidak.' },
  { elo: 700, name: 'Joko', emoji: '🦊', bio: 'Hobi pasang jebakan murahan. Awas Scholar\'s mate!' },
  { elo: 850, name: 'Rina', emoji: '🦉', bio: 'Main rapi dan jarang gantung bidak.' },
  { elo: 1000, name: 'Pak Bambang', emoji: '🐯', bio: 'Juara catur RT. Target pertamamu!' },
  { elo: 1200, name: 'Mbak Laras', emoji: '🦅', bio: 'Jago taktik. Satu kesalahan langsung dihukum.' },
  { elo: 1500, name: 'Prof. Kuda', emoji: '🐉', bio: 'Bos terakhir. Kalau menang, kamu sudah jauh lewat 1000.' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PRAISE = ['Langkah terbaik! 👌', 'Mantap, sama dengan pilihan engine!', 'Top! Itu langkahnya.', 'Rapi sekali.'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/**
 * opts: { bot, color: 'white'|'black', pgn?, help: { warn, hints, undo, threats, feedback },
 *         onSave(pgn), onHelp(help), onEnd(result, { usedHelp }), endActions: [{ label, href?, fn? }] }
 * Returns a cleanup function.
 */
export function mountGame(root, opts) {
  const { bot, color } = opts;
  const help = opts.help;
  const me = color[0];
  root.innerHTML = `
  <div class="game">
    <div class="board-col">
      <div class="pbar"><span class="avatar">${bot.emoji}</span><b>${bot.name}</b><span class="elo">${bot.elo}</span><span class="mat" data-side="opp"></span><span class="think"></span></div>
      <div class="board-row">
        <div class="evalbar ${help.feedback ? '' : 'hidden'}"><div></div></div>
        <div class="board"></div>
      </div>
      <div class="pbar"><span class="avatar">🙂</span><b>Kamu</b><span class="mat" data-side="me"></span><span class="think shields"></span></div>
    </div>
    <aside class="panel">
      <div class="coach"></div>
      <div class="tools">
        <button data-a="hint">💡 Hint <small></small></button>
        <button data-a="threat" class="${help.threats ? '' : 'hidden'}">👁 Ancaman</button>
        <button data-a="undo">↩ Undo <small></small></button>
        <button data-a="resign">🏳 Nyerah</button>
      </div>
      <ol class="moves"></ol>
    </aside>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'), { orientation: color });
  if (opts.pgn) { try { board.chess.loadPgn(opts.pgn); } catch { /* bad save -> new game */ } }

  let pre = null;          // engine lines for the position where it's my turn
  let lastScore = null;    // my score after my previous move
  let busy = true, over = false, gone = false, showThreats = false, usedHelp = false;
  const review = {};       // ply -> entry
  const seenTips = new Set();

  const talk = (html, mood, kind) => say(coachEl, html, mood, kind);

  function render() {
    const c = board.chess;
    // threats overlay
    if (showThreats && !over) {
      const mine = hanging(c, me).map((sq) => ({ orig: sq, brush: 'red' }));
      const theirs = c.turn() === me ? hanging(c, me === 'w' ? 'b' : 'w').map((sq) => ({ orig: sq, brush: 'green' })) : [];
      board.layers.threat = [...mine, ...theirs];
    } else board.layers.threat = [];
    board.cg.setAutoShapes(Object.values(board.layers).flat());
    // material
    let diff = 0;
    for (const row of c.board()) for (const p of row) if (p && p.type !== 'k') diff += (p.color === me ? 1 : -1) * VALUE[p.type];
    $('[data-side=me]').textContent = diff > 0 ? `+${diff}` : '';
    $('[data-side=opp]').textContent = diff < 0 ? `+${-diff}` : '';
    // move list
    const h = c.history();
    let html = '';
    for (let i = 0; i < h.length; i += 2) {
      const cell = (j) => {
        if (j >= h.length) return '<span></span>';
        const r = review[j];
        return `<span class="${r ? r.cls : ''}">${h[j]}${r ? MARK[r.cls] || '' : ''}</span>`;
      };
      html += `<li><span class="n">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}</li>`;
    }
    const ol = $('.moves');
    ol.innerHTML = html;
    ol.scrollTop = ol.scrollHeight;
    // buttons
    $('.shields').textContent = Number.isFinite(help.warn) && help.feedback ? `🛡 ${help.warn} shield` : '';
    $('[data-a=hint] small').textContent = Number.isFinite(help.hints) ? help.hints : '';
    $('[data-a=undo] small').textContent = Number.isFinite(help.undo) ? help.undo : '';
    $('[data-a=hint]').disabled = !help.hints || over;
    $('[data-a=undo]').disabled = !help.undo || over || c.history().length < 2;
    $('[data-a=resign]').disabled = over;
    $('[data-a=threat]').disabled = over;
    $('[data-a=threat]').classList.toggle('on', showThreats);
  }
  board.onSync = render;

  function setEval(myScore) {
    const pct = 50 + 50 * winChance(myScore);
    $('.evalbar div').style.height = `${pct}%`;
  }

  async function nextTurn() {
    if (checkEnd()) return;
    if (board.chess.turn() === me) {
      pre = coachAnalyse(board.chess.fen());
      busy = false;
      board.setUser(color);
      return;
    }
    busy = true;
    board.setUser(null);
    $('.think').textContent = 'berpikir…';
    const fen = board.chess.fen();
    const [uci] = await Promise.all([botMove(fen, bot.elo), sleep(400 + Math.random() * 500)]);
    if (gone || board.chess.fen() !== fen) return;
    $('.think').textContent = '';
    board.move(uci);
    opts.onSave?.(board.chess.pgn());
    nextTurn();
  }

  board.onMove = async (mv) => {
    busy = true;
    board.setUser(null);
    board.layers.hint = [];
    board.layers.coach = [];
    const ply = board.chess.history().length - 1;
    const uci = mv.from + mv.to + (mv.promotion || '');
    if (help.feedback) talk('<span class="dots">Pino lagi mikir</span>', 'think');
    const before = await pre;
    const mate = board.chess.isCheckmate();
    const after = board.chess.isGameOver() ? [] : await coachAnalyse(mv.after);
    if (gone) return;

    const best = before[0];
    const myScore = after[0] ? -after[0].score : mate ? 100000 : 0;
    const drop = winChance(best.score) - winChance(myScore);
    const oppErred = lastScore !== null && winChance(best.score) - winChance(lastScore) >= 0.25;
    let cls = uci === best.move ? 'best' : classify(drop);
    if (oppErred && drop >= 0.2 && winChance(myScore) > -0.3) cls = 'miss';
    const entry = { ply, san: mv.san, cls, fenBefore: mv.before, best: best.move, bestScore: best.score };
    if (!['best', 'good'].includes(cls)) Object.assign(entry, explain(mv.before, uci, before, after, cls === 'miss'));
    review[ply] = entry;
    if (help.feedback) setEval(myScore);
    render();

    // Blunder shield: offer a take-back before the bot punishes it.
    if (cls === 'blunder' && help.warn > 0 && !mate) {
      board.setLayer('coach', entry.shapes);
      const undo = await new Promise((resolve) => {
        talk(`<b>Tunggu!</b> ${entry.text}
          <div class="row"><button class="btn primary" data-r="1">🛡 Tarik langkah${Number.isFinite(help.warn) ? ` (${help.warn})` : ''}</button>
          <button class="btn" data-r="0">Lanjut aja</button></div>`, 'worried', 'warn');
        coachEl.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => resolve(b.dataset.r === '1')));
      });
      if (gone) return;
      board.setLayer('coach', []);
      if (undo) {
        help.warn--; usedHelp = true; opts.onHelp?.(help);
        delete review[ply];
        if (help.feedback) setEval(lastScore ?? 0);
        board.undo();
        busy = false;
        board.setUser(color);
        talk('Oke! Sebelum jalan, cek: bidak mana yang diserang? Setelah langkahku, apa yang jadi tidak terlindungi?', 'happy');
        return;
      }
    }

    lastScore = myScore;
    if (help.feedback) {
      const tip = ['best', 'good', 'inaccuracy'].includes(cls) ? openingTip(board.chess, mv, seenTips) : null;
      const tipHtml = tip ? `<p class="tip">💡 ${tip}</p>` : '';
      if (oppErred && (cls === 'best' || cls === 'good')) talk('🔥 Lawan bikin kesalahan dan kamu langsung menghukumnya!' + tipHtml, 'wow');
      else if (cls === 'best') talk(pick(PRAISE) + tipHtml, 'happy');
      else if (cls === 'good') talk('Langkah bagus 👍' + tipHtml, 'happy');
      else {
        const head = { inaccuracy: 'Kurang akurat (?!)', mistake: 'Kesalahan (?)', miss: 'Kesempatan terlewat', blunder: 'Blunder (??)' }[cls];
        const mood = { inaccuracy: 'think', mistake: 'worried', miss: 'think', blunder: 'sad' }[cls];
        talk(`<b>${head}.</b> ${entry.text}${tipHtml}`, mood, cls === 'blunder' ? 'bad' : '');
        board.setLayer('coach', entry.shapes);
      }
    } else talk('Fokus! Pino kasih review setelah game selesai.', 'think');
    render();
    opts.onSave?.(board.chess.pgn());
    nextTurn();
  };

  function checkEnd() {
    const c = board.chess;
    if (!c.isGameOver()) return false;
    const result = c.isCheckmate() ? (c.turn() === me ? 'loss' : 'win') : 'draw';
    const why = c.isCheckmate() ? 'Skakmat' : c.isStalemate() ? 'Stalemate (remis)' : c.isThreefoldRepetition() ? 'Posisi berulang 3x' : c.isInsufficientMaterial() ? 'Materi tidak cukup untuk mate' : 'Aturan 50 langkah';
    finish(result, why);
    return true;
  }

  let showResult = () => {};
  function finish(result, why) {
    over = true;
    busy = true;
    board.setUser(null);
    board.layers.coach = [];
    const finalPgn = board.chess.pgn();
    showResult = () => {
      board.onMove = () => {};
      $('.moves').classList.remove('hidden');
      board.chess.loadPgn(finalPgn);
      board.layers.coach = [];
      board.setUser(null);
      renderResult(result, why, finalPgn);
    };
    renderResult(result, why, finalPgn);
    opts.onEnd?.(result, { usedHelp });
  }

  function renderResult(result, why, finalPgn) {
    const entries = Object.values(review);
    const count = (k) => entries.filter((e) => e.cls === k).length;
    const crown = result === 'win' && !usedHelp;
    const title = { win: crown ? '👑 Menang tanpa bantuan!' : '🎉 Kamu menang!', loss: 'Kalah kali ini', draw: 'Remis' }[result];
    const bad = entries.filter((e) => ['blunder', 'mistake', 'miss'].includes(e.cls));
    const list = bad.map((e, i) => `<li><button class="link" data-i="${i}">Langkah ${Math.floor(e.ply / 2) + 1}: <b>${e.san}${MARK[e.cls] || ''}</b></button> <span class="muted">${e.cls === 'miss' ? 'kesempatan terlewat' : e.cls === 'blunder' ? 'blunder' : 'kesalahan'}</span></li>`).join('');
    const actions = (opts.endActions || []).map((a, i) => `<button class="btn ${i === 0 ? 'primary' : ''}" data-act="${i}">${a.label}</button>`).join('');
    talk(`<h3>${title}</h3><p class="muted">${why}</p>
      <div class="summary"><span class="best">✓ ${count('best')} terbaik</span><span class="inaccuracy">?! ${count('inaccuracy')}</span><span class="mistake">? ${count('mistake')}</span><span class="miss">✗ ${count('miss')} terlewat</span><span class="blunder">?? ${count('blunder')}</span></div>
      ${bad.length ? `<p>Coba lagi momen pentingnya (seperti <i>Retry</i> di Game Review):</p><ol class="review">${list}</ol>` : '<p>Tidak ada kesalahan besar. Mantap!</p>'}
      <div class="row">${actions}</div>`, result === 'win' ? 'wow' : result === 'draw' ? 'think' : 'sad', result);
    coachEl.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => { const a = opts.endActions[+b.dataset.act]; a.fn ? a.fn() : (location.hash = a.href); }));
    coachEl.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => retry(bad[+b.dataset.i])));
    render();
  }

  // Replay a mistake position and let the player find a better move.
  function retry(e) {
    const backHtml = '<div class="row"><button class="btn" data-back>Kembali ke hasil</button></div>';
    let fails = 0;
    $('.moves').classList.add('hidden');
    board.load(e.fenBefore);
    board.layers.coach = [];
    board.setUser(color);
    talk(`<b>Retry:</b> di sini kamu main <b>${e.san}</b>. ${e.text || ''} Cari langkah yang lebih baik!${backHtml}`, 'think');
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
        talk(`✅ <b>${mv.san}</b> — benar, itu jauh lebih baik!${backHtml}`, 'wow');
      } else {
        fails++;
        board.undo();
        board.setUser(color);
        if (fails >= 2) board.setLayer('coach', [{ orig: e.best.slice(0, 2), dest: e.best.slice(2, 4), brush: 'green' }]);
        talk(`Belum tepat. ${fails >= 2 ? 'Lihat panah hijau.' : 'Coba lagi!'}${backHtml}`, 'worried');
      }
      wireBack();
    };
  }

  // toolbar
  $('.tools').onclick = async (ev) => {
    const a = ev.target.closest('button')?.dataset.a;
    if (!a || over) return;
    if (a === 'threat') { showThreats = !showThreats; if (showThreats) usedHelp = true; render(); return; }
    if (a === 'resign') { if (confirm('Yakin menyerah?')) finish('loss', 'Kamu menyerah'); return; }
    if (busy || board.chess.turn() !== me) return;
    if (a === 'hint' && help.hints > 0) {
      help.hints--; usedHelp = true; opts.onHelp?.(help);
      const [l] = await pre;
      if (gone || over) return;
      board.setLayer('hint', [{ orig: l.move.slice(0, 2), dest: l.move.slice(2, 4), brush: 'green' }]);
      talk('Coba ikuti panah hijau 😉 Pikirkan juga <i>kenapa</i> itu langkah bagus.', 'happy');
    }
    if (a === 'undo' && help.undo > 0 && board.chess.history().length >= 2) {
      help.undo--; usedHelp = true;
      const n = board.chess.history().length;
      board.undo(2);
      for (const k of Object.keys(review)) if (+k >= n - 2) delete review[k];
      lastScore = null;
      board.layers.hint = []; board.layers.coach = [];
      pre = coachAnalyse(board.chess.fen());
      pre.then((l) => { if (!gone && help.feedback && l[0]) setEval(l[0].score); });
      board.setUser(color);
      talk('Langkah ditarik. Coba lagi!', 'happy');
    }
    render();
  };

  talk(opts.pgn ? 'Lanjut game sebelumnya. Semangat!' : `Lawanmu: <b>${bot.name}</b>. ${bot.bio} Kamu main <b>${color === 'white' ? 'putih' : 'hitam'}</b>.`, 'happy');
  if (help.feedback) setEval(0);
  render();
  nextTurn();
  return () => { gone = true; board.destroy(); };
}
