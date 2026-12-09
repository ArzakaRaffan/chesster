// First visit: Pino says hi, asks how far along you are, then drops you on the right first step.
import { store, save } from './store.js';
import { L } from './i18n.js';
import { icon } from './icons.js';
import { mascot } from './mascot.js';
import { sfx } from './fx.js';
import { LESSONS } from './data/content.js';

const LEVELS = [
  { rating: 400, href: () => `#/learn/lesson/${LESSONS[0].id}`, ic: 'pawn', t: { id: 'Baru banget', en: 'Brand new' }, d: { id: 'Belum hafal cara jalan semua bidak.', en: "I don't know all the moves yet." },
    go: { id: 'Mulai dari pelajaran pertama: cara bidak jalan. Santai, satu per satu.', en: 'Start with lesson one: how the pieces move. One at a time.' } },
  { rating: 500, href: () => '#/path', ic: 'knight', t: { id: 'Tahu cara jalan', en: 'I know the moves' }, d: { id: 'Bisa main, tapi sering kehilangan bidak.', en: 'I can play, but I lose pieces a lot.' },
    go: { id: 'Mulai dari Jalur Belajar unit 1: berhenti ngasih bidak gratis.', en: 'Start the Learning Path at unit 1: stop giving pieces away.' } },
  { rating: 700, href: () => '#/puzzles', ic: 'bishop', t: { id: 'Udah sering main', en: 'I play a lot' }, d: { id: 'Rating sekitar 600–800.', en: 'Rated around 600–800.' },
    go: { id: 'Pemanasan pakai puzzle dulu, biar rating puzzle-mu nyesuaiin.', en: 'Warm up with puzzles so your puzzle rating settles in.' } },
  { rating: 900, href: () => '#/climb', ic: 'rook', t: { id: 'Udah lumayan jago', en: "I'm pretty good" }, d: { id: 'Rating 900 ke atas.', en: 'Rated 900 or more.' },
    go: { id: 'Langsung coba Climb: puzzle, duel bot, sampai promosi jadi ratu.', en: 'Jump into Climb: puzzles, bot duels, all the way to promotion.' } },
];

const fresh = () => !store.games && !Object.keys(store.solved).length && !Object.keys(store.lessons).length;

/** Show the tour once, only to people with no progress yet. */
export function maybeTour() {
  if (store.onboarded || document.querySelector('.tour')) return;
  if (!fresh()) { store.onboarded = true; save(); return; }
  setTimeout(tour, 450);
}

function tour() {
  const el = document.createElement('div');
  el.className = 'dialog tour';
  let pick = null;
  const close = () => { store.onboarded = true; save(); document.removeEventListener('keydown', onKey, true); el.classList.add('out'); setTimeout(() => el.remove(), 180); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const dots = (n) => `<ol class="tour-dots">${[0, 1, 2].map((i) => `<li class="${i === n ? 'on' : ''}"></li>`).join('')}</ol>`;
  const steps = [
    () => `<div class="dialog-art">${mascot('happy')}</div>
      <p class="kicker">${L('Selamat datang', 'Welcome')}</p><h2 id="tour-t">${L('Halo, aku Pino!', "Hi, I'm Pino!")}</h2>
      <p>${L('Aku bantu kamu naik dari <b>400</b> ke <b>1000</b>. Cukup ±20 menit sehari.', "I'll help you climb from <b>400</b> to <b>1000</b>. About 20 minutes a day.")}</p>
      <ul class="tour-list">
        <li>${icon('path')}<span><b>${L('Jalur Belajar', 'Learning Path')}</b>${L('Belajar, latihan, tes. Satu pola per unit.', 'Learn, practise, test. One pattern per unit.')}</span></li>
        <li>${icon('puzzle')}<span><b>Puzzle</b>${L('3.000 soal dari game asli, pas sama levelmu.', '3,000 positions from real games, at your level.')}</span></li>
        <li>${icon('paper')}<span><b>${L('Bot yang ingat kamu', 'Bots that remember you')}</b>${L('Tiap game dapat halaman koran sendiri.', 'Every game gets its own front page.')}</span></li>
      </ul>
      ${dots(0)}<div class="dialog-btns"><button class="btn big" data-skip>${L('Lewati', 'Skip')}</button><button class="btn big primary" data-next>${L('Lanjut', 'Next')} ${icon('right')}</button></div>`,
    () => `<div class="dialog-art">${mascot('think')}</div>
      <p class="kicker">${L('Satu pertanyaan', 'One question')}</p><h2 id="tour-t">${L('Kamu udah sejauh apa?', 'How far along are you?')}</h2>
      <div class="tour-levels">${LEVELS.map((v, i) => `<button data-lv="${i}">${icon(v.ic)}<span><b>${L(v.t)}</b><small>${L(v.d)}</small></span></button>`).join('')}</div>
      ${dots(1)}`,
    () => `<div class="dialog-art">${mascot('wow')}</div>
      <p class="kicker">${L('Siap!', 'All set!')}</p><h2 id="tour-t">${L('Ini langkah pertamamu', 'Here is your first step')}</h2>
      <p>${L(pick.go)}</p>
      ${dots(2)}<div class="dialog-btns one"><button class="btn big primary" data-go>${icon('play')} ${L('Gas!', "Let's go!")}</button></div>`,
  ];
  let n = 0;
  const draw = () => { el.innerHTML = `<div class="dialog-card tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-t">${steps[n]()}</div>`; el.scrollTop = 0; el.querySelector('button')?.focus({ preventScroll: true }); };
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sfx('pop');
    if (b.hasAttribute('data-skip')) return close();
    if (b.hasAttribute('data-next')) { n = 1; return draw(); }
    if (b.dataset.lv) {
      pick = LEVELS[+b.dataset.lv];
      if (fresh()) store.puzzleRating = pick.rating;
      n = 2; return draw();
    }
    if (b.hasAttribute('data-go')) { close(); location.hash = pick.href(); }
  };
  document.addEventListener('keydown', onKey, true);
  document.body.append(el);
  draw();
}
