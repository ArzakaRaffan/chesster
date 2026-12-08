// The curriculum ("Jalur Belajar"): units with learn -> guided practice -> mastery exam, plus spaced review.
// Why each piece exists: docs/KURIKULUM.md.
import { Board, gameHtml } from './board.js';
import { pickPuzzle, recordPuzzle, startPuzzle, bumpDaily, THEMES, explainSolution, explainMiss } from './puzzles.js';
import { STAGES, UNITS, EXAM, GUIDED, REVIEW_DAYS } from './data/curriculum.js';
import { OPENINGS } from './data/content.js';
import { DEEP_LINES } from './data/openings.js';
import { store, save } from './store.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { stamp, confetti, sfx } from './fx.js';
import PUZZLES from './data/puzzles.json';

const WHY = {
  id: [
    '<b>Ujian per unit (≥8/10).</b> Belajar sampai benar-benar kuasai, baru lanjut. Cara ini terbukti bikin murid rata-rata lebih baik dari 84% murid kelas biasa (Bloom, 1984).',
    '<b>Contoh dulu, bantuan dikurangi pelan-pelan.</b> Pemula paling cepat belajar dari contoh, lalu bantuannya dikurangi bertahap (Sweller; Renkl dkk., 2002).',
    '<b>Selalu menebak, bukan membaca.</b> Menguji diri sendiri adalah teknik belajar paling efektif (Dunlosky dkk., 2013).',
    '<b>Diulang dengan jeda 1-3-7-14-30 hari.</b> Jeda bikin ingatan lebih awet (Cepeda dkk., 2008).',
    '<b>Soal dicampur.</b> Di game beneran nggak ada yang bilang "ini soal garpu", jadi kamu harus terlatih mengenali polanya (Rohrer & Taylor, 2007).',
    '<b>Checklist Skak · Makan · Ancaman.</b> Strategi berpikir dari Steps Method, kurikulum resmi federasi catur Belanda.',
    '<b>Pola, pola, pola.</b> Pemain kuat mengenali ribuan pola di papan (Chase & Simon, 1973). Tiap unit = satu pola, dilatih berulang.',
  ],
  en: [
    '<b>An exam per unit (≥8/10).</b> Master it, then move on. This beats about 84% of conventionally taught students (Bloom, 1984).',
    '<b>Examples first, help fades gradually.</b> Novices learn fastest from worked examples with support removed step by step (Sweller; Renkl et al., 2002).',
    '<b>Always guess, never just read.</b> Testing yourself is among the most effective study techniques (Dunlosky et al., 2013).',
    '<b>Spaced over 1-3-7-14-30 days.</b> Gaps make memories last (Cepeda et al., 2008).',
    '<b>Mixed questions.</b> Real games never announce "this is a fork", so you learn to recognise the pattern (Rohrer & Taylor, 2007).',
    '<b>Checks · Captures · Threats.</b> The thinking routine from the Steps Method, the Dutch federation curriculum.',
    '<b>Patterns, patterns, patterns.</b> Strong players recognise thousands of patterns (Chase & Simon, 1973). One unit = one pattern, drilled repeatedly.',
  ],
};
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const prog = (u) => (store.path[u.id] ||= {});
const sideName = (c) => (c === 'white' ? L('putih', 'White') : L('hitam', 'Black'));

/** Has the unit's mastery bar been met? Auto-detected for drill/line/middle units. */
export function passed(u) {
  const t = u.task;
  if (t.type === 'puzzles') return !!prog(u).passed && (!t.drill || (store.mates[t.drill] || 0) >= 2);
  if (t.type === 'drills') return t.ids.every((d) => (store.mates[d] || 0) >= t.stars);
  if (t.type === 'lines') return lineIds(u).filter((id) => store.openings[id] === 2).length >= t.need;
  if (t.type === 'middle') return Object.keys(store.middle || {}).length >= t.need;
  return false;
}
const lineIds = (u) => u.task.ids || [...OPENINGS, ...DEEP_LINES].map((l) => l.id);
const unlocked = (u) => { const i = UNITS.indexOf(u); return i === 0 || passed(UNITS[i - 1]); };
export const currentUnit = () => UNITS.find((u) => !passed(u)) || null;

function schedule(uid, ok) {
  const r = store.review[uid] || { box: -1 };
  r.box = ok ? Math.min(REVIEW_DAYS.length - 1, r.box + 1) : 0;
  r.due = addDays(REVIEW_DAYS[r.box]);
  store.review[uid] = r;
}
export const dueUnits = () => UNITS.filter((u) => u.task.type === 'puzzles' && store.review[u.id]?.due <= today());
export const dueRedo = () => Object.entries(store.redo).filter(([, d]) => d <= today()).map(([id]) => id);
/** Puzzles failed anywhere come back tomorrow (retrieval of exactly what was missed). */
export function addRedo(id) { store.redo[id] = addDays(1); }

/** #/path, #/path/guided/<id>, #/path/exam/<id>, #/path/review */
export function pathScreen(app, sub, id) {
  // drill/line/middle units: passing is detected from progress elsewhere, so mark + schedule them here
  for (const u of UNITS) if (passed(u) && !prog(u).passed) { prog(u).passed = true; if (u.task.type === 'puzzles') schedule(u.id, true); save(); }
  const u = UNITS.find((x) => x.id === id);
  if (sub === 'guided' && u) return runSet(app, u, 'guided');
  if (sub === 'exam' && u) return runSet(app, u, 'exam');
  if (sub === 'review') return runSet(app, null, 'review');
  return overview(app);
}

function stepHref(u, step) {
  const t = u.task;
  if (step === 'learn') return `#/learn/lesson/${u.lesson}`;
  if (t.type === 'puzzles') return `#/path/${step}/${u.id}`;
  if (t.type === 'drills' || t.drill) return `#/learn/mate/${(t.ids || [t.drill]).find((d) => (store.mates[d] || 0) < 2) || (t.ids || [t.drill])[0]}`;
  if (t.type === 'lines') return '#/learn';
  if (t.type === 'middle') return '#/learn';
  return '#/learn';
}

function taskNote(u) {
  const t = u.task;
  if (t.type === 'puzzles') return L(`Ujian: ${EXAM.pass}/${EXAM.size} benar di percobaan pertama`, `Exam: ${EXAM.pass}/${EXAM.size} right on the first try`) + (t.drill ? L(' + ★★ latihan Benteng', ' + ★★ on the Rook drill') : '');
  if (t.type === 'drills') return L(`Ujian: ★★ di ${t.ids.length} latihan mat`, `Exam: ★★ on ${t.ids.length} mate drills`);
  if (t.type === 'lines') return L(`Ujian: hafal sempurna ${t.need} jalur (${lineIds(u).filter((i) => store.openings[i] === 2).length}/${t.need})`, `Exam: ${t.need} lines memorised perfectly (${lineIds(u).filter((i) => store.openings[i] === 2).length}/${t.need})`);
  return L(`Ujian: lulus ${t.need} tantangan middlegame (${Object.keys(store.middle || {}).length}/${t.need})`, `Exam: solve ${t.need} middlegame challenges (${Object.keys(store.middle || {}).length}/${t.need})`);
}

function overview(app) {
  const cur = currentUnit();
  const due = dueUnits().length + Math.min(2, dueRedo().length);
  const pill = (u, step, label, done, on) => (on
    ? `<a class="step ${done ? 'done' : ''}" href="${stepHref(u, step)}">${done ? icon('check') : ''}${label}</a>`
    : `<span class="step off">${label}</span>`);
  app.innerHTML = `<section class="page path">
    <div class="page-head"><div class="grow"><p class="kicker">${L('Kurikulum 400 → 1000', 'Curriculum 400 → 1000')}</p><h1>${L('Jalur Belajar', 'Learning Path')}</h1></div>
      <a class="btn ${due ? 'primary' : ''}" href="#/path/review">${icon('reset')} ${due ? L(`Ulangan hari ini (${due})`, `Today's review (${due})`) : L('Ulangan', 'Review')}</a></div>
    <p class="lede">${L('Tiap unit: <b>pelajari</b> contohnya, <b>latihan</b> dengan bantuan, lalu <b>ujian</b> tanpa bantuan. Lulus ujian membuka unit berikutnya, dan unit yang lulus akan diulang 1, 3, 7, 14, lalu 30 hari kemudian supaya nggak lupa.', 'Each unit: <b>study</b> the example, <b>practise</b> with help, then take the <b>exam</b> without help. Passing opens the next unit, and passed units come back after 1, 3, 7, 14 and 30 days so they stick.')}
</p>
    <details class="why"><summary>${L('Kenapa caranya begini?', 'Why this way?')}</summary><ul>${L(WHY).map((w) => `<li>${w}</li>`).join('')}</ul></details>
    <div class="scroll fill stages">${STAGES.map((s) => `<section class="stage-block">
      <header><span class="stage-n">${L('Tahap', 'Stage')} ${s.n}</span><h2>${L(s.name)}</h2><span class="muted small">${s.range} · ${L(s.motto)}</span></header>
      <ol class="units">${UNITS.filter((u) => u.stage === s.n).map((u) => {
        const on = unlocked(u), ok = passed(u), p = prog(u);
        const r = store.review[u.id];
        return `<li class="unit ${ok ? 'passed' : ''} ${u === cur ? 'current' : ''} ${on ? '' : 'locked'}">
          <span class="unum">${ok ? icon('check') : UNITS.indexOf(u) + 1}</span>
          <div class="ubody"><h3>${L(u.title)}</h3><p>${L(u.goal)}</p><small class="muted">${taskNote(u)}${r ? ` · ${L('ulang', 'review')} ${r.due}` : ''}</small>
            <div class="steps">${pill(u, 'learn', L('1. Pelajari', '1. Study'), store.lessons[u.lesson], on)}${pill(u, 'guided', L('2. Latihan', '2. Practise'), p.guided || ok, on)}${pill(u, 'exam', L('3. Ujian', '3. Exam'), ok, on)}</div></div>
        </li>`;
      }).join('')}</ol></section>`).join('')}</div>
  </section>`;
  return null;
}

// ---------- practice / exam / review runner ----------
function buildSet(u, mode) {
  const used = [];
  const take = (theme, rating) => { const p = pickPuzzle(theme, rating, used); used.push(p.id); return p; };
  const R = store.puzzleRating;
  if (mode === 'review') {
    const items = dueRedo().slice(0, 2).map((pid) => ({ p: PUZZLES.find((x) => x.id === pid), redo: true })).filter((x) => x.p);
    used.push(...items.map((x) => x.p.id));
    const units = dueUnits();
    for (let i = 0; items.length < 6 && units.length; i++) { const v = units[i % units.length]; items.push({ p: take(v.task.theme, R - 50), unit: v.id }); }
    return items.sort(() => Math.random() - 0.5);
  }
  const t = u.task;
  const base = R - (t.easy || 0) - (mode === 'guided' ? 150 : 50);
  if (mode === 'guided') return Array.from({ length: GUIDED.size }, (_, i) => ({ p: take(i % 2 && t.also ? t.also : t.theme, base) }));
  const prev = UNITS.slice(0, UNITS.indexOf(u)).filter((x) => x.task.type === 'puzzles' && x.task.theme !== 'mix');
  const mixed = prev.length >= 2 ? EXAM.mixed : 0; // interleave once there is something to mix
  const items = Array.from({ length: EXAM.size - mixed }, (_, i) => ({ p: take(i % 3 === 2 && t.also ? t.also : t.theme, base) }));
  for (let i = 0; i < mixed; i++) items.push({ p: take(prev[Math.floor(Math.random() * prev.length)].task.theme, base), mixed: true });
  return items.sort(() => Math.random() - 0.5);
}

function runSet(app, u, mode) {
  const items = buildSet(u, mode);
  if (!items.length) {
    const next = Object.values(store.review).map((r) => r.due).sort()[0];
    app.innerHTML = `<section class="page"><div class="page-head"><a href="#/path" class="back">${icon('left')}</a><h1 class="grow">${L('Ulangan', 'Review')}</h1></div>
      <div class="empty"><p>${L('Nggak ada yang perlu diulang hari ini.', 'Nothing is due today.')}</p><p class="muted">${next ? L(`Ulangan berikutnya: ${next}`, `Next review: ${next}`) : L('Lulus satu ujian dulu, nanti unitnya muncul di sini.', 'Pass an exam first and its unit will show up here.')}</p>
      <a class="btn primary" href="#/path">${L('Ke Jalur Belajar', 'To the Learning Path')}</a></div></section>`;
    return null;
  }
  const guided = mode === 'guided', exam = mode === 'exam';
  const title = mode === 'review' ? L('Ulangan campuran', 'Mixed review') : `${L(u.title)} · ${guided ? L('Latihan', 'Practice') : L('Ujian', 'Exam')}`;
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head"><a href="#/path" class="back">${icon('left')}</a><h2>${title}</h2></div>
      <ol class="dots">${items.map(() => '<li></li>').join('')}</ol>
      ${guided ? `<div class="checklist"><b>${L('Sebelum jalan, cek:', 'Before you move, check:')}</b><span>1. ${L('Bisa skak atau mat?', 'Any check or mate?')}</span><span>2. ${L('Bisa makan bidak?', 'Any capture?')}</span><span>3. ${L('Ada bidakku yang terancam?', 'Is anything of mine attacked?')}</span></div>` : ''}
      <div class="coach"></div>
      <div class="tools">${guided ? `<button data-a="hint">${icon('bulb')}<span>${L('Petunjuk', 'Hint')}</span></button>` : ''}<button data-a="next" class="primary" disabled>${icon('right')}<span>${L('Lanjut', 'Next')}</span></button></div>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'));
  const dots = [...app.querySelectorAll('.dots li')];
  const results = [];
  let i = -1, run = null, miss = false, missP = null;

  function next() {
    run?.cancel();
    i++;
    if (i >= items.length) return finish();
    dots.forEach((d, k) => d.classList.toggle('cur', k === i));
    miss = false; missP = null;
    $('[data-a=next]').disabled = true;
    const it = items[i];
    run = startPuzzle(board, it.p, {
      onStart: (c) => {
        const lead = it.redo ? L('Soal yang kemarin salah. ', 'One you missed before. ') : it.mixed ? L('Soal campuran. ', 'Mixed question. ') : '';
        say(coachEl, `${lead}${L(`Kamu <b>${sideName(c)}</b>.`, `You are <b>${sideName(c)}</b>.`)} ${guided && i < GUIDED.shown ? L('Bidak yang harus jalan sudah ditandai. Cari ke mana.', 'The piece to move is marked. Find where it goes.') : exam ? L('Satu kesempatan. Cek dulu sebelum jalan.', 'One chance. Check before you move.') : L('Cari langkah terbaik.', 'Find the best move.')}`, 'think');
        if (guided && i < GUIDED.shown) setTimeout(() => run?.hint(), 700); // worked-example step, faded after the first ones
      },
      onRight: () => { sfx('good'); say(coachEl, L('Betul. Lanjutkan.', 'Right. Keep going.'), 'happy'); },
      onWrong: (m) => {
        sfx('bad');
        if (!miss) { miss = true; if (!guided) addRedo(it.p.id); }
        const at = i, strict = exam || mode === 'review';
        if (strict) { stamp(board.wrap, L('SALAH', 'WRONG'), 'bad', { hold: 400 }); setTimeout(() => run.solution(), 600); }
        say(coachEl, L('Belum tepat. Aku cek dulu kenapa…', 'Not quite. Let me show you why…'), 'worried');
        const p = missP = explainMiss(m);
        p.then((why) => {
          if (at !== i || p !== missP || strict) return; // strict: the solved message below includes it
          say(coachEl, `${why} ${strict ? L('Lihat solusinya. Soal ini muncul lagi di Ulangan.', 'Watch the solution. This one comes back in Review.') : L('Coba lagi: skak, makan, ancaman.', 'Try again: checks, captures, threats.')}`, 'worried');
        });
      },
      onSolved: async (clean, key) => {
        const at = i;
        const ex = explainSolution(it.p, key);
        if (ex?.shapes.length) board.setLayer('why', ex.shapes);
        const ok = !miss && (guided || clean);
        results.push({ ...it, ok });
        dots[i].classList.add(ok ? 'ok' : 'bad');
        if (exam) recordPuzzle(it.p, ok);
        if (mode === 'review' && it.redo && ok) delete store.redo[it.p.id];
        save();
        if (ok) stamp(board.wrap, L('BENAR', 'RIGHT'), 'good', { hold: 350 });
        $('[data-a=next]').disabled = false;
        if (i === items.length - 1) $('[data-a=next] span').textContent = L('Lihat hasil', 'See results');
        const missWhy = !ok && missP ? await missP : '';
        if (at !== i) return;
        say(coachEl, `${ok ? L('Benar.', 'Right.') : `${missWhy ? `<p>${L('Langkahmu tadi:', 'Your move:')} ${missWhy}</p>` : ''}${L('Solusinya:', 'The solution:')}`}${ex ? `<p>${ex.text}</p>` : ''}`, ok ? 'happy' : 'think');
      },
    });
  }

  function finish() {
    board.setUser(null);
    const score = results.filter((r) => r.ok).length;
    let html;
    if (guided) {
      prog(u).guided = true; bumpDaily('learn'); save();
      html = `<h3>${L('Latihan selesai', 'Practice done')}</h3><p>${L(`${score}/${items.length} tanpa salah.`, `${score}/${items.length} without a mistake.`)} ${L('Kalau sudah yakin, ambil ujiannya.', 'When you feel ready, take the exam.')}</p>
        <div class="row"><a class="btn primary" href="#/path/exam/${u.id}">${L('Ambil ujian', 'Take the exam')}</a><a class="btn" href="#/path/guided/${u.id}">${L('Latihan lagi', 'Practise again')}</a></div>`;
    } else if (exam) {
      const ok = score >= EXAM.pass;
      if (ok) { prog(u).passed = true; schedule(u.id, true); stamp(board.wrap, L('LULUS', 'PASSED'), 'mate', { big: true, hold: 1400 }); confetti(90); sfx('win'); }
      else sfx('lose');
      prog(u).best = Math.max(prog(u).best || 0, score);
      save();
      const missedThemes = [...new Set(results.filter((r) => !r.ok).map((r) => L(THEMES[r.p.themes.find((t) => THEMES[t]) || 'mix']?.name || THEMES.mix.name)))];
      html = ok
        ? `<h3>${L('Lulus!', 'Passed!')} ${score}/${items.length}</h3><p>${L('Unit berikutnya terbuka. Unit ini akan muncul lagi di Ulangan besok, supaya polanya nempel.', 'The next unit is open. This one comes back in tomorrow\'s Review so the pattern sticks.')}</p>
          <div class="row"><a class="btn primary" href="#/path">${L('Ke unit berikutnya', 'Next unit')}</a></div>`
        : `<h3>${score}/${items.length}. ${L(`Perlu ${EXAM.pass} buat lulus.`, `You need ${EXAM.pass} to pass.`)}</h3><p>${L('Soal yang salah sudah masuk Bank Salah. Yang perlu diperkuat:', 'The misses went into your mistake bank. Worth strengthening:')} <b>${missedThemes.join(', ')}</b>.</p>
          <div class="row"><a class="btn primary" href="#/path/guided/${u.id}">${L('Latihan dulu', 'Practise first')}</a><a class="btn" href="#/path/exam/${u.id}">${L('Ujian ulang (soal baru)', 'Retake (new questions)')}</a></div>`;
    } else {
      const byUnit = {};
      for (const r of results) if (r.unit) byUnit[r.unit] = (byUnit[r.unit] ?? true) && r.ok;
      for (const [uid, ok] of Object.entries(byUnit)) schedule(uid, ok);
      bumpDaily('learn'); save();
      html = `<h3>${L('Ulangan selesai', 'Review done')}: ${score}/${items.length}</h3><p>${L('Unit yang benar semua diundur ke jadwal berikutnya yang lebih jauh. Yang masih salah balik ke besok.', 'Units you got fully right move to a longer gap. Anything missed comes back tomorrow.')}</p>
        <div class="row"><a class="btn primary" href="#/path">${L('Ke Jalur Belajar', 'To the Learning Path')}</a></div>`;
    }
    say(coachEl, html, score >= items.length * 0.8 ? 'wow' : 'think');
  }

  $('.tools').onclick = (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'next') next();
    if (a === 'hint') run?.hint();
  };
  next();
  return () => { run?.cancel(); board.destroy(); };
}
