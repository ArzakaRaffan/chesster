// Quick reactions in online games. A fixed set sent as an index, so there is no free text to moderate,
// and each player reads them in their own language.
import { L } from './i18n.js';

export const REACTIONS = () => ['GG', L('Mantap!', 'Nice!'), L('Waduh', 'Oops'), L('Hehe', 'Haha'), L('Ayo!', 'Come on!'), L('Hmm...', 'Hmm...')];
const COOLDOWN_MS = 2000; // the server takes at most 4 per 8 s, so a tap every 2 s never gets dropped
const SHOW_MS = 3500;

// the feed line keeps its height while empty, so a reaction never pushes the panel or covers the board
export const reactHtml = () => `<div class="reacts"><p class="react-feed" aria-live="polite"></p>
  <div class="react-row" role="group" aria-label="${L('Reaksi', 'Reactions')}">${REACTIONS().map((t, i) => `<button data-r="${i}">${t}</button>`).join('')}</div></div>`;

/** Wires the buttons to send(index); returns show(whoHtml, index) for incoming reactions. who must be escaped. */
export function wireReacts(root, send) {
  const box = root.querySelector('.reacts');
  const feed = box.querySelector('.react-feed');
  const buttons = [...box.querySelectorAll('[data-r]')];
  let hide = 0;

  function show(who, r) {
    const text = REACTIONS()[r];
    if (!text) return;
    feed.innerHTML = `<b>${who}</b> ${text}`;
    feed.classList.remove('pop');
    void feed.offsetWidth; // restart the pop animation when reactions come back to back
    feed.classList.add('pop');
    clearTimeout(hide);
    hide = setTimeout(() => feed.classList.remove('pop'), SHOW_MS);
  }

  box.querySelector('.react-row').onclick = (e) => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    send(+b.dataset.r);
    show(L('Kamu', 'You'), +b.dataset.r);
    buttons.forEach((x) => (x.disabled = true));
    setTimeout(() => buttons.forEach((x) => (x.disabled = false)), COOLDOWN_MS);
  };
  return show;
}
