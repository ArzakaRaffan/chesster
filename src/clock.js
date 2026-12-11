// Chess clock shared by bot games and online games. Times in ms, index 0 = white, 1 = black.
import { L } from './i18n.js';

export const TIME_CONTROLS = [
  { id: '1+0', base: 1, inc: 0, kind: 'Bullet' },
  { id: '2+1', base: 2, inc: 1, kind: 'Bullet' },
  { id: '3+2', base: 3, inc: 2, kind: 'Blitz' },
  { id: '5+0', base: 5, inc: 0, kind: 'Blitz' },
  { id: '10+0', base: 10, inc: 0, kind: 'Rapid' },
  { id: '15+10', base: 15, inc: 10, kind: 'Rapid' },
  { id: '', base: 0, inc: 0, kind: '∞' },
];
export const DEFAULT_TC = '10+0';
export const tcOf = (id) => TIME_CONTROLS.find((t) => t.id === id) || null;

/** Segmented picker markup; the active id gets .on. Untimed is labelled "Santai". */
export const tcPicker = (cur) => `<div class="seg tc" data-k="tc">${TIME_CONTROLS.map((t) => `<button data-v="${t.id}" class="${t.id === cur ? 'on' : ''}">
  <small>${t.id ? t.kind : L('Santai', 'Casual')}</small>${t.id || '∞'}</button>`).join('')}</div>`;

export const fmt = (ms) => {
  ms = Math.max(0, ms);
  if (ms < 10000) return `0:0${Math.floor(ms / 1000)}.${Math.floor((ms % 1000) / 100)}`;
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * els: [whiteEl, blackEl]. onFlag(sideIndex) fires once when a clock hits zero. saved: [white, black] ms left, or null.
 * press(side) after side moved: adds increment and starts the other clock.
 */
export function makeClock({ base, inc }, els, onFlag, saved = null) {
  // saved is null for a fresh game (a stored game resets its clock to null on "Play again")
  const times = saved ? [...saved] : [base * 60000, base * 60000];
  let running = null, since = 0, timer = 0;
  const now = () => performance.now();
  const left = (i) => times[i] - (running === i ? now() - since : 0);
  const draw = () => els.forEach((el, i) => {
    if (!el) return;
    const t = left(i);
    el.textContent = fmt(t);
    el.classList.toggle('on', running === i);
    el.classList.toggle('low', t < 20000);
  });
  const tick = () => {
    draw();
    if (running !== null && left(running) <= 0) { const i = running; stop(); onFlag(i); }
  };
  const stop = () => { if (running !== null) times[running] = left(running); running = null; clearInterval(timer); draw(); };
  const start = (i) => { stop(); running = i; since = now(); timer = setInterval(tick, 100); draw(); };
  draw();
  return {
    press(side) { const r = running; stop(); if (r === side || r === null) times[side] += inc * 1000; start(1 - side); },
    start, stop,
    get running() { return running; },
    /** Overwrite a side's time (used to sync with the opponent's own reading). */
    set(i, ms) { times[i] = ms; if (running === i) since = now(); draw(); },
    times: () => [left(0), left(1)],
  };
}

export const tcLabel = (tc) => (tc?.base ? `${tc.kind} ${tc.base}+${tc.inc}` : L('Tanpa waktu', 'Untimed'));
