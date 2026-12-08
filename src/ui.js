// Styled replacement for window.confirm(): Pino asks, you pick. Resolves true/false.
import { mascot } from './mascot.js';
import { icon } from './icons.js';
import { sfx } from './fx.js';

export function confirmBox({ title, text, ok, cancel, danger = false, icon: ic = 'flag', mood = 'worried' }) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'dialog';
    el.innerHTML = `<div class="dialog-card ${danger ? 'danger' : ''}" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t">
      <div class="dialog-art">${mascot(mood)}<span class="dialog-ic">${icon(ic)}</span></div>
      <h2 id="dlg-t">${title}</h2>
      <p>${text}</p>
      <div class="dialog-btns"><button class="btn big" data-v="0">${cancel}</button><button class="btn big ${danger ? 'danger' : 'primary'}" data-v="1">${ok}</button></div>
    </div>`;
    const done = (v) => {
      document.removeEventListener('keydown', onKey, true);
      el.classList.add('out');
      setTimeout(() => el.remove(), 180);
      sfx(v ? (danger ? 'bad' : 'good') : 'pop');
      resolve(v);
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
    el.onclick = (e) => {
      if (e.target === el) return done(false);
      const b = e.target.closest('[data-v]');
      if (b) done(b.dataset.v === '1');
    };
    document.addEventListener('keydown', onKey, true);
    document.body.append(el);
    sfx('pop');
    el.querySelector('[data-v="0"]').focus();
  });
}
