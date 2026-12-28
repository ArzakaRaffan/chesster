// Lessons, opening/master-game trainer, checkmate drills.
import { Board, gameHtml, boardSlot } from './board.js';
import { analyse } from './engine.js';
import { LESSONS, OPENINGS, MATE_DRILLS, MASTER_GAMES } from './data/content.js';
import { DEEP_LINES, FAMILIES } from './data/openings.js';
import { MIDDLEGAMES } from './data/middlegames.js';
import { REVIEW_DAYS, UNITS } from './data/curriculum.js';
import { LESSON_STEPS } from './data/lessonSteps.js';
import { winChance, hanging, openingTip, motif } from './coach.js';
import { Chess } from 'chess.js';
import { THEMES, bumpDaily } from './puzzles.js';
import { store, save } from './store.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { pname } from './coach.js';
import { stamp, confetti, sfx } from './fx.js';
import { miniBoard, fenAfter } from './mini.js';
import { ARCHIVE, plyOf } from './data/archive.js';

// Archive games flagged `master` become Master Class lines too: archive notes where they exist, auto captions elsewhere.
const ARCHIVE_MASTERS = ARCHIVE.filter((g) => g.master).sort((a, b) => a.year - b.year).map((g) => {
  const c = new Chess();
  c.loadPgn(g.pgn);
  const notes = Object.fromEntries(g.notes.map((n) => [plyOf(n[0]), n]));
  const nm = (p) => L(p);
  return {
    id: g.id, name: g.name, side: g.master, event: g.event, bio: g.story,
    get players() { return `${nm(g.white)} vs ${nm(g.black)}`; },
    moves: c.history({ verbose: true }).map((m, i) => [m.san, notes[i]?.[2], notes[i]?.[3], m]),
  };
});
export const MASTERS = [...MASTER_GAMES, ...ARCHIVE_MASTERS];
export const LINES = [...OPENINGS, ...DEEP_LINES, ...MASTERS];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** Plain caption for an unannotated move, built from chess.js's verbose move. */
function autoNote(m) {
  let t = m.san.startsWith('O-O') ? (m.san === 'O-O-O' ? L('Rokade panjang.', 'Castles long.') : L('Rokade pendek.', 'Castles short.'))
    : m.captured ? L(`${cap(pname(m.piece))} makan ${pname(m.captured)} di ${m.to}.`, `${cap(pname(m.piece))} takes the ${pname(m.captured)} on ${m.to}.`)
      : L(`${cap(pname(m.piece))} ke ${m.to}.`, `${cap(pname(m.piece))} to ${m.to}.`);
  if (m.promotion) t += L(` Promosi jadi ${pname(m.promotion)}!`, ` Promotes to a ${pname(m.promotion)}!`);
  return t + (m.san.endsWith('#') ? L(' Skakmat!', ' Checkmate!') : m.san.endsWith('+') ? L(' Skak!', ' Check!') : '');
}
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const back = (href = '#/learn') => `<a href="${href}" class="back" aria-label="${L('Kembali', 'Back')}">${icon('left')}</a>`;
const KIND = { main: { id: 'Jalur utama', en: 'Main line' }, side: { id: 'Variasi', en: 'Sideline' }, trap: { id: 'Jebakan', en: 'Trap' } };

// Spaced review of memorised lines (Leitner boxes over REVIEW_DAYS).
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
export const lineDue = (id) => store.lineReview?.[id] && store.lineReview[id].due <= today();
function scheduleLine(id, perfect) {
  store.lineReview ||= {};
  const r = store.lineReview[id] || { box: -1 };
  r.box = perfect ? Math.min(REVIEW_DAYS.length - 1, r.box + 1) : 0;
  r.due = addDays(REVIEW_DAYS[r.box]);
  store.lineReview[id] = r;
}

let tab = 'lessons';
export function learnScreen(app, kind, id) {
  if (kind === 'lesson') return lessonPage(app, LESSONS.find((l) => l.id === id));
  if (kind === 'line') return lineTrainer(app, LINES.find((l) => l.id === id));
  if (kind === 'coords') return coordsDrill(app);
  if (kind === 'mate') return mateDrill(app, MATE_DRILLS.find((d) => d.id === id));
  if (kind === 'middle') return middleChallenge(app, MIDDLEGAMES.find((m) => m.id === id));

  const TABS = [['lessons', 'book', L('Pelajaran', 'Lessons')], ['openings', 'knight', 'Opening'], ['middle', 'swords', 'Middlegame'], ['mates', 'king', L('Latihan Mat', 'Mate Drills')], ['masters', 'crown', L('Kelas Master', 'Master Class')]];
  app.innerHTML = `<section class="page">
    <div class="page-head"><h1 class="grow">${L('Belajar', 'Learn')}</h1>
      <div class="tabs stack">${TABS.map(([k, ic, label]) => `<button data-t="${k}">${icon(ic)}${label}</button>`).join('')}</div></div>
    <div class="grid fill scroll stagger"></div></section>`;
  const grid = app.querySelector('.grid');
  const tile = (i, href, head, title, sub, foot = '', c = 'var(--green)') => `<a class="tile" href="${href}" style="--i:${i};--c:${c}">${head}
    <div class="txt"><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}${foot ? `<small>${foot}</small>` : ''}</div></a>`;
  const ic = (name, cls = '') => `<span class="tile-ic">${icon(name, cls)}</span>`;
  // diagram tile: the position on top like a newspaper chess column, caption underneath
  const dtile = (i, href, fen, head, title, foot = '', opts = {}) => `<a class="tile dg" href="${href}" style="--i:${i}">${miniBoard(fen, opts)}
    <div class="cap">${head}<div class="txt"><h3>${title}</h3>${foot ? `<small>${foot}</small>` : ''}</div></div></a>`;
  const draw = () => {
    app.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    grid.classList.toggle('diagrams', tab !== 'openings');
    const done = store.lessons;
    grid.innerHTML = {
      lessons: () => LESSONS.map((l, i) => dtile(i, `#/learn/lesson/${l.id}`, l.diagram?.fen || START, `<span class="num ${done[l.id] ? 'done' : ''}">${done[l.id] ? icon('check') : i + 1}</span>`, L(l.title), L(l.tag),
        { mark: (l.diagram?.shapes || []).filter((s) => !s.dest).map((s) => s.orig) })).join('')
        + dtile(LESSONS.length, '#/learn/coords', '8/8/8/8/8/8/8/8 w - - 0 1', ic('target'), L('Latihan Petak: 30 detik', 'Square Drill: 30 seconds'), L(`Rekor: ${store.coordsBest || 0}`, `Best: ${store.coordsBest || 0}`), { mark: ['e4', 'g7', 'b3', 'd6'] }),
      openings: () => FAMILIES.map((f) => `<section class="family"><header><h3>${L(f.name)}</h3><p class="muted small">${L(f.who)}</p>
          <ul class="ideas">${L(f.ideas).map((x) => `<li>${x}</li>`).join('')}</ul></header>
          <div class="family-lines">${f.lines.map((lid) => {
            const o = LINES.find((x) => x.id === lid);
            const st = store.openings[lid];
            return `<a class="line-row" href="#/learn/line/${lid}"><span class="kind ${o.kind || 'main'}">${L(KIND[o.kind || 'main'])}</span>
              <span class="nm">${L(o.name)}</span><small class="muted">${o.moves.length} ${L('langkah', 'plies')}</small>
              <span class="st">${lineDue(lid) ? `<b class="due">${'review'}</b>` : st === 2 ? icon('check', 'ok') : st ? '·' : ''}</span></a>`;
          }).join('')}</div></section>`).join(''),
      middle: () => MIDDLEGAMES.map((m, i) => dtile(i, `#/learn/middle/${m.id}`, fenAfter(m.setup), ic('swords'), `${L(m.title)} ${store.middle?.[m.id] ? icon('check', 'ok') : ''}`, L(m.theme))).join(''),
      mates: () => [[L('Pola mat: cari langkah kuncinya', 'Mating patterns: find the key move'), MATE_DRILLS.filter((d) => d.par)],
        [L('Mat di endgame: giring rajanya', 'Endgame mates: herd the king'), MATE_DRILLS.filter((d) => !d.par)]].map(([h, list]) => `<h4 class="grid-head">${h}</h4>`
        + list.map((d, i) => dtile(i, `#/learn/mate/${d.id}`, d.fen, ic('king'), L(d.name),
          `<span class="stars">${stars(store.mates[d.id] || 0)}</span> · ${d.par ? L(`mat dalam ${d.par}`, `mate in ${d.par}`) : L(`maks ${d.limit} langkah`, `${d.limit} moves max`)}`)).join('')).join(''),
      masters: () => MASTERS.map((g, i) => dtile(i, `#/learn/line/${g.id}`, fenAfter(g.moves.map((m) => m[0])), ic('crown'), `${L(g.name)} ${store.openings[g.id] ? icon('check', 'ok') : ''}`,
        `${g.players} · ${L(g.event)}`, { orientation: g.side })).join(''),
    }[tab]();
    grid.scrollTop = 0;
    grid.classList.remove('stagger'); void grid.offsetWidth; grid.classList.add('stagger');
  };
  app.querySelector('.tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } };
  draw();
  return null;
}

function lessonPage(app, l) {
  if (!l) { location.hash = '#/learn'; return null; }
  tab = 'lessons';
  const pr = l.practice;
  const practice = pr.theme ? { href: `#/puzzles/${pr.theme}`, label: L(`Latihan: ${L(THEMES[pr.theme].name)}`, `Practice: ${L(THEMES[pr.theme].name)}`) }
    : pr.openings ? { href: `#/learn/line/${OPENINGS[0].id}`, label: L('Latihan opening', 'Practice openings') }
      : pr.mates ? { href: '#/learn/mate/kq', label: L('Latihan skakmat', 'Practice mates') }
      : pr.coords ? { href: '#/learn/coords', label: L('Latihan nama petak', 'Square-name drill') }
        : { href: '#/play', label: L('Latihan lawan bot', 'Practice vs a bot') };
  const nextL = LESSONS[LESSONS.indexOf(l) + 1];
  const unit = UNITS.find((u) => u.lesson === l.id && ['puzzles', 'safety'].includes(u.task.type));
  const diags = [l.diagram, l.diagram2].filter(Boolean);
  if (!diags.length) diags.push({ fen: l.id === 'basicmate' ? MATE_DRILLS.find((d) => d.id === 'kq').fen : START, shapes: [] });
  // Worked example -> you play it (help fades) -> one concept question -> straight into practice.
  const { tries = [], quiz = null } = LESSON_STEPS[l.id] || {};
  const steps = ['read', ...tries.map((_, i) => i), ...(quiz ? ['quiz'] : []), 'done'];
  const solved = new Set();
  app.innerHTML = `<section class="lesson">
    <div class="stage">${boardSlot()}<div class="seg diag hidden"></div></div>
    <aside class="panel">
      <div class="panel-head">${back()}<span class="tag">${L(l.tag)}</span><h2>${L(l.title)}</h2></div>
      <ol class="dots">${steps.map(() => '<li></li>').join('')}</ol>
      <div class="text step-body"></div>
      <div class="row step-nav"><button class="btn" data-prev>${icon('left')} ${L('Balik', 'Back')}</button><button class="btn primary" data-next>${L('Lanjut', 'Next')} ${icon('right')}</button></div>
    </aside></section>`;
  const $ = (s) => app.querySelector(s);
  const board = new Board($('.board'));
  const body = $('.step-body'), dots = [...app.querySelectorAll('.dots li')];
  let k = 0, fails = 0;

  const showDiag = (d) => { board.cg.set({ orientation: 'white' }); board.load(d.fen); board.setUser(null); board.layers = {}; board.setLayer('lesson', d.shapes); };
  const canNext = () => steps[k] === 'read' || steps[k] === 'done' || solved.has(k);
  const nav = () => {
    dots.forEach((d, i) => { d.classList.toggle('cur', i === k); d.classList.toggle('ok', solved.has(i) || (i < k && typeof steps[i] !== 'number' && steps[i] !== 'quiz')); });
    $('[data-prev]').disabled = k === 0;
    $('[data-next]').disabled = !canNext();
    $('[data-next]').classList.toggle('hidden', steps[k] === 'done');
  };

  function render() {
    const s = steps[k];
    fails = 0;
    $('.diag').classList.add('hidden');
    if (s === 'read') {
      showDiag(diags[0]);
      body.innerHTML = `<p class="kicker">${L('1 · Pahami contohnya', '1 · Study the example')}</p>${L(l.body)}`;
      if (diags.length > 1) {
        const seg = $('.diag');
        seg.classList.remove('hidden');
        seg.innerHTML = diags.map((_, i) => `<button data-d="${i}" class="${i ? '' : 'on'}">${L('Diagram', 'Diagram')} ${i + 1}</button>`).join('');
        seg.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); showDiag(diags[+b.dataset.d]); sfx('move'); };
      }
    } else if (typeof s === 'number') tryStep(tries[s]);
    else if (s === 'quiz') quizStep();
    else doneStep();
    nav();
  }

  function tryStep(t) {
    const me = new Chess(t.fen).turn(), side = me === 'w' ? 'white' : 'black';
    board.layers = {};
    board.cg.set({ orientation: side });
    board.load(t.fen);
    board.setUser(solved.has(k) ? null : side);
    body.innerHTML = `<p class="kicker">${L(`${steps[k] + 2} · Giliranmu`, `${steps[k] + 2} · Your turn`)} (${L(side === 'white' ? 'putih' : 'hitam', side)})</p><p>${L(t.ask)}</p><div class="feedback"></div>`;
    if (solved.has(k)) feedback(true, L(t.why));
    board.onMove = (mv) => {
      const g = board.chess;
      const ok = t.mate ? g.isCheckmate() : t.safe ? !hanging(g, me).length : t.moves.includes(mv.san);
      board.setUser(null);
      if (ok) {
        solved.add(k); sfx('good');
        stamp(board.wrap, L('BENAR', 'RIGHT'), 'good', { hold: 350 });
        board.setLayer('why', motif(mv.before, mv.from + mv.to + (mv.promotion || '')).shapes);
        feedback(true, L(t.why));
        return nav();
      }
      fails++; sfx('bad');
      feedback(false, whyNot(t, g, mv, me) + (fails >= 2 ? ` ${L('Petunjuk: lihat panah hijau.', 'Hint: follow the green arrow.')}` : ''));
      const at = k;
      setTimeout(() => {
        if (at !== k || board.chess.fen() === t.fen) return; // moved to another step meanwhile
        board.undo(); board.setUser(side);
        if (fails >= 2) { const a = answerOf(t); board.setLayer('hint', [{ orig: a.from, dest: a.to, brush: 'green' }]); }
      }, 900);
    };
  }

  /** Words for a wrong try: stalemate, not-mate, what's left hanging, an opening principle, or the step's own note. */
  function whyNot(t, g, mv, me) {
    if (g.isStalemate()) return L('Itu <b>pat</b>: raja lawan nggak bisa jalan tapi nggak diskak. Remis!', "That's <b>stalemate</b>: no moves, no check. A draw!");
    if (t.mate) return g.inCheck() ? L('Skak, tapi raja lawan masih bisa kabur atau ditolong. Cari petak yang nutup semua jalan.', 'Check, but the king can still escape or be helped. Find the square that covers everything.')
      : L('Itu bukan skak. Skakmat selalu dimulai dari skak.', "That isn't even check. Mate always starts with a check.");
    const hung = hanging(g, me);
    if (hung.length) return L(`${pname(g.get(hung[0]).type)}mu di ${hung[0]} jadi bisa dimakan.`, `Your ${pname(g.get(hung[0]).type)} on ${hung[0]} can be taken.`);
    const tip = l.id === 'opening' && openingTip(g, mv, new Set());
    if (tip) return tip;
    if (t.else) return L(t.else);
    // say what *their* move actually did, so the gap to the idea is visible
    const m = motif(mv.before, mv.from + mv.to + (mv.promotion || '')), san = `<b>${mv.san}</b>`;
    const said = {
      check: L(`${san} memang skak, tapi habis rajanya menghindar, lawan nggak rugi apa-apa.`, `${san} is check, but once the king steps away they've lost nothing.`),
      capture: L(`${san} makan sesuatu, tapi bukan itu yang paling untung di sini.`, `${san} wins something, but not the most here.`),
    }[m.kind] || (['fork', 'double', 'discovered'].includes(m.kind)
      ? L(`${san} ada idenya, tapi lawan punya jawaban.`, `${san} has an idea, but they have an answer.`)
      : L(`${san} nggak bikin ancaman yang memaksa lawan.`, `${san} doesn't force anything.`));
    return `${said} ${L('Baca lagi pertanyaannya.', 'Reread the question.')}`;
  }
  function answerOf(t) {
    const c = new Chess(t.fen);
    if (t.moves) return c.move(t.moves[0]);
    return c.moves({ verbose: true }).find((m) => { const g = new Chess(t.fen); g.move(m.san); return t.mate ? g.isCheckmate() : !hanging(g, g.turn() === 'w' ? 'b' : 'w').length; });
  }
  const feedback = (ok, html) => { const f = body.querySelector('.feedback'); f.className = `feedback ${ok ? 'ok' : 'bad'}`; f.innerHTML = `<b>${ok ? L('Benar.', 'Right.') : L('Belum.', 'Not yet.')}</b> ${html}`; };

  function quizStep() {
    showDiag(diags[0]);
    const right = solved.has(k);
    body.innerHTML = `<p class="kicker">${L('Cek pemahaman', 'Check your understanding')}</p><p><b>${L(quiz.q)}</b></p>
      <div class="choices">${quiz.options.map((o, i) => `<button class="choice ${right && i === quiz.answer ? 'ok' : ''}" data-i="${i}" ${right ? 'disabled' : ''}>${L(o)}</button>`).join('')}</div><div class="feedback"></div>`;
    if (right) feedback(true, L(quiz.why));
    body.querySelector('.choices').onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (!b || b.disabled) return;
      if (+b.dataset.i === quiz.answer) {
        solved.add(k); sfx('good'); b.classList.add('ok');
        body.querySelectorAll('.choice').forEach((x) => (x.disabled = true));
        feedback(true, L(quiz.why)); nav();
      } else { sfx('bad'); b.classList.add('bad'); b.disabled = true; feedback(false, L('Coba pilihan lain. Ingat lagi contohnya di langkah 1.', 'Try another one. Think back to the example in step 1.')); }
    };
  }

  function doneStep() {
    showDiag(diags[0]);
    if (!store.lessons[l.id]) { store.lessons[l.id] = true; bumpDaily('learn'); save(); }
    const go = unit ? { href: `#/path/guided/${unit.id}`, label: L('Latihan terbimbing (5 soal)', 'Guided practice (5 puzzles)') } : practice;
    body.innerHTML = `<p class="kicker">${L('Selesai', 'Done')}</p><h3>${L('Sekarang latih sampai otomatis', 'Now drill it until it is automatic')}</h3>
      <p>${L('Paham sekali belum cukup. Pola baru nempel kalau kamu ketemu dia berkali-kali di posisi yang beda-beda. Latihan berikutnya pakai posisi dari game beneran, dan tiap soal dijelasin.', "Understanding it once isn't enough. A pattern sticks when you meet it many times in different positions. Next up: positions from real games, each one explained.")}</p>
      <div class="row"><a class="btn primary" href="${go.href}">${icon('target')} ${go.label}</a>${nextL ? `<a class="btn" href="#/learn/lesson/${nextL.id}">${L('Pelajaran berikutnya', 'Next lesson')} ${icon('right')}</a>` : ''}</div>`;
  }

  $('[data-next]').onclick = () => { if (canNext() && k < steps.length - 1) { k++; render(); } };
  $('[data-prev]').onclick = () => { if (k > 0) { k--; render(); } };
  render();
  return () => board.destroy();
}

/** Play through an opening or a master game; the player guesses `side`'s moves. */
function lineTrainer(app, line) {
  if (!line) { location.hash = '#/learn'; return null; }
  const master = MASTERS.includes(line);
  const hero = master && line.players.split(' vs ')[line.side === 'white' ? 0 : 1];
  tab = master ? 'masters' : 'openings';
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head">${back()}<h2>${L(line.name)}</h2></div>
      <p class="muted small">${master ? `${line.players} · ${L(line.event)}<br>${L(line.bio)}` : L(line.desc)}</p>
      <div class="coach"></div>
      <div class="tools">
        <button data-a="show">${icon('bulb')}<span>${L('Kasih tahu', 'Show me')}</span></button>
        <button data-a="restart">${icon('reset')}<span>${L('Ulang', 'Restart')}</span></button>
      </div>
      <ol class="notes"></ol>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'), { orientation: line.side });
  let i = 0, wrong = 0, mistakes = 0, timer = 0, gone = false;
  const target = () => board.chess.moves({ verbose: true }).find((m) => m.san === line.moves[i][0]);
  const text = (m) => (m[1] ? L(m[1], m[2]) : autoNote(m[3]));
  const note = (m) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>${m[0]}</b> ${text(m)}`;
    $('.notes').append(li);
    li.scrollIntoView({ block: 'nearest' });
  };

  function advance() {
    if (gone) return;
    if (i >= line.moves.length) {
      board.setUser(null);
      const perfect = mistakes === 0;
      store.openings[line.id] = Math.max(+store.openings[line.id] || 0, perfect ? 2 : 1);
      if (!master) scheduleLine(line.id, perfect);
      bumpDaily('learn'); save();
      stamp(board.wrap, perfect ? L('SEMPURNA!', 'PERFECT!') : L('HAFAL!', 'NAILED IT!'), perfect ? 'gold' : 'good', { big: perfect });
      if (perfect) confetti(80);
      say(coachEl, `<h3>${perfect ? L('Sempurna!', 'Perfect!') : L('Selesai!', 'Done!')}</h3><p>${perfect ? L('Nggak salah sekali pun.', 'Not a single mistake.') : L(`${mistakes} kali salah tebak. Ulangi sampai sempurna!`, `${mistakes} wrong guesses. Go again until it's perfect!`)}</p>
        <div class="row"><button class="btn primary" data-a="restart">${icon('reset')} ${L('Ulangi', 'Again')}</button><a class="btn" href="#/play">${L('Pakai di game', 'Use it in a game')} ${icon('right')}</a></div>`, perfect ? 'wow' : 'happy', perfect ? 'win' : '');
      return;
    }
    const mover = i % 2 === 0 ? 'white' : 'black';
    if (mover !== line.side) {
      board.setUser(null);
      timer = setTimeout(() => {
        const m = line.moves[i++];
        board.move(m[0]);
        note(m);
        advance();
      }, 650);
    } else {
      wrong = 0;
      board.setUser(line.side);
      say(coachEl, master ? L(`Giliranmu. Apa yang dimainkan ${hero} di sini?`, `Your turn. What did ${hero} play here?`) : L('Giliranmu. Langkah apa yang pas?', 'Your turn. What\'s the move?'), 'think');
    }
  }

  board.onMove = (mv) => {
    const m = line.moves[i];
    if (mv.san === m[0]) {
      i++;
      sfx('good');
      board.setLayer('hint', []);
      note(m);
      say(coachEl, `<b>${m[0]}</b> ${text(m)}`, 'happy');
      board.setUser(null);
      timer = setTimeout(advance, 500);
      return;
    }
    mistakes++; wrong++;
    sfx('bad');
    board.undo();
    const t = target();
    if (wrong >= 2) board.setLayer('hint', [{ orig: t.from, dest: t.to, brush: 'green' }]);
    say(coachEl, wrong >= 2 ? L('Ikuti panah hijau.', 'Follow the green arrow.') : L(`Bukan itu. Petunjuk: gerakkan <b>${pname(t.piece)}</b>.`, `Not that one. Hint: move a <b>${pname(t.piece)}</b>.`), 'worried');
  };

  function restart() {
    clearTimeout(timer);
    i = 0; mistakes = 0;
    board.layers = {};
    board.load(START);
    $('.notes').innerHTML = '';
    advance();
  }
  app.querySelector('.panel').onclick = (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'restart') restart();
    if (a === 'show' && i < line.moves.length && board.user) {
      const t = target();
      mistakes++;
      board.setLayer('hint', [{ orig: t.from, dest: t.to, brush: 'green' }]);
    }
  };
  restart();
  return () => { gone = true; clearTimeout(timer); board.destroy(); };
}

/** Find the plan move in a typical middlegame. Graded by Stockfish: the key move or anything close to best counts. */
function middleChallenge(app, m) {
  if (!m) { location.hash = '#/learn'; return null; }
  tab = 'middle';
  const start = new Chess();
  for (const s of m.setup.split(' ')) start.move(s);
  const side = start.turn() === 'w' ? 'white' : 'black';
  const next = MIDDLEGAMES[MIDDLEGAMES.indexOf(m) + 1];
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head">${back()}<h2>${L(m.title)}</h2></div>
      <p class="kicker">${L(m.theme)} · ${side === 'white' ? L('Putih jalan', 'White to move') : L('Hitam jalan', 'Black to move')}</p>
      <div class="coach"></div>
      <div class="tools">
        <button data-a="hint">${icon('bulb')}<span>${L('Petunjuk', 'Hint')}</span></button>
        <button data-a="show">${icon('eye')}<span>${L('Jawaban', 'Answer')}</span></button>
        <button data-a="restart">${icon('reset')}<span>${L('Ulang', 'Restart')}</span></button>
      </div>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'), { orientation: side });
  let gone = false, tries = 0;
  const best = analyse(start.fen(), { depth: 14, multipv: 1 });
  const keyMove = () => start.moves({ verbose: true }).find((x) => x.san === m.key[0]);
  const done = (ok) => {
    board.setUser(null);
    const k = keyMove();
    board.setLayer('hint', [{ orig: k.from, dest: k.to, brush: 'green' }]);
    if (ok) { store.middle ||= {}; store.middle[m.id] = true; bumpDaily('learn'); save(); stamp(board.wrap, L('RENCANA TEPAT!', 'GOOD PLAN!'), 'good'); }
    const pgn = (() => { const c = new Chess(); for (const s of m.setup.split(' ')) c.move(s); return c.pgn(); })();
    say(coachEl, `${L(m.explain)}
      <div class="row"><button class="btn" data-a="play">${icon('swords')} ${L('Mainkan posisi ini', 'Play it out')}</button>${next ? `<a class="btn primary" href="#/learn/middle/${next.id}">${L('Berikutnya', 'Next')} ${icon('right')}</a>` : ''}</div>`, ok ? 'wow' : 'think');
    coachEl.querySelector('[data-a=play]').onclick = () => {
      store.current = { bot: 'laras', color: side, assisted: true, pgn, started: true, startPly: m.setup.split(' ').length };
      save(); location.hash = '#/play/game';
    };
  };
  board.onMove = async (mv) => {
    board.setUser(null);
    if (m.key.includes(mv.san)) return done(true);
    say(coachEl, `<span class="dots">${L('Pino cek pakai engine', 'Pino is checking with the engine')}</span>`, 'think');
    const [b] = await best;
    const [after] = board.chess.isGameOver() ? [{ score: board.chess.isCheckmate() ? -100000 : 0 }] : await analyse(mv.after, { depth: 14, multipv: 1 });
    if (gone) return;
    if (winChance(b.score) - winChance(-after.score) < 0.07) {
      stamp(board.wrap, L('BAGUS!', 'GOOD!'), 'good');
      return done(true);
    }
    tries++;
    sfx('bad');
    board.undo();
    board.setUser(side);
    say(coachEl, tries >= 2 ? `${L('Belum. Baca lagi pertanyaannya, lalu coba petunjuk.', 'Not yet. Reread the question, then try the hint.')}` : L('Langkah itu bikin posisimu lebih jelek. Coba pikir rencananya dulu, bukan cuma satu langkah.', 'That one makes your position worse. Think about the plan first, not just one move.'), 'worried');
  };
  function restart() {
    tries = 0;
    board.layers = {};
    board.load(start.fen());
    board.setUser(side);
    say(coachEl, L(m.prompt), 'think');
  }
  app.querySelector('.panel').onclick = (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'restart') restart();
    if (a === 'hint' && board.user) board.setLayer('hint', [{ orig: keyMove().from, brush: 'yellow' }]);
    if (a === 'show' && board.user) done(false);
  };
  restart();
  return () => { gone = true; board.destroy(); };
}

/** Checkmate a lone king against Stockfish within a move limit. */
function mateDrill(app, d) {
  if (!d) { location.hash = '#/learn'; return null; }
  tab = 'mates';
  app.innerHTML = gameHtml({
    panel: `<div class="panel-head">${back()}<h2>${L(d.name)}</h2></div>
      <div class="stats"><span class="chip">${icon('target')} <b class="cnt">0</b> / ${d.limit}</span><span class="chip stars">${stars(store.mates[d.id] || 0)}</span></div>
      <div class="coach"></div>
      <div class="tools"><button data-a="restart">${icon('reset')}<span>${L('Ulang', 'Restart')}</span></button></div>`,
  });
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'));
  let moves = 0, gone = false;

  const end = (ok, msg) => {
    board.setUser(null);
    let html = msg;
    if (ok) {
      const s = d.par ? (moves <= d.par ? 3 : moves <= d.par + 1 ? 2 : 1) : moves <= d.limit * 0.6 ? 3 : moves <= d.limit * 0.8 ? 2 : 1;
      store.mates[d.id] = Math.max(store.mates[d.id] || 0, s); bumpDaily('learn'); save();
      $('.stars').textContent = stars(store.mates[d.id]);
      html = `<h3 class="stars">${stars(s)}</h3>${msg}`;
      setTimeout(() => { if (!gone) { stamp(board.wrap, L('SKAKMAT #', 'CHECKMATE #'), 'mate', { big: true, hold: 1400 }); confetti(); sfx('win'); } }, 450);
    } else { stamp(board.wrap, L('GAGAL', 'FAILED'), 'bad', { big: true }); sfx('lose'); }
    say(coachEl, `${html}<div class="row"><button class="btn primary" data-a="restart">${icon('reset')} ${L('Coba lagi', 'Try again')}</button></div>`, ok ? 'wow' : 'sad', ok ? 'win' : 'loss');
  };

  board.onMove = async () => {
    moves++;
    $('.cnt').textContent = moves;
    board.setUser(null);
    const c = board.chess;
    if (c.isCheckmate()) return end(true, L(`Skakmat dalam ${moves} langkah!`, `Checkmate in ${moves} moves!`));
    if (c.isStalemate()) return end(false, L('<b>Pat!</b> Raja lawan nggak bisa jalan tapi nggak lagi di-skak, jadinya remis. Selalu sisain satu petak buat raja lawan.', "<b>Stalemate!</b> Their king can't move but isn't in check, so it's a draw. Always leave their king one square."));
    if (c.isDraw()) return end(false, L('Remis: bidakmu dimakan, jadi nggak cukup buat mat.', 'Draw: your piece got taken, so there\'s nothing left to mate with.'));
    if (moves >= d.limit) return end(false, L(`Langkahnya habis (${d.limit}). Coba kurung rajanya lebih cepat.`, `Out of moves (${d.limit}). Box the king in faster.`));
    say(coachEl, `<span class="dots">${L('Raja lawan kabur', 'The king is running')}</span>`, 'think');
    const [l] = await analyse(c.fen(), { depth: 10 });
    if (gone) return;
    board.move(l.move);
    if (c.isCheckmate()) return end(false, L('Malah kamu yang kena mat. Cek dulu ancaman lawan sebelum jalan.', 'You got mated instead. Check their threats before you move.'));
    if (c.isDraw()) return end(false, L('Raja lawan makan bidakmu, jadinya remis. Jaga bidakmu pakai raja!', 'Their king took your piece. Draw. Guard your pieces with your king!'));
    say(coachEl, L(d.tip), 'happy');
    board.setUser('white');
  };

  function restart() {
    moves = 0;
    $('.cnt').textContent = 0;
    board.load(d.fen);
    board.setUser('white');
    const goal = d.par ? L(`Skakmat dalam <b>${d.par}</b> langkah (bintang 3). Maksimal ${d.limit}.`, `Mate in <b>${d.par}</b> for 3 stars. ${d.limit} max.`)
      : L(`Skakmat raja hitam dalam <b>${d.limit}</b> langkah.`, `Checkmate the black king within <b>${d.limit}</b> moves.`);
    say(coachEl, `${goal} ${L(d.tip)}`, 'happy');
  }
  app.querySelector('.panel').onclick = (e) => { if (e.target.closest('button')?.dataset.a === 'restart') restart(); };
  restart();
  return () => { gone = true; board.destroy(); };
}

/** Square-name drill: a square is called out, click it. 30 seconds, as many as you can. */
function coordsDrill(app) {
  const FILES = 'abcdefgh';
  let side = 'white', score = 0, target = '', end = 0, timer = 0;
  app.innerHTML = gameHtml({
    cls: 'coords',
    panel: `<div class="panel-head">${back()}<h2>${L('Latihan Petak', 'Square Drill')}</h2><span class="chip">${L('Rekor', 'Best')} <b class="coords-best">${store.coordsBest || 0}</b></span></div>
      <div class="text"><p>${L('Klik petak yang disebut secepat mungkin. Pemain kuat bisa baca notasi tanpa mikir karena nama petak udah hafal di luar kepala.', "Click the named square as fast as you can. Strong players read notation without thinking because they know every square by heart.")}</p></div>
      <div class="seg" data-k="side"><button data-v="white" class="on">${icon('king')}${L('Dari sisi putih', 'As White')}</button><button data-v="black">${icon('king', 'dark')}${L('Dari sisi hitam', 'As Black')}</button></div>
      <div class="coords-hud"><b class="coords-target">—</b><span class="coords-score"></span><span class="coords-time"></span></div>
      <button class="btn primary big" data-go>${icon('play')} ${L('Mulai', 'Start')}</button>`,
  });
  const $ = (s) => app.querySelector(s);
  const board = new Board($('.board'), { fen: START });
  board.setUser(null);
  const flash = (sq, brush) => { board.setLayer('flash', [{ orig: sq, brush }]); setTimeout(() => board.setLayer('flash', []), 250); };
  const pick = () => { let s; do s = FILES[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8)); while (s === target); target = s; $('.coords-target').textContent = s; };
  const hud = () => { $('.coords-score').textContent = `${score} ${L('benar', 'right')}`; $('.coords-time').textContent = end ? `${Math.max(0, Math.ceil((end - performance.now()) / 1000))}s` : ''; };
  const stop = () => {
    clearInterval(timer); end = 0; target = '';
    const best = score > (store.coordsBest || 0);
    if (best) { store.coordsBest = score; save(); confetti(); }
    $('.coords-target').textContent = best ? L('Rekor baru!', 'New best!') : L('Waktu habis', "Time's up");
    $('.coords-best').textContent = store.coordsBest || 0;
    $('[data-go]').disabled = false;
    app.querySelectorAll('[data-k=side] button').forEach((b) => (b.disabled = false));
    hud(); sfx(best ? 'win' : 'pop');
  };
  board.cg.set({ events: { select: (sq) => {
    if (!end) return;
    if (sq === target) { score++; flash(sq, 'green'); sfx('move'); pick(); } else { flash(sq, 'red'); sfx('bad'); }
    hud();
  } } });
  $('[data-go]').onclick = (e) => {
    score = 0; end = performance.now() + 30000;
    app.querySelector('.coords').classList.add('started');
    e.currentTarget.disabled = true;
    app.querySelectorAll('[data-k=side] button').forEach((b) => (b.disabled = true));
    pick(); hud();
    timer = setInterval(() => (performance.now() >= end ? stop() : hud()), 200);
  };
  $('[data-k=side]').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || end) return;
    side = b.dataset.v;
    app.querySelectorAll('[data-k=side] button').forEach((x) => x.classList.toggle('on', x === b));
    board.cg.set({ orientation: side });
  };
  hud();
  return () => { clearInterval(timer); board.destroy(); };
}
