// Lessons, opening/master-game trainer, checkmate drills.
import { Chessground } from '@lichess-org/chessground';
import { Board, gameHtml, boardSlot } from './board.js';
import { analyse } from './engine.js';
import { LESSONS, OPENINGS, MATE_DRILLS, MASTER_GAMES } from './data/content.js';
import { THEMES, bumpDaily } from './puzzles.js';
import { store, save } from './store.js';
import { say } from './mascot.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { pname } from './coach.js';
import { stamp, confetti, sfx } from './fx.js';

const LINES = [...OPENINGS, ...MASTER_GAMES];
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const back = (href = '#/learn') => `<a href="${href}" class="back">${icon('left')}</a>`;

let tab = 'lessons';
export function learnScreen(app, kind, id) {
  if (kind === 'lesson') return lessonPage(app, LESSONS.find((l) => l.id === id));
  if (kind === 'line') return lineTrainer(app, LINES.find((l) => l.id === id));
  if (kind === 'mate') return mateDrill(app, MATE_DRILLS.find((d) => d.id === id));

  const TABS = [['lessons', 'book', L('Pelajaran', 'Lessons')], ['openings', 'knight', 'Opening'], ['mates', 'king', L('Latihan Mat', 'Mate Drills')], ['masters', 'crown', L('Kelas Master', 'Master Class')]];
  app.innerHTML = `<section class="page">
    <div class="page-head"><h1 class="grow">${L('Belajar', 'Learn')}</h1>
      <div class="tabs">${TABS.map(([k, ic, label]) => `<button data-t="${k}">${icon(ic)}${label}</button>`).join('')}</div></div>
    <div class="grid fill scroll stagger"></div></section>`;
  const grid = app.querySelector('.grid');
  const tile = (i, href, head, title, sub, foot = '', c = 'var(--green)') => `<a class="tile" href="${href}" style="--i:${i};--c:${c}">${head}
    <div class="txt"><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}${foot ? `<small>${foot}</small>` : ''}</div></a>`;
  const ic = (name, cls = '') => `<span class="tile-ic">${icon(name, cls)}</span>`;
  const draw = () => {
    app.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const done = store.lessons;
    grid.innerHTML = {
      lessons: () => LESSONS.map((l, i) => tile(i, `#/learn/lesson/${l.id}`, `<span class="num ${done[l.id] ? 'done' : ''}">${done[l.id] ? icon('check') : i + 1}</span>`, L(l.title), '', L(l.tag))).join(''),
      openings: () => OPENINGS.map((o, i) => tile(i, `#/learn/line/${o.id}`, ic('pawn', o.side === 'black' ? 'dark' : ''), `${L(o.name)} ${store.openings[o.id] ? icon('check', 'ok') : ''}`, L(o.desc),
        o.side === 'white' ? L('Kamu main putih', 'You play White') : L('Kamu main hitam', 'You play Black'), o.side === 'white' ? '#f1ead8' : '#8a7fa8')).join(''),
      mates: () => MATE_DRILLS.map((d, i) => tile(i, `#/learn/mate/${d.id}`, ic('king'), L(d.name), `<span class="stars">${stars(store.mates[d.id] || 0)}</span>`,
        L(`Maksimal ${d.limit} langkah`, `${d.limit} moves max`), 'var(--purple)')).join(''),
      masters: () => MASTER_GAMES.map((g, i) => tile(i, `#/learn/line/${g.id}`, ic('crown'), `${L(g.name)} ${store.openings[g.id] ? icon('check', 'ok') : ''}`, L(g.desc),
        `${g.players} · ${L(g.event)}`, 'var(--yellow)')).join(''),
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
      : pr.mates ? { href: `#/learn/mate/${MATE_DRILLS[0].id}`, label: L('Latihan skakmat', 'Practice mates') }
        : { href: '#/play', label: L('Latihan lawan bot', 'Practice vs a bot') };
  const nextL = LESSONS[LESSONS.indexOf(l) + 1];
  const diags = [l.diagram, l.diagram2].filter(Boolean);
  if (!diags.length) diags.push({ fen: l.id === 'basicmate' ? MATE_DRILLS[0].fen : START, shapes: [] });
  app.innerHTML = `<section class="lesson">
    <div class="stage">${boardSlot()}
      ${diags.length > 1 ? `<div class="seg">${diags.map((_, i) => `<button data-d="${i}" class="${i ? '' : 'on'}">${L('Diagram', 'Diagram')} ${i + 1}</button>`).join('')}</div>` : ''}</div>
    <aside class="panel">
      <div class="panel-head">${back()}<span class="tag">${L(l.tag)}</span></div>
      <h1>${L(l.title)}</h1>
      <div class="text">${L(l.body)}</div>
      <div class="row">
        <a class="btn primary" href="${practice.href}">${icon('target')} ${practice.label}</a>
        ${nextL ? `<a class="btn" href="#/learn/lesson/${nextL.id}">${L('Berikutnya', 'Next')} ${icon('right')}</a>` : ''}
      </div>
    </aside></section>`;
  const cg = Chessground(app.querySelector('.board'), { fen: diags[0].fen, viewOnly: true, coordinates: true, drawable: { autoShapes: diags[0].shapes } });
  app.querySelector('.seg')?.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    app.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === b));
    const d = diags[+b.dataset.d];
    cg.set({ fen: d.fen, drawable: { autoShapes: d.shapes } });
    sfx('move');
  });
  if (!store.lessons[l.id]) { store.lessons[l.id] = true; bumpDaily('learn'); save(); }
  return () => cg.destroy();
}

/** Play through an opening or a master game; the player guesses `side`'s moves. */
function lineTrainer(app, line) {
  if (!line) { location.hash = '#/learn'; return null; }
  const master = MASTER_GAMES.includes(line);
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
  const text = (m) => L(m[1], m[2]);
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
      store.openings[line.id] = true; bumpDaily('learn'); save();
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
      say(coachEl, master ? L(`Giliranmu. Apa yang dimainkan ${line.players.split(' vs ')[0]} di sini?`, `Your turn. What did ${line.players.split(' vs ')[0]} play here?`) : L('Giliranmu. Langkah apa yang pas?', 'Your turn. What\'s the move?'), 'think');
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
      const s = moves <= d.limit * 0.6 ? 3 : moves <= d.limit * 0.8 ? 2 : 1;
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
    if (c.isDraw()) return end(false, L('Raja lawan makan bidakmu, jadinya remis. Jaga bidakmu pakai raja!', 'Their king took your piece. Draw. Guard your pieces with your king!'));
    say(coachEl, L(d.tip), 'happy');
    board.setUser('white');
  };

  function restart() {
    moves = 0;
    $('.cnt').textContent = 0;
    board.load(d.fen);
    board.setUser('white');
    say(coachEl, `${L(`Skakmat raja hitam dalam <b>${d.limit}</b> langkah.`, `Checkmate the black king within <b>${d.limit}</b> moves.`)} ${L(d.tip)}`, 'happy');
  }
  app.querySelector('.panel').onclick = (e) => { if (e.target.closest('button')?.dataset.a === 'restart') restart(); };
  restart();
  return () => { gone = true; board.destroy(); };
}
