// Juice: synthesized sounds (WebAudio, no files), real spring motion, stamps, particles, confetti, king topple, VS intro.
import { store, save } from './store.js';
import { L } from './i18n.js';

// ---------- spring physics -> CSS linear() easing ----------
function spring(stiffness, damping) {
  const w0 = Math.sqrt(stiffness), z = damping / (2 * w0), wd = w0 * Math.sqrt(1 - z * z);
  const x = (t) => 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
  const dur = Math.log(100) / (z * w0); // until the wobble is under 1%
  const pts = [];
  for (let i = 0; i <= 40; i++) pts.push(+x((i / 40) * dur).toFixed(3));
  pts[40] = 1;
  return { easing: `linear(${pts.join(',')})`, ms: Math.round(dur * 1000) };
}
const canLinear = typeof CSS !== 'undefined' && CSS.supports('transition-timing-function', 'linear(0, 1)');
export const BOUNCY = canLinear ? spring(300, 30) : { easing: 'cubic-bezier(.2,1.6,.4,1)', ms: 560 };
export const SOFT = canLinear ? spring(220, 26) : { easing: 'cubic-bezier(.2,1.15,.4,1)', ms: 480 };
/** Push the spring curves into CSS so stylesheet animations use them too. */
export function initMotion() {
  const s = document.documentElement.style;
  s.setProperty('--spring', BOUNCY.easing); s.setProperty('--spring-t', `${BOUNCY.ms}ms`);
  s.setProperty('--spring-soft', SOFT.easing); s.setProperty('--spring-soft-t', `${SOFT.ms}ms`);
}

// ---------- sound ----------
let ac = null, noiseBuf = null, bus = null;
function audio() {
  if (store.muted) return null;
  if (!ac) {
    try { ac = new AudioContext(); } catch { return null; }
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // master: gentle compressor + a small wooden room, so nothing pokes out harshly
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.12;
    comp.connect(ac.destination);
    const room = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 0.35, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
    room.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = 0.14;
    bus = ac.createGain();
    bus.connect(comp); bus.connect(room); room.connect(wet).connect(comp);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
const jit = (x, p = 0.06) => x * (1 + (Math.random() * 2 - 1) * p); // tiny variation so repeats don't sound robotic
function tone(a, { f = 440, f2 = f, type = 'sine', t = 0, dur = 0.15, vol = 0.2, attack = 0.006 }) {
  const o = a.createOscillator(), g = a.createGain(), at = a.currentTime + t;
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  o.frequency.exponentialRampToValueAtTime(f2, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(bus);
  o.start(at); o.stop(at + dur + 0.02);
}
function noise(a, { t = 0, dur = 0.06, vol = 0.3, freq = 1800, q = 1.2, sweep = 0, type = 'bandpass' }) {
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), at = a.currentTime + t;
  s.buffer = noiseBuf;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, at);
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, at + dur);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f).connect(g).connect(bus);
  s.start(at, Math.random() * Math.max(0, 0.45 - dur)); s.stop(at + dur + 0.02);
}
/** Wooden piece on a wooden board: a click ringing through a few resonant modes, plus the board's low body. */
function wood(a, { t = 0, vol = 1, pitch = 1, body = 1 } = {}) {
  const p = jit(pitch, 0.05);
  [[700, 0.09, 0.9], [1250, 0.05, 0.5], [2300, 0.03, 0.3]].forEach(([fr, d, v]) => noise(a, { t, dur: d, vol: v * vol, freq: fr * p, q: 14 }));
  noise(a, { t, dur: 0.012, vol: 0.25 * vol, freq: 4000 * p, q: 0.7 });
  tone(a, { t, f: 150 * p, f2: 80 * p, dur: 0.09, vol: 0.22 * vol * body, attack: 0.002 });
}
/** Marimba-ish note: fundamental + a quiet, quicker overtone near 4x. */
function mallet(a, f, { t = 0, dur = 0.5, vol = 0.14 } = {}) {
  tone(a, { f, t, dur, vol, attack: 0.003 });
  tone(a, { f: f * 3.93, t, dur: dur * 0.3, vol: vol * 0.25, attack: 0.002 });
}
const SOUNDS = {
  move: (a) => wood(a),
  capture: (a) => { wood(a, { vol: 1.15, pitch: 0.92, body: 1.4 }); wood(a, { t: 0.045, vol: 0.55, pitch: 1.15, body: 0.3 }); },
  check: (a) => { wood(a, { vol: 1.1, pitch: 1.1 }); mallet(a, 1568, { t: 0.03, dur: 0.35, vol: 0.06 }); },
  castle: (a) => { wood(a, { vol: 0.9 }); wood(a, { t: 0.11, vol: 0.85, pitch: 1.06 }); },
  promote: (a) => { wood(a); [784, 988, 1175, 1568].forEach((f, i) => mallet(a, f, { t: 0.06 + i * 0.07, dur: 0.45, vol: 0.09 })); },
  good: (a) => { mallet(a, 1047, { dur: 0.5, vol: 0.12 }); mallet(a, 1568, { t: 0.09, dur: 0.7, vol: 0.11 }); },
  bad: (a) => { mallet(a, 330, { dur: 0.35, vol: 0.16 }); mallet(a, 277, { t: 0.13, dur: 0.5, vol: 0.14 }); },
  stamp: (a) => { tone(a, { f: 95, f2: 45, dur: 0.22, vol: 0.45, attack: 0.002 }); noise(a, { dur: 0.05, vol: 0.35, freq: 900, q: 0.8 }); noise(a, { t: 0.03, dur: 0.16, vol: 0.12, freq: 3500, type: 'highpass', q: 0.5 }); },
  whoosh: (a) => noise(a, { dur: 0.35, vol: 0.22, freq: 400, sweep: 3200, q: 0.9 }),
  win: (a) => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => mallet(a, f, { t: i * 0.11, dur: i === 5 ? 0.9 : 0.35, vol: 0.12 })),
  lose: (a) => [392, 330, 262].forEach((f, i) => mallet(a, f, { t: i * 0.3, dur: i === 2 ? 0.9 : 0.45, vol: 0.13 })),
  pop: (a) => { tone(a, { f: 700, f2: 1300, dur: 0.07, vol: 0.09, attack: 0.002 }); },
};
export function sfx(name) {
  const a = audio();
  if (a && SOUNDS[name]) try { SOUNDS[name](a); } catch { /* audio glitches must never break the game */ }
}
export function toggleMute() { store.muted = !store.muted; save(); return store.muted; }

/** Sound for a chess.js move. */
export function moveSound(mv, chess) {
  if (chess.isCheckmate()) return;
  sfx(chess.inCheck() ? 'check' : mv.promotion ? 'promote' : /O-O/.test(mv.san) ? 'castle' : mv.captured ? 'capture' : 'move');
}

// ---------- visual ----------
const reduce = () => document.documentElement.dataset.motion === 'calm' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);

export function shake(el, power = 8, ms = 380) {
  if (!el || reduce()) return;
  const k = [];
  for (let i = 0; i <= 8; i++) {
    const p = power * (1 - i / 8);
    k.push({ translate: `${rnd(-p, p)}px ${rnd(-p, p)}px`, rotate: `${rnd(-p, p) * 0.15}deg` });
  }
  k.push({ translate: '0 0', rotate: '0deg' });
  el.animate(k, { duration: ms, easing: 'ease-out' });
}


/** Rubber stamp: the plate presses down once (quick, no bounce), sits, then fades like drying ink. */
export function stamp(host, text, kind = 'good', { big = false, hold = 800 } = {}) {
  if (!host) return;
  host.querySelectorAll('.stamp').forEach((e) => e.remove());
  const el = document.createElement('div');
  el.className = `stamp ${kind} ${big ? 'big' : ''}`;
  el.style.translate = '-50% -50%';
  el.textContent = text;
  host.append(el);
  if (reduce()) { setTimeout(() => el.remove(), hold + 300); return; }
  const r = rnd(-9, -3);
  el.animate([{ transform: `scale(1.35) rotate(${r}deg)`, opacity: 0 }, { transform: `scale(.97) rotate(${r}deg)`, opacity: 1, offset: 0.7 }, { transform: `scale(1) rotate(${r}deg)`, opacity: 1 }],
    { duration: 170, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
  sfx('stamp');
  setTimeout(() => shake(host, big ? 5 : 3, 160), 120);
  setTimeout(() => {
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove();
  }, hold + 400);
}

// a delayed effect is dropped when its layer was cleared meanwhile (a new position), so it never lands on the wrong board
export const later = (layer, ms, fn) => { const gen = layer.gen; setTimeout(() => { if (layer.gen === gen) fn(); }, ms); };
export const clearLayer = (layer) => { layer.gen = (layer.gen || 0) + 1; layer.replaceChildren(); };

/** Pixel center of a square within a board element. */
function squareXY(boardEl, sq, orientation) {
  const w = boardEl.clientWidth / 8;
  let f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
  if (orientation === 'black') f = 7 - f; else r = 7 - r;
  return { x: (f + 0.5) * w, y: (r + 0.5) * w, w };
}

function ringAt(layer, x, y, w, { color = '#fff', from = 0.3, to = 1.8, ms = 420, width = 4 } = {}) {
  const ring = document.createElement('i');
  ring.className = 'fx-ring';
  ring.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${w}px;border-color:${color};border-width:${width}px`;
  layer.append(ring);
  ring.animate([{ transform: `translate(-50%,-50%) scale(${from})`, opacity: 1 }, { transform: `translate(-50%,-50%) scale(${to})`, opacity: 0 }], { duration: ms, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => ring.remove();
}

/** Soft landing ripple for a quiet move. */
export function land(layer, boardEl, sq, orientation) {
  if (!layer || reduce()) return;
  const { x, y, w } = squareXY(boardEl, sq, orientation);
  later(layer, 170, () => ringAt(layer, x, y, w * 0.9, { color: 'rgba(255,255,255,.7)', from: 0.6, to: 1.25, ms: 360, width: 3 }));
}

/** Debris + shockwave on a capture square. */
export function burst(layer, boardEl, sq, orientation, colors = ['#ffd24d', '#ff6b6b', '#fff', '#8be36b']) {
  if (!layer || reduce()) return;
  const { x, y, w } = squareXY(boardEl, sq, orientation);
  later(layer, 150, () => {
    ringAt(layer, x, y, w, { from: 0.3, to: 1.9 });
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('i');
      p.className = 'fx-bit';
      const s = rnd(3, 9);
      p.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${colors[i % colors.length]};border-radius:${i % 3 ? '2px' : '50%'};box-shadow:0 0 0 1.5px #0d0b13`;
      layer.append(p);
      const ang = rnd(0, Math.PI * 2), dist = w * rnd(0.5, 1.4);
      const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
      p.animate([
        { transform: 'translate(-50%,-50%) rotate(0deg) scale(1.3)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7 - w * 0.35}px)) rotate(${rnd(90, 300)}deg) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + w * 0.5}px)) rotate(${rnd(300, 700)}deg) scale(.6)`, opacity: 0 },
      ], { duration: rnd(520, 820), easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => p.remove();
    }
  });
}

/** Move-quality badge pinned to a square's corner, like a game-review icon. */
export function badge(layer, boardEl, sq, orientation, cls, symbol) {
  if (!layer) return;
  layer.querySelectorAll('.fx-badge').forEach((b) => b.remove());
  if (!sq || !symbol) return;
  const { x, y, w } = squareXY(boardEl, sq, orientation);
  const b = document.createElement('i');
  b.className = `fx-badge ${cls}`;
  if (symbol.startsWith('<')) b.innerHTML = symbol; else b.textContent = symbol;
  b.style.cssText = `left:${x + w * 0.36}px;top:${y - w * 0.36}px;--s:${Math.max(16, w * 0.42)}px`;
  layer.append(b);
  b.animate([{ transform: 'translate(-50%,-50%) scale(0) rotate(-90deg)' }, { transform: 'translate(-50%,-50%) scale(1) rotate(0deg)' }], { duration: BOUNCY.ms, easing: BOUNCY.easing });
  sfx('pop');
}

/** Mated king: spotlight, wobble, tip over. */
export function topple(layer, boardEl, sq, orientation, color) {
  if (!layer || !sq) return;
  const real = [...boardEl.querySelectorAll('piece')].find((p) => p.cgKey === sq);
  const { x, y, w } = squareXY(boardEl, sq, orientation);
  const dim = document.createElement('i');
  dim.className = 'dim';
  dim.style.cssText = `--x:${x}px;--y:${y}px`;
  layer.append(dim);
  dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 200, fill: 'forwards' });
  const k = document.createElement('piece');
  k.className = `king ${color} fx-king`;
  const tx = x - w / 2, ty = y - w / 2;
  k.style.cssText = `width:${w}px;height:${w}px;translate:${tx}px ${ty}px`;
  layer.append(k);
  if (real) real.style.visibility = 'hidden';
  if (reduce()) { k.style.rotate = '90deg'; return; }
  // it falls over inside its own square (a square turned 90 degrees still fits), so it never lies on a neighbour
  k.animate([
    { rotate: '0deg', translate: `${tx}px ${ty}px` },
    { rotate: '-9deg', translate: `${tx}px ${ty - 3}px`, offset: 0.15 },
    { rotate: '7deg', translate: `${tx}px ${ty}px`, offset: 0.3 },
    { rotate: '-14deg', translate: `${tx}px ${ty - 5}px`, offset: 0.45 },
    { rotate: '100deg', translate: `${tx}px ${ty}px`, offset: 0.82 },
    { rotate: '84deg', translate: `${tx}px ${ty}px`, offset: 0.92 },
    { rotate: '90deg', translate: `${tx}px ${ty}px` },
  ], { duration: 1300, delay: 250, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' });
  later(layer, 1330, () => ringAt(layer, x, y, w, { color: '#ffd24d', to: 2.4, ms: 600 }));
}

/** Full-screen confetti cannon from both bottom corners. */
export function confetti(n = 110) {
  if (reduce()) return;
  const host = document.createElement('div');
  host.className = 'fx-confetti';
  document.body.append(host);
  const cols = ['#d5df6e', '#1f4a3b', '#e2574c', '#f4f3ef']; // club lime, felt, Pino's headband, paper
  const W = innerWidth, H = innerHeight;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    const s = rnd(6, 13), left = i % 2 === 0;
    p.style.cssText = `left:${left ? 0 : W}px;top:${H}px;width:${s}px;height:${s * 0.45}px;background:${cols[i % cols.length]}`;
    host.append(p);
    const dx = (left ? 1 : -1) * rnd(W * 0.15, W * 0.75), up = H * rnd(0.5, 1);
    p.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${dx * 0.7}px, ${-up}px) rotate(${rnd(180, 540)}deg)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx + rnd(-80, 80)}px, ${-up * 0.1}px) rotate(${rnd(700, 1400)}deg)`, opacity: 0.8 },
    ], { duration: rnd(2000, 3200), easing: 'cubic-bezier(.15,.65,.35,1)', delay: rnd(0, 250), fill: 'forwards' });
  }
  setTimeout(() => host.remove(), 3700);
}

/** Fixture card, like a match listing in the paper. a/b: { name, sub, av (markup) } */
export function versus(a, b) {
  return new Promise((resolve) => {
    if (reduce()) return resolve();
    const el = document.createElement('div');
    el.className = 'vs';
    const side = (p) => `<div class="vs-side">${p.av}<b>${p.name}</b><small>${p.sub}</small></div>`;
    el.innerHTML = `<div class="vs-card"><p class="kicker">${L('Duel hari ini', "Today's game")}</p>
      <div class="vs-row">${side(a)}<i class="vs-word">${L('lawan', 'vs')}</i>${side(b)}</div></div>`;
    document.body.append(el);
    sfx('whoosh');
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, fill: 'both' });
    el.firstChild.animate([{ transform: 'translateY(12px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.3,1)' });
    let done = false;
    const end = () => {
      if (done) return; done = true;
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
      setTimeout(() => { el.remove(); resolve(); }, 210); // timer, not onfinish: stalled animations must never block the game
    };
    el.onclick = end;
    setTimeout(end, 1500);
  });
}

/** Number that counts up with a pop at the end. */
export function countUp(el, from, to, ms = 700) {
  if (!el) return;
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
    el.textContent = Math.round(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
    else el.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: BOUNCY.ms, easing: BOUNCY.easing });
  };
  requestAnimationFrame(step);
}
