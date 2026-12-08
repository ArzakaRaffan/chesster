// Juice: synthesized sounds (WebAudio, no files), real spring motion, stamps, particles, confetti, king topple, VS intro.
import { store, save } from './store.js';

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
export const BOUNCY = canLinear ? spring(260, 13) : { easing: 'cubic-bezier(.2,1.6,.4,1)', ms: 560 };
export const SOFT = canLinear ? spring(220, 22) : { easing: 'cubic-bezier(.2,1.15,.4,1)', ms: 480 };
/** Push the spring curves into CSS so stylesheet animations use them too. */
export function initMotion() {
  const s = document.documentElement.style;
  s.setProperty('--spring', BOUNCY.easing); s.setProperty('--spring-t', `${BOUNCY.ms}ms`);
  s.setProperty('--spring-soft', SOFT.easing); s.setProperty('--spring-soft-t', `${SOFT.ms}ms`);
}

// ---------- sound ----------
let ac = null, noiseBuf = null;
function audio() {
  if (store.muted) return null;
  if (!ac) {
    try { ac = new AudioContext(); } catch { return null; }
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(a, { f = 440, f2 = f, type = 'sine', t = 0, dur = 0.15, vol = 0.2 }) {
  const o = a.createOscillator(), g = a.createGain(), at = a.currentTime + t;
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  o.frequency.exponentialRampToValueAtTime(f2, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(a.destination);
  o.start(at); o.stop(at + dur + 0.02);
}
function noise(a, { t = 0, dur = 0.06, vol = 0.3, freq = 1800, q = 1.2, sweep = 0 }) {
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), at = a.currentTime + t;
  s.buffer = noiseBuf;
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(freq, at);
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, at + dur);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f).connect(g).connect(a.destination);
  s.start(at); s.stop(at + dur + 0.02);
}
const SOUNDS = {
  move: (a) => { noise(a, { dur: 0.05, vol: 0.35, freq: 2200 }); tone(a, { f: 190, f2: 90, dur: 0.08, vol: 0.25 }); },
  capture: (a) => { noise(a, { dur: 0.09, vol: 0.5, freq: 1400, q: 0.8 }); tone(a, { f: 150, f2: 60, dur: 0.14, vol: 0.35 }); noise(a, { t: 0.05, dur: 0.05, vol: 0.25, freq: 3000 }); },
  check: (a) => { tone(a, { f: 880, type: 'square', dur: 0.07, vol: 0.08 }); tone(a, { f: 1175, type: 'square', t: 0.08, dur: 0.1, vol: 0.08 }); },
  castle: (a) => { SOUNDS.move(a); setTimeout(() => SOUNDS.move(a), 90); },
  promote: (a) => [523, 659, 784, 1047].forEach((f, i) => tone(a, { f, type: 'triangle', t: i * 0.06, dur: 0.18, vol: 0.14 })),
  good: (a) => { tone(a, { f: 1320, dur: 0.25, vol: 0.12 }); tone(a, { f: 1980, t: 0.04, dur: 0.3, vol: 0.07 }); },
  bad: (a) => { tone(a, { f: 160, f2: 110, type: 'sawtooth', dur: 0.28, vol: 0.09 }); tone(a, { f: 120, f2: 80, type: 'square', t: 0.12, dur: 0.3, vol: 0.06 }); },
  stamp: (a) => { tone(a, { f: 110, f2: 38, dur: 0.35, vol: 0.5 }); noise(a, { dur: 0.12, vol: 0.4, freq: 600, q: 0.6 }); },
  whoosh: (a) => noise(a, { dur: 0.35, vol: 0.3, freq: 400, sweep: 4000, q: 0.9 }),
  win: (a) => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(a, { f, type: 'triangle', t: i * 0.11, dur: i === 5 ? 0.6 : 0.16, vol: 0.16 })),
  lose: (a) => { tone(a, { f: 392, f2: 370, type: 'triangle', dur: 0.3, vol: 0.14 }); tone(a, { f: 330, f2: 311, type: 'triangle', t: 0.32, dur: 0.3, vol: 0.14 }); tone(a, { f: 262, f2: 196, type: 'triangle', t: 0.64, dur: 0.7, vol: 0.14 }); },
  pop: (a) => tone(a, { f: 600, f2: 1100, dur: 0.08, vol: 0.12 }),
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
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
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

function flashOn(host, c = '#fff', peak = 0.55) {
  const f = document.createElement('i');
  f.className = 'flash';
  f.style.setProperty('--c', c);
  host.append(f);
  f.animate([{ opacity: 0 }, { opacity: peak, offset: 0.25 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' }).onfinish = () => f.remove();
}
const COLORS = { good: '#7ed957', bad: '#ff5d5d', info: '#5cc8ff', gold: '#ffd24d', mate: '#ffd24d', purple: '#b592ff' };

/**
 * Motion-graphic stamp: color flash, spinning ray burst, plate slams in on a spring,
 * letters drop in one by one, host shakes on impact, then everything blows away.
 */
export function stamp(host, text, kind = 'good', { big = false, hold = 800 } = {}) {
  if (!host) return;
  host.querySelectorAll('.stamp, .rays').forEach((e) => e.remove());
  const c = COLORS[kind] || '#fff';
  const el = document.createElement('div');
  el.className = `stamp ${kind} ${big ? 'big' : ''}`;
  el.style.translate = '-50% -50%';
  el.innerHTML = [...text].map((ch) => `<span class="ltr">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
  const rays = document.createElement('div');
  rays.className = 'rays';
  rays.style.setProperty('--c', c);
  host.append(rays, el);
  if (reduce()) { setTimeout(() => { el.remove(); rays.remove(); }, hold + 300); return; }
  const r = rnd(-7, 3);
  flashOn(host, c);
  rays.animate([{ transform: 'scale(.2) rotate(0deg)', opacity: 0 }, { transform: 'scale(1) rotate(25deg)', opacity: 0.6, offset: 0.3 }, { transform: 'scale(1.25) rotate(60deg)', opacity: 0 }],
    { duration: hold + 500, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => rays.remove();
  el.animate([{ transform: `scale(2.6) rotate(${r - 18}deg)`, opacity: 0 }, { transform: `scale(1) rotate(${r}deg)`, opacity: 1 }],
    { duration: BOUNCY.ms, easing: BOUNCY.easing, fill: 'forwards' });
  el.querySelectorAll('.ltr').forEach((s, i) => s.animate(
    [{ transform: `translateY(-70%) scale(1.9) rotate(${rnd(-25, 25)}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: BOUNCY.ms, delay: 60 + i * 38, easing: BOUNCY.easing, fill: 'backwards' }));
  sfx('stamp');
  setTimeout(() => shake(host, big ? 14 : 7), 90);
  setTimeout(() => {
    el.animate([{ transform: `scale(1) rotate(${r}deg)`, opacity: 1, filter: 'blur(0)' }, { transform: `scale(1.3) rotate(${r + 4}deg)`, opacity: 0, filter: 'blur(4px)' }],
      { duration: 260, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }).onfinish = () => el.remove();
  }, hold + 200 + text.length * 38);
}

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
  setTimeout(() => ringAt(layer, x, y, w * 0.9, { color: 'rgba(255,255,255,.7)', from: 0.6, to: 1.25, ms: 360, width: 3 }), 170);
}

/** Debris + shockwave on a capture square. */
export function burst(layer, boardEl, sq, orientation, colors = ['#ffd24d', '#ff6b6b', '#fff', '#8be36b']) {
  if (!layer || reduce()) return;
  const { x, y, w } = squareXY(boardEl, sq, orientation);
  setTimeout(() => {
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
  }, 150);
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
  k.animate([
    { rotate: '0deg', translate: `${tx}px ${ty}px` },
    { rotate: '-9deg', translate: `${tx}px ${ty - 3}px`, offset: 0.15 },
    { rotate: '7deg', translate: `${tx}px ${ty}px`, offset: 0.3 },
    { rotate: '-14deg', translate: `${tx}px ${ty - 5}px`, offset: 0.45 },
    { rotate: '100deg', translate: `${tx + w * 0.14}px ${ty + w * 0.08}px`, offset: 0.82 },
    { rotate: '84deg', translate: `${tx + w * 0.14}px ${ty + w * 0.08}px`, offset: 0.92 },
    { rotate: '90deg', translate: `${tx + w * 0.14}px ${ty + w * 0.08}px` },
  ], { duration: 1300, delay: 250, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' });
  setTimeout(() => ringAt(layer, x + w * 0.3, y + w * 0.2, w, { color: '#ffd24d', to: 2.4, ms: 600 }), 1330);
}

/** Full-screen confetti cannon from both bottom corners. */
export function confetti(n = 110) {
  if (reduce()) return;
  const host = document.createElement('div');
  host.className = 'fx-confetti';
  document.body.append(host);
  const cols = ['#ffd24d', '#ff6b6b', '#8be36b', '#5cc8ff', '#c79bff', '#fff'];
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

/** Fighting-game style intro. a/b: { name, sub, av (markup), color } */
export function versus(a, b) {
  return new Promise((resolve) => {
    if (reduce()) return resolve();
    const el = document.createElement('div');
    el.className = 'vs';
    el.innerHTML = `<div class="vs-side l" style="--c:${a.color}">${a.av}<b>${a.name}</b><small>${a.sub}</small></div>
      <div class="vs-side r" style="--c:${b.color}">${b.av}<b>${b.name}</b><small>${b.sub}</small></div>
      <div class="vs-word">VS</div>`;
    document.body.append(el);
    sfx('whoosh');
    const portrait = matchMedia('(orientation: portrait) and (max-width: 900px)').matches;
    const off = (s) => (portrait ? `translateY(${s * 115}%)` : `translateX(${s * 115}%) skewX(-8deg)`);
    const on = portrait ? 'translateY(0)' : 'translateX(0) skewX(-8deg)';
    el.querySelector('.l').animate([{ transform: off(-1) }, { transform: on }], { duration: SOFT.ms + 120, easing: SOFT.easing, fill: 'both' });
    el.querySelector('.r').animate([{ transform: off(1) }, { transform: on }], { duration: SOFT.ms + 120, easing: SOFT.easing, fill: 'both', delay: 90 });
    el.querySelectorAll('.vs-side .av').forEach((av, i) => av.animate([{ transform: 'skewX(8deg) scale(0) rotate(-30deg)' }, { transform: 'skewX(8deg) scale(1) rotate(0)' }],
      { duration: BOUNCY.ms, delay: 260 + i * 120, easing: BOUNCY.easing, fill: 'backwards' }));
    const w = el.querySelector('.vs-word');
    w.style.translate = '-50% -50%';
    w.animate([{ transform: 'scale(5) rotate(-30deg)', opacity: 0 }, { transform: 'scale(1) rotate(-8deg)', opacity: 1 }],
      { duration: 260, delay: 520, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'both' }).onfinish = () => {
      sfx('stamp'); shake(el, 18, 480); flashOn(el, '#fff', 0.7);
      w.animate([{ transform: 'scale(1) rotate(-8deg)' }, { transform: 'scale(1.12) rotate(-6deg)' }, { transform: 'scale(1) rotate(-8deg)' }], { duration: 700, iterations: 2 });
    };
    let done = false;
    const end = () => {
      if (done) return; done = true;
      el.querySelector('.l').animate([{ transform: on }, { transform: off(-1) }], { duration: 320, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards' });
      el.querySelector('.r').animate([{ transform: on }, { transform: off(1) }], { duration: 320, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards' });
      w.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(2) rotate(-8deg)' }], { duration: 260, fill: 'forwards' });
      el.animate([{ backgroundColor: 'rgba(8,6,14,.75)' }, { backgroundColor: 'rgba(8,6,14,0)' }], { duration: 340, fill: 'forwards' });
      setTimeout(() => { el.remove(); resolve(); }, 350); // timer, not onfinish: stalled animations must never block the game
    };
    el.onclick = end;
    setTimeout(end, 2200);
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
