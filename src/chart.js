// Rating over games: one line in the accent, value at the end, hover crosshair + tooltip, and a table view.
// The svg is drawn at the figure's real width (and redrawn on resize) so the axis text stays a readable size.
import { L } from './i18n.js';
import { store } from './store.js';

const H = 170, PAD = { l: 42, r: 48, t: 14, b: 24 };
const STEPS = [10, 25, 50, 100, 200, 250, 500, 1000];
const day = (t) => new Intl.DateTimeFormat(store.lang === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(t);

/** points: [[time ms, rating], ...] oldest first; unit names the x axis (games, puzzles). Call wireCharts after inserting. */
export function ratingChart(points, title, unit = L('game', 'games')) {
  if (points.length < 2) return `<p class="muted small">${L('Grafiknya muncul setelah 2 game rated.', 'The chart shows up after 2 rated games.')}</p>`;
  const rows = points.map(([t, r], i) => `<tr><td>${i + 1}</td><td>${day(t)}</td><td>${r}</td></tr>`).reverse().join('');
  return `<figure class="rchart" data-pts='${JSON.stringify(points)}' data-title="${title}" data-unit="${unit}">
    <div class="rplot"></div><div class="rtip" hidden></div>
    <details class="rtable"><summary>${L('Lihat tabel', 'Show table')}</summary>
      <div class="rscroll"><table><thead><tr><th>#</th><th>${L('Tanggal', 'Date')}</th><th>Rating</th></tr></thead><tbody>${rows}</tbody></table></div></details>
  </figure>`;
}

function draw(fig) {
  const pts = JSON.parse(fig.dataset.pts), n = pts.length, rs = pts.map((p) => p[1]);
  const W = Math.max(260, fig.clientWidth);
  let lo = Math.min(...rs), hi = Math.max(...rs);
  // clean ticks: the smallest step that covers the range in at most 4 bands
  const step = STEPS.find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 4) || 2000;
  lo = Math.floor(lo / step) * step;
  hi = Math.max(Math.ceil(hi / step) * step, lo + step);
  const x = (i) => PAD.l + (i * (W - PAD.l - PAD.r)) / (n - 1);
  const y = (r) => PAD.t + ((hi - r) * (H - PAD.t - PAD.b)) / (hi - lo);
  const ticks = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  const line = pts.map(([, r], i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r).toFixed(1)}`).join('');
  const last = rs.at(-1);
  fig.querySelector('.rplot').innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${fig.dataset.title}: ${rs[0]} - ${last}, ${n} ${fig.dataset.unit}">
      ${ticks.map((v) => `<line class="grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${PAD.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
      <text class="tick" x="${PAD.l}" y="${H - 6}">1</text><text class="tick" x="${W - PAD.r}" y="${H - 6}" text-anchor="end">${n} ${fig.dataset.unit}</text>
      <path class="ln" d="${line}"/>
      <circle class="dot" cx="${x(n - 1)}" cy="${y(last)}" r="4.5"/>
      <text class="end" x="${x(n - 1) + 9}" y="${y(last) + 5}">${last}</text>
      <line class="cross" y1="${PAD.t}" y2="${H - PAD.b}" visibility="hidden"/>
      <circle class="dot hover" r="4.5" visibility="hidden"/>
    </svg>`;
  const svg = fig.querySelector('svg'), cross = svg.querySelector('.cross'), dot = svg.querySelector('.dot.hover'), tip = fig.querySelector('.rtip');
  // hover: the crosshair snaps to the nearest point, the tooltip shows its date and rating
  svg.onpointermove = (e) => {
    const box = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - box.left - PAD.l) / (W - PAD.l - PAD.r)) * (n - 1))));
    const [t, r] = pts[i];
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(r)); dot.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${r}</b> <span>#${i + 1} · ${day(t)}</span>`;
    tip.hidden = false;
    tip.style.left = `${Math.min(Math.max(x(i), 70), W - 70)}px`;
  };
  svg.onpointerleave = () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.hidden = true; };
}

export function wireCharts(root) {
  root.querySelectorAll('.rchart:not([data-wired])').forEach((fig) => {
    fig.dataset.wired = '';
    draw(fig);
    let w = fig.clientWidth;
    new ResizeObserver(() => { if (fig.clientWidth !== w) { w = fig.clientWidth; draw(fig); } }).observe(fig);
  });
}
