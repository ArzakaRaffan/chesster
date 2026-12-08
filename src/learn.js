// Lessons, opening/master-game trainer, checkmate drills.
import { Chessground } from '@lichess-org/chessground';
import { Board } from './board.js';
import { analyse } from './engine.js';
import { LESSONS, OPENINGS, MATE_DRILLS, MASTER_GAMES } from './data/content.js';
import { THEMES, bumpDaily } from './puzzles.js';
import { store, save } from './store.js';
import { say } from './mascot.js';

const LINES = [...OPENINGS, ...MASTER_GAMES];
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

export function learnScreen(app, kind, id) {
  if (kind === 'lesson') return lessonPage(app, LESSONS.find((l) => l.id === id));
  if (kind === 'line') return lineTrainer(app, LINES.find((l) => l.id === id));
  if (kind === 'mate') return mateDrill(app, MATE_DRILLS.find((d) => d.id === id));

  const done = store.lessons || {};
  app.innerHTML = `<section class="page">
    <h1>Belajar</h1>
    <h2>📚 Pelajaran <small class="muted">urut dari yang paling penting</small></h2>
    <div class="list">${LESSONS.map((l, i) => `<a class="row-card" href="#/learn/lesson/${l.id}"><span class="num ${done[l.id] ? 'done' : ''}">${done[l.id] ? '✓' : i + 1}</span><span><b>${l.title}</b><br><small class="muted">${l.tag}</small></span></a>`).join('')}</div>
    <h2>📖 Opening</h2>
    <div class="grid">${OPENINGS.map((o) => `<a class="card" href="#/learn/line/${o.id}"><div class="icon">${o.side === 'white' ? '♔' : '♚'}</div><h3>${o.name} ${store.openings[o.id] ? '✓' : ''}</h3><p>${o.desc}</p><small class="muted">Kamu main ${o.side === 'white' ? 'putih' : 'hitam'}</small></a>`).join('')}</div>
    <h2>♛ Latihan Skakmat</h2>
    <div class="grid">${MATE_DRILLS.map((d) => `<a class="card" href="#/learn/mate/${d.id}"><div class="icon">♕</div><h3>${d.name}</h3><p class="stars">${stars(store.mates[d.id] || 0)}</p><small class="muted">Maksimal ${d.limit} langkah</small></a>`).join('')}</div>
    <h2>🏛 Kelas Master <small class="muted">game asli pemain legendaris</small></h2>
    <div class="grid">${MASTER_GAMES.map((g) => `<a class="card" href="#/learn/line/${g.id}"><div class="icon">🎩</div><h3>${g.name} ${store.openings[g.id] ? '✓' : ''}</h3><p>${g.desc}</p><small class="muted">${g.players} · ${g.event}</small></a>`).join('')}</div>
  </section>`;
  return null;
}

function lessonPage(app, l) {
  if (!l) { location.hash = '#/learn'; return null; }
  const pr = l.practice;
  const practice = pr.theme ? { href: `#/puzzles/${pr.theme}`, label: `Latihan: puzzle ${THEMES[pr.theme].name}` }
    : pr.openings ? { href: `#/learn/line/${OPENINGS[0].id}`, label: 'Latihan: opening trainer' }
      : pr.mates ? { href: `#/learn/mate/${MATE_DRILLS[0].id}`, label: 'Latihan: skakmat dasar' }
        : { href: '#/play', label: 'Latihan: main lawan bot' };
  const idx = LESSONS.indexOf(l);
  const nextL = LESSONS[idx + 1];
  app.innerHTML = `<article class="page lesson">
    <a href="#/learn" class="back">← Belajar</a>
    <span class="tag">${l.tag}</span>
    <h1>${l.title}</h1>
    <div class="lesson-body">
      <div class="text">${l.body}</div>
      <div class="diagrams">${[l.diagram, l.diagram2].filter(Boolean).map(() => '<div class="mini board"></div>').join('')}</div>
    </div>
    <div class="row">
      <a class="btn primary" href="${practice.href}">${practice.label} →</a>
      ${nextL ? `<a class="btn" href="#/learn/lesson/${nextL.id}">Pelajaran berikutnya: ${nextL.title}</a>` : ''}
    </div>
  </article>`;
  const cgs = [l.diagram, l.diagram2].filter(Boolean).map((d, i) =>
    Chessground(app.querySelectorAll('.mini')[i], { fen: d.fen, viewOnly: true, coordinates: true, drawable: { autoShapes: d.shapes } }));
  if (!store.lessons) store.lessons = {};
  if (!store.lessons[l.id]) { store.lessons[l.id] = true; bumpDaily('learn'); save(); }
  return () => cgs.forEach((c) => c.destroy());
}

/** Play through an opening or a master game; the player guesses `side`'s moves. */
function lineTrainer(app, line) {
  if (!line) { location.hash = '#/learn'; return null; }
  const master = MASTER_GAMES.includes(line);
  app.innerHTML = `
  <div class="game">
    <div class="board-col"><div class="board-row"><div class="board"></div></div></div>
    <aside class="panel">
      <div class="panel-head"><a href="#/learn" class="back">←</a><h2>${line.name}</h2></div>
      ${master ? `<p class="muted small">${line.players} · ${line.event}<br>${line.bio}</p>` : `<p class="muted small">${line.desc}</p>`}
      <div class="coach"></div>
      <div class="tools">
        <button data-a="show">💡 Tunjukkan</button>
        <button data-a="restart">↺ Ulang</button>
      </div>
      <ol class="notes"></ol>
    </aside>
  </div>`;
  const $ = (s) => app.querySelector(s);
  const coachEl = $('.coach');
  const board = new Board($('.board'), { orientation: line.side });
  let i = 0, wrong = 0, mistakes = 0, timer = 0, gone = false;
  const target = () => board.chess.moves({ verbose: true }).find((m) => m.san === line.moves[i][0]);
  const note = (san, text) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>${san}</b> ${text}`;
    $('.notes').append(li);
    li.scrollIntoView({ block: 'nearest' });
  };

  function advance() {
    if (gone) return;
    if (i >= line.moves.length) {
      board.setUser(null);
      const perfect = mistakes === 0;
      store.openings[line.id] = true; bumpDaily('learn'); save();
      say(coachEl, `<h3>${perfect ? '🎉 Sempurna!' : '✅ Selesai!'}</h3><p>${perfect ? 'Tanpa salah sekali pun.' : `${mistakes} kali salah tebak. Ulangi sampai sempurna!`}</p>
        <div class="row"><button class="btn primary" data-a="restart">↺ Ulangi</button><a class="btn" href="#/play">Pakai di game →</a></div>`, perfect ? 'wow' : 'happy');
      return;
    }
    const mover = i % 2 === 0 ? 'white' : 'black';
    if (mover !== line.side) {
      board.setUser(null);
      timer = setTimeout(() => {
        const [san, text] = line.moves[i++];
        board.move(san);
        note(san, text);
        advance();
      }, 650);
    } else {
      wrong = 0;
      board.setUser(line.side);
      say(coachEl, master ? `Giliranmu. Apa yang dimainkan ${line.players.split(' vs ')[0]} di sini?` : 'Giliranmu. Langkah apa yang tepat?', 'think');
    }
  }

  board.onMove = (mv) => {
    const [san, text] = line.moves[i];
    if (mv.san === san) {
      i++;
      board.setLayer('hint', []);
      note(san, text);
      say(coachEl, `✅ <b>${san}</b> ${text}`, 'happy');
      board.setUser(null);
      timer = setTimeout(advance, 500);
      return;
    }
    mistakes++; wrong++;
    board.undo();
    const t = target();
    if (wrong >= 2) board.setLayer('hint', [{ orig: t.from, dest: t.to, brush: 'green' }]);
    say(coachEl, wrong >= 2 ? 'Ikuti panah hijau.' : `Bukan itu. Petunjuk: gerakkan <b>${{ p: 'pion', n: 'kuda', b: 'gajah', r: 'benteng', q: 'ratu', k: 'raja' }[t.piece]}</b>.`, 'worried');
  };

  function restart() {
    clearTimeout(timer);
    i = 0; mistakes = 0;
    board.layers = {};
    board.load('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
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
  app.innerHTML = `
  <div class="game">
    <div class="board-col"><div class="board-row"><div class="board"></div></div></div>
    <aside class="panel">
      <div class="panel-head"><a href="#/learn" class="back">←</a><h2>${d.name}</h2></div>
      <div class="stats"><span>Langkah: <b class="cnt">0</b> / ${d.limit}</span><span class="stars">${stars(store.mates[d.id] || 0)}</span></div>
      <div class="coach"></div>
      <div class="tools"><button data-a="restart">↺ Ulang</button></div>
    </aside>
  </div>`;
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
      html = `<h3>${stars(s)}</h3>${msg}`;
    }
    say(coachEl, `${html}<div class="row"><button class="btn primary" data-a="restart">↺ Coba lagi</button></div>`, ok ? 'wow' : 'sad');
  };

  board.onMove = async () => {
    moves++;
    $('.cnt').textContent = moves;
    board.setUser(null);
    const c = board.chess;
    if (c.isCheckmate()) return end(true, `Skakmat dalam ${moves} langkah!`);
    if (c.isStalemate()) return end(false, '<b>Stalemate!</b> Raja lawan tidak bisa jalan tapi tidak sedang skak = remis. Selalu sisakan satu petak untuk raja lawan.');
    if (c.isDraw()) return end(false, 'Remis: bidakmu dimakan atau tidak cukup untuk mate.');
    if (moves >= d.limit) return end(false, `Langkah habis (${d.limit}). Coba kurung raja lebih cepat.`);
    say(coachEl, `<span class="dots">Raja lawan kabur</span>`, 'think');
    const [l] = await analyse(c.fen(), { depth: 10 });
    if (gone) return;
    board.move(l.move);
    if (c.isDraw()) return end(false, 'Raja lawan memakan bidakmu. Hasilnya remis. Jaga bidakmu dengan raja!');
    say(coachEl, d.tip, 'happy');
    board.setUser('white');
  };

  function restart() {
    moves = 0;
    $('.cnt').textContent = 0;
    board.load(d.fen);
    board.setUser('white');
    say(coachEl, `Skakmat raja hitam dalam <b>${d.limit}</b> langkah. ${d.tip}`, 'happy');
  }
  app.querySelector('.panel').onclick = (e) => { if (e.target.closest('button')?.dataset.a === 'restart') restart(); };
  restart();
  return () => { gone = true; board.destroy(); };
}
