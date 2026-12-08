// Pino the pawn: original mascot. Every pawn can become a queen.
const MOUTH = {
  happy: '<path d="M50 63 Q60 73 70 63" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round"/>',
  think: '<path d="M53 66 H67" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round"/>',
  worried: '<path d="M51 68 Q55 63 60 67 Q65 71 69 66" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round"/>',
  wow: '<ellipse cx="60" cy="66" rx="5" ry="6" fill="#3b2a1a"/>',
  sad: '<path d="M51 69 Q60 61 69 69" fill="none" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round"/>',
};
const BROWS = {
  worried: '<path d="M44 42 L54 46 M76 42 L66 46" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round"/>',
  sad: '<path d="M44 46 L54 43 M76 46 L66 43" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round"/>',
  think: '<path d="M45 43 L54 43 M66 41 L75 44" stroke="#3b2a1a" stroke-width="3" stroke-linecap="round"/>',
};

export function mascot(mood = 'happy', { crown = false } = {}) {
  const look = mood === 'think' ? 2 : 0;
  const eyeRy = mood === 'wow' ? 7 : mood === 'sad' ? 3.5 : 6;
  return `<svg class="mascot mood-${mood}" viewBox="0 0 120 130" aria-hidden="true">
  <ellipse cx="60" cy="124" rx="38" ry="5" fill="#000" opacity=".22"/>
  <path d="M24 120 Q24 106 36 104 H84 Q96 106 96 120 Z" fill="#f5e6c8" stroke="#1d1726" stroke-width="3"/>
  <path d="M40 104 L46 84 H74 L80 104 Z" fill="#f5e6c8" stroke="#1d1726" stroke-width="3"/>
  <ellipse cx="60" cy="84" rx="22" ry="6" fill="#e9d3a8" stroke="#1d1726" stroke-width="3"/>
  <circle cx="60" cy="52" r="30" fill="#f5e6c8" stroke="#1d1726" stroke-width="3"/>
  <path d="M31 40 Q60 28 89 40 L89 47 Q60 36 31 47 Z" fill="#e2574c" stroke="#1d1726" stroke-width="2.5"/>
  <path d="M88 42 L101 36 L98 46 Z M88 45 L100 52 L91 52 Z" fill="#e2574c" stroke="#1d1726" stroke-width="2"/>
  ${BROWS[mood] || ''}
  <g class="eyes">
    <ellipse cx="${49 + look}" cy="54" rx="4.5" ry="${eyeRy}" fill="#3b2a1a"/>
    <ellipse cx="${71 + look}" cy="54" rx="4.5" ry="${eyeRy}" fill="#3b2a1a"/>
    <circle cx="${50.5 + look}" cy="51" r="1.6" fill="#fff"/>
    <circle cx="${72.5 + look}" cy="51" r="1.6" fill="#fff"/>
  </g>
  <circle cx="40" cy="64" r="4.5" fill="#f4a6a0" opacity=".8"/>
  <circle cx="80" cy="64" r="4.5" fill="#f4a6a0" opacity=".8"/>
  ${MOUTH[mood] || MOUTH.happy}
  ${crown ? '<path d="M40 26 L44 8 L52 20 L60 4 L68 20 L76 8 L80 26 Z" fill="#ffd24d" stroke="#1d1726" stroke-width="2.5" stroke-linejoin="round"/>' : ''}
</svg>`;
}

/** Speech bubble with Pino. */
export const say = (el, html, mood = 'happy', kind = '') => {
  el.className = `coach ${kind}`;
  el.innerHTML = `${mascot(mood)}<div class="bubble">${html}</div>`;
};
