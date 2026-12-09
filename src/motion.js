// Print-shop motion: page changes feed in like newsprint (View Transitions), headlines rise word by word,
// lists set themselves in order, numbers tick up. Works on anything a screen renders, so screens stay plain HTML.
const reduced = () => document.documentElement.dataset.motion === 'calm' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Swap the page inside a view transition when the browser has them. */
export function transition(update) {
  if (!document.startViewTransition || reduced() || document.hidden) return update();
  // a page change that lands before the last one finished skips it (AbortError); its update still runs
  document.startViewTransition(update).ready.catch((e) => { if (e.name !== 'AbortError') throw e; });
}

const LISTS = '.stagger, .units, .leaders, .bots, .stages, .goals, .family-lines, .standings ol';

function splitHead(h) {
  if (h.dataset.split || h.children.length || !h.textContent.trim()) return;
  h.dataset.split = '1';
  const text = h.textContent.trim();
  h.setAttribute('aria-label', text);
  h.replaceChildren(...text.split(/\s+/).flatMap((w, i) => {
    const outer = document.createElement('span'), inner = document.createElement('span');
    outer.className = 'w'; outer.setAttribute('aria-hidden', 'true');
    inner.textContent = w; inner.style.setProperty('--wi', i);
    outer.append(inner);
    return i ? [' ', outer] : [outer];
  }));
}

function countUp(el) {
  const to = +el.dataset.count;
  if (el.dataset.counted || !Number.isFinite(to)) return;
  el.dataset.counted = '1';
  if (reduced() || to === 0) { el.textContent = to; return; }
  const t0 = performance.now(), ms = 900;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    el.textContent = Math.round(to * (1 - (1 - k) ** 4));
    if (k < 1) requestAnimationFrame(step);
  };
  el.textContent = '0';
  setTimeout(() => requestAnimationFrame(step), 250);
}

const all = (root, sel) => [...(root.matches(sel) ? [root] : []), ...root.querySelectorAll(sel)];
function enhance(root) {
  all(root, 'h1').forEach(splitHead);
  all(root, LISTS).forEach((list) => [...list.children].forEach((c, i) => c.style.setProperty('--si', Math.min(i, 24))));
  all(root, '[data-count]').forEach(countUp);
}

/** Watch the app root: everything screens render gets the treatment. */
export function initMotion(app) {
  enhance(app);
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.target.matches?.(LISTS)) enhance(m.target); // items added to a list keep their place in the order
      for (const n of m.addedNodes) if (n.nodeType === 1) enhance(n);
    }
  }).observe(app, { childList: true, subtree: true });
}
