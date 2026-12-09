// Original avatars: chess-piece characters for training bots, stylized portraits for legends.
// All drawn on a 100x100 badge; the wrapper (.av) clips it to a circle.
const INK = '#1d1726';
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;

const eyes = (y = 48, kind = 'dot', dx = 8, cx = 50) => {
  const L = cx - dx, R = cx + dx;
  if (kind === 'closed') return `<path d="M${L - 4} ${y} q4 4 8 0M${R - 4} ${y} q4 4 8 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`;
  if (kind === 'sly') return `<path d="M${L - 4} ${y - 1}h8M${R - 4} ${y - 1}h8" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${L + 1}" cy="${y + 1.5}" r="2.2" fill="${INK}"/><circle cx="${R + 1}" cy="${y + 1.5}" r="2.2" fill="${INK}"/>`;
  if (kind === 'sharp') return `<path d="M${L - 5} ${y - 6}l9 3M${R + 5} ${y - 6}l-9 3" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="${L}" cy="${y}" rx="2.6" ry="3.2" fill="${INK}"/><ellipse cx="${R}" cy="${y}" rx="2.6" ry="3.2" fill="${INK}"/>`;
  return `<ellipse cx="${L}" cy="${y}" rx="3" ry="3.8" fill="${INK}"/><ellipse cx="${R}" cy="${y}" rx="3" ry="3.8" fill="${INK}"/><circle cx="${L + 1}" cy="${y - 1.4}" r="1.1" fill="#fff"/><circle cx="${R + 1}" cy="${y - 1.4}" r="1.1" fill="#fff"/>`;
};
const mouth = (y = 60, kind = 'smile', cx = 50) => ({
  smile: `<path d="M${cx - 6} ${y} q6 6 12 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`,
  grin: `<path d="M${cx - 7} ${y - 1} q7 9 14 0Z" fill="${INK}"/>`,
  smirk: `<path d="M${cx - 6} ${y + 1} q8 2 12-4" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`,
  flat: `<path d="M${cx - 5} ${y + 1}h10" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`,
  o: `<ellipse cx="${cx}" cy="${y + 1}" rx="3" ry="3.6" fill="${INK}"/>`,
}[kind]);
const blush = (y = 56, dx = 15) => `<circle cx="${50 - dx}" cy="${y}" r="3.6" fill="#ff8f8f" opacity=".55"/><circle cx="${50 + dx}" cy="${y}" r="3.6" fill="#ff8f8f" opacity=".55"/>`;
const glasses = (y = 48, dx = 8, r = 6) => `<g fill="none" stroke="${INK}" stroke-width="2.4"><circle cx="${50 - dx}" cy="${y}" r="${r}"/><circle cx="${50 + dx}" cy="${y}" r="${r}"/><path d="M${50 - dx + r} ${y}h${2 * dx - 2 * r}"/></g>`;

// ---------- chess-piece characters ----------
const PIECES = {
  pawn: (c) => `<path d="M24 104 Q26 80 38 74 H62 Q74 80 76 104Z" fill="${c}" ${S}/><ellipse cx="50" cy="74" rx="18" ry="5" fill="${c}" ${S}/><circle cx="50" cy="48" r="23" fill="${c}" ${S}/>`,
  rook: (c) => `<path d="M24 104 V40 H33 V30 H43 V38 H47 V30 H53 V38 H57 V30 H67 V40 H76 V104Z" fill="${c}" ${S}/><path d="M24 40H76" ${S}/>`,
  bishop: (c) => `<path d="M24 104 Q26 84 36 80 H64 Q74 84 76 104Z" fill="${c}" ${S}/><path d="M50 18 Q75 38 68 78 H32 Q25 38 50 18Z" fill="${c}" ${S}/><circle cx="50" cy="15" r="5" fill="${c}" ${S}/><path d="M56 30 L46 42" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
  knight: (c, c2) => `<path d="M24 104 Q26 84 38 80 H62 Q74 84 76 104Z" fill="${c}" ${S}/><path d="M33 30 L30 12 L44 24Z M67 30 L70 12 L56 24Z" fill="${c}" ${S}/><ellipse cx="50" cy="50" rx="22" ry="28" fill="${c}" ${S}/><path d="M42 24 Q50 14 58 24 Q52 22 50 30 Q48 22 42 24Z" fill="${c2}" ${S}/><ellipse cx="50" cy="68" rx="15" ry="10" fill="${c2}" ${S}/><ellipse cx="45" cy="68" rx="2" ry="2.6" fill="${INK}"/><ellipse cx="55" cy="68" rx="2" ry="2.6" fill="${INK}"/>`,
  queen: (c) => `<path d="M24 104 Q26 82 38 78 H62 Q74 82 76 104Z" fill="${c}" ${S}/><path d="M28 34 L36 22 L43 32 L50 16 L57 32 L64 22 L72 34Z" fill="#ffd24d" ${S}/><circle cx="36" cy="20" r="3.5" fill="#ffd24d" ${S}/><circle cx="50" cy="14" r="3.5" fill="#ffd24d" ${S}/><circle cx="64" cy="20" r="3.5" fill="#ffd24d" ${S}/><circle cx="50" cy="54" r="23" fill="${c}" ${S}/>`,
  king: (c) => `<path d="M24 104 Q26 82 38 78 H62 Q74 82 76 104Z" fill="${c}" ${S}/><circle cx="50" cy="54" r="23" fill="${c}" ${S}/>`,
};

const BOT_AV = {
  udin: { bg: '#ffd966', svg: () => `${PIECES.pawn('#fff6dc')}
    <path d="M27 42 Q50 12 73 42 Q50 34 27 42Z" fill="#4f9cff" ${S}/><path d="M50 22V14" ${S}/><path d="M38 12 Q50 8 50 14 Q50 8 62 12 Q50 18 50 14 Q50 18 38 12Z" fill="#ff5d5d" ${S}/>
    ${eyes(50)}${mouth(61, 'o')}${blush(58)}` },
  sari: { bg: '#8fe0c9', svg: () => `${PIECES.rook('#eafff8')}
    ${eyes(60, 'closed')}${mouth(70)}${blush(67, 16)}<g transform="translate(70 46)"><circle r="5" fill="#ff8fb3" ${S}/><circle r="2" fill="#ffd24d"/></g>` },
  joko: { bg: '#ffad66', svg: () => `${PIECES.knight('#ffd9b0', '#fff1e0')}
    ${eyes(46, 'sly', 9)}<path d="M55 37 l10 -4" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M44 76 q8 3 13-2" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>` },
  rina: { bg: '#c3b0ff', svg: () => `${PIECES.bishop('#f3eeff')}
    ${eyes(56, 'dot', 8)}${glasses(56, 8, 6.5)}${mouth(67)}${blush(64, 16)}` },
  bambang: { bg: '#86cf63', svg: () => `${PIECES.king('#fff0d4')}
    <path d="M30 40 Q30 26 50 25 Q70 26 70 40Z" fill="#20202a" ${S}/><path d="M33 34h34" stroke="#c9a23a" stroke-width="2"/>
    ${eyes(52)}<path d="M38 61 q6 -5 12 0 q6 -5 12 0 q-6 4 -12 1 q-6 3 -12 -1Z" fill="#3b2a1a" ${S.replace('3"', '2"')}/>${mouth(66, 'smile')}` },
  laras: { bg: '#ff8585', svg: () => `${PIECES.queen('#ffe6e6')}
    ${eyes(54, 'sharp', 8)}${mouth(64, 'smirk')}${blush(61, 16)}` },
  prof: { bg: '#78a9ff', svg: () => `${PIECES.knight('#e4eeff', '#f6f9ff')}
    <path d="M24 24 L50 12 L76 24 L50 34Z" fill="#20202a" ${S}/><path d="M38 28 V34 Q50 40 62 34 V28" fill="#20202a" ${S}/><path d="M72 23 V36" stroke="#ffd24d" stroke-width="2.4"/><circle cx="72" cy="37" r="2.5" fill="#ffd24d"/>
    ${eyes(48, 'dot', 9)}${glasses(48, 9, 6.5)}` },
  kiki: { bg: '#ffb3d1', svg: () => `${PIECES.pawn('#fffafc')}
    <path d="M50 26 L36 18 Q32 26 36 32Z M50 26 L64 18 Q68 26 64 32Z" fill="#ff5d8f" ${S}/><circle cx="50" cy="26" r="4.5" fill="#ff5d8f" ${S}/>
    ${eyes(50, 'dot', 9)}${mouth(60, 'grin')}${blush(57, 16)}` },
  rudi: { bg: '#ffcf4d', svg: () => `${PIECES.rook('#fff3d6')}
    <path d="M26 44 Q28 26 50 26 Q72 26 74 44Z" fill="#2f8f4e" ${S}/><path d="M26 44 H12 Q12 38 26 38" fill="#2f8f4e" ${S}/><path d="M50 26 V44" stroke="#1d1726" stroke-width="2"/>
    <path d="M33 56 h13 v5 q-6 5 -13 0Z M54 56 h13 v5 q-6 5 -13 0Z M46 57 h8" fill="#1d1726" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>${mouth(72, 'smirk')}` },
  dewi: { bg: '#7fd6c2', svg: () => `${PIECES.bishop('#fff4e8')}
    <path d="M26 90 Q22 50 50 26 Q78 50 74 90 Q62 80 50 80 Q38 80 26 90Z" fill="#3f7fbf" ${S}/><ellipse cx="50" cy="58" rx="16" ry="18" fill="#f2c9a1" ${S}/>
    ${eyes(56, 'dot', 7)}${glasses(56, 7, 5.5)}${mouth(66)}${blush(63, 11)}` },
  ucok: { bg: '#ffd9a0', svg: () => `${PIECES.pawn('#fff6e8')}
    <path d="M34 30 Q50 14 66 30 L64 34 Q50 26 36 34Z" fill="#e2574c" ${S}/><path d="M64 33 L78 35 Q74 40 63 37Z" fill="#e2574c" ${S}/>
    ${eyes(50, 'dot', 9)}${mouth(60, 'grin')}${blush(57, 16)}` },
  mira: { bg: '#ff9fb2', svg: () => `${PIECES.knight('#fff0f3', '#fff8fa')}
    <path d="M40 22 q10 -10 22 -2" fill="none" stroke="#c2185b" stroke-width="5" stroke-linecap="round"/>
    ${eyes(46, 'sharp', 9)}${mouth(60, 'smirk')}` },
  harun: { bg: '#c9d6a3', svg: () => `${PIECES.rook('#f4f1e6')}
    <path d="M34 62 q8 10 16 4 q8 6 16 -4 q-4 14 -16 14 q-12 0 -16 -14Z" fill="#e9e6dc" ${S.replace('3"', '2"')}/>
    ${eyes(50, 'dot', 8)}${glasses(50, 8, 6.5)}<path d="M36 40 q6 -3 10 0 M54 40 q6 -3 10 0" stroke="#e9e6dc" stroke-width="3" fill="none" stroke-linecap="round"/>` },
  gilang: { bg: '#b8a6ff', svg: () => `${PIECES.queen('#f4f0ff')}
    <path d="M30 30 l6 -12 8 8 6 -12 6 12 8 -8 6 12Z" fill="#ffd24d" ${S}/>
    ${eyes(54, 'dot', 8)}${mouth(65, 'grin')}` },
  robo: { bg: '#9aa4b8', svg: () => `<path d="M24 104 Q26 82 38 78 H62 Q74 82 76 104Z" fill="#cfd6e3" ${S}/><path d="M40 90h20" stroke="#5cc8ff" stroke-width="3" stroke-linecap="round"/>
    <rect x="26" y="32" width="48" height="44" rx="10" fill="#dfe5ef" ${S}/><path d="M50 32 V18" ${S}/><circle cx="50" cy="15" r="5" fill="#ff5d5d" ${S}/>
    <rect x="32" y="44" width="36" height="14" rx="7" fill="#1d1726"/><rect x="37" y="48" width="9" height="6" rx="3" fill="#5cc8ff"/><rect x="54" y="48" width="9" height="6" rx="3" fill="#5cc8ff"/>
    <path d="M40 66h20" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="3 3"/><rect x="18" y="46" width="8" height="14" rx="3" fill="#cfd6e3" ${S}/><rect x="74" y="46" width="8" height="14" rx="3" fill="#cfd6e3" ${S}/>` },
};

// ---------- stylized portraits ----------
const HAIR = {
  short: 'M28 46 Q26 19 50 18 Q74 19 72 46 Q70 32 60 30 Q50 34 40 30 Q30 32 28 46Z',
  side: 'M28 44 Q27 17 52 17 Q75 19 72 42 Q68 28 56 28 Q44 26 34 35 Q30 39 28 44Z M40 22 Q56 18 66 30 Q54 25 40 28Z',
  slick: 'M28 44 Q28 18 50 18 Q72 18 72 44 Q70 30 63 26 L38 26 Q31 30 28 44Z',
  curly: 'M28 46 q-5-8 1-15 q-1-10 9-11 q5-8 13-4 q8-5 13 3 q10 1 8 11 q6 7 0 16 q-3-11-15-13 q-10 3-20 0 q-8 3-9 13Z',
  receding: 'M28 46 Q27 28 36 25 Q50 22 64 25 Q73 28 72 46 Q70 36 64 34 Q50 36 36 34 Q30 36 28 46Z',
  quiff: 'M28 44 Q27 20 44 17 Q52 12 62 16 Q74 20 72 44 Q70 30 62 28 Q50 30 40 28 Q31 32 28 44Z',
  fringe: 'M29 44 Q29 21 50 20 Q71 21 71 44 Q64 30 50 31 Q38 30 29 44Z',
};
const LONG_BACK = {
  straight: 'M24 50 Q22 17 50 16 Q78 17 76 50 L78 88 Q68 92 63 78 L37 78 Q32 92 22 88Z',
  wavy: 'M24 50 Q20 17 50 15 Q80 17 76 50 q6 8 2 16 q5 9-2 18 q-8 6-13-6 L37 78 q-5 12-13 6 q-7-9-2-18 q-4-8 2-16Z',
};
const CLOTHES = {
  suit: (c, t) => `<path d="M12 104 Q14 80 36 73 L50 80 L64 73 Q86 80 88 104Z" fill="${c}" ${S}/><path d="M42 74 L50 92 L58 74 L50 80Z" fill="#fff" ${S.replace('3"', '2"')}/>${t ? `<path d="M48 80 h4 l2 14 -4 5 -4 -5Z" fill="${t}" ${S.replace('3"', '1.6"')}/>` : ''}<path d="M36 73 L46 96 M64 73 L54 96" stroke="${INK}" stroke-width="2"/>`,
  open: (c) => `<path d="M12 104 Q14 80 36 73 L50 80 L64 73 Q86 80 88 104Z" fill="${c}" ${S}/><path d="M42 74 L50 90 L58 74 L50 79Z" fill="#fff" ${S.replace('3"', '2"')}/>`,
  hoodie: (c) => `<path d="M12 104 Q14 80 34 72 Q50 84 66 72 Q86 80 88 104Z" fill="${c}" ${S}/><path d="M34 72 Q50 92 66 72" fill="none" stroke="${INK}" stroke-width="2.4"/><path d="M45 84 v10 M55 84 v10" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
  batik: (c) => `<path d="M12 104 Q14 80 36 73 L50 78 L64 73 Q86 80 88 104Z" fill="${c}" ${S}/><path d="M42 74 L50 84 L58 74" fill="none" stroke="${INK}" stroke-width="2.2"/><g fill="#ffe1a8" opacity=".8"><circle cx="30" cy="90" r="3"/><circle cx="70" cy="90" r="3"/><circle cx="40" cy="99" r="2.4"/><circle cx="60" cy="99" r="2.4"/><circle cx="22" cy="99" r="2"/><circle cx="78" cy="99" r="2"/></g>`,
  blazer: (c) => `<path d="M12 104 Q14 80 36 73 L50 84 L64 73 Q86 80 88 104Z" fill="${c}" ${S}/><path d="M40 75 L50 100 L60 75" fill="none" stroke="${INK}" stroke-width="2"/>`,
};

function person(p) {
  const skin = p.skin;
  const hair = p.hairColor || '#2a1d17';
  let s = '';
  if (p.long) s += `<path d="${LONG_BACK[p.long]}" fill="${hair}" ${S}/>`;
  s += CLOTHES[p.clothes](p.shirt, p.tie);
  s += `<path d="M43 62 H57 V78 Q50 82 43 78Z" fill="${skin}" ${S}/>`;
  s += `<circle cx="29" cy="49" r="5" fill="${skin}" ${S}/><circle cx="71" cy="49" r="5" fill="${skin}" ${S}/>`;
  s += `<ellipse cx="50" cy="46" rx="21" ry="24" fill="${skin}" ${S}/>`;
  if (p.beard) s += `<path d="M30 52 Q32 70 50 71 Q68 70 70 52 Q66 64 50 64 Q34 64 30 52Z" fill="${hair}" opacity=".55"/>`;
  s += `<path d="${HAIR[p.hair]}" fill="${hair}" ${S}/>`;
  if (p.brows) s += `<path d="M37 40 q5 -3 10 0 M53 40 q5 -3 10 0" fill="none" stroke="${hair}" stroke-width="${p.brows}" stroke-linecap="round"/>`;
  s += eyes(48, 'dot', 8).replace(/rx="3" ry="3.8"/g, 'rx="2.4" ry="3"');
  if (p.glasses) s += glasses(48, 8, 6);
  s += `<path d="M50 50 q-2.5 5 1 6.5" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`;
  if (p.mustache) s += `<path d="M42 59.5 q4 -3.5 8 -1 q4 -2.5 8 1 q-4 2.5 -8 .5 q-4 2 -8 -.5Z" fill="${hair}"/>`;
  s += mouth(61, p.mouth || 'smile');
  if (p.blush) s += blush(56, 13);
  if (p.extra) s += p.extra;
  return s;
}

const HEADSET = (c) => `<path d="M25 48 Q25 14 50 14 Q75 14 75 48" fill="none" stroke="${INK}" stroke-width="4"/><rect x="20" y="42" width="9" height="15" rx="4" fill="${c}" ${S.replace('3"', '2.4"')}/><rect x="71" y="42" width="9" height="15" rx="4" fill="${c}" ${S.replace('3"', '2.4"')}/><path d="M24 55 Q26 66 40 64" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
const BIG_BEARD = (c) => `<path d="M29 52 Q28 88 50 92 Q72 88 71 52 Q66 66 50 66 Q34 66 29 52Z" fill="${c}" ${S.replace('3"', '2"')}/>`;

// a folding hand fan, for the man they call the fan god
const FAN = `<path d="M66 94 L74 70 A20 20 0 0 1 94 80 Z" fill="#e2574c" ${S.replace('3"', '2"')}/><path d="M66 94 L80 71 M66 94 L86 73 M66 94 L91 76" stroke="${INK}" stroke-width="1.4"/>`;

const LEGEND_AV = {
  utut: { bg: '#ffd27f', p: { skin: '#c9966b', hair: 'short', hairColor: '#16100e', clothes: 'suit', shirt: '#26324a', tie: '#c8233a', glasses: true, mouth: 'smile' } },
  susanto: { bg: '#a8d8ff', p: { skin: '#c08a5e', hair: 'side', hairColor: '#16100e', clothes: 'blazer', shirt: '#1f3a68', mouth: 'smile' } },
  irene: { bg: '#ffc9de', p: { skin: '#d9a77f', hair: 'side', long: 'straight', hairColor: '#16100e', clothes: 'blazer', shirt: '#c8233a', mouth: 'grin', blush: true } },
  franklin: { bg: '#e8d5b5', p: { skin: '#f2cbab', hair: 'receding', long: 'straight', hairColor: '#b8b2aa', clothes: 'suit', shirt: '#6b4a30', tie: '#f2f2f2', glasses: true, mouth: 'smile' } },
  duchamp: { bg: '#d9d2c2', p: { skin: '#f0c9a4', hair: 'slick', hairColor: '#3a2a20', clothes: 'suit', shirt: '#3a3f4c', tie: '#16161c', mouth: 'flat' } },
  bogart: { bg: '#c7ccd6', p: { skin: '#efc6a0', hair: 'slick', hairColor: '#4a3426', clothes: 'suit', shirt: '#8a7a5a', tie: '#2a2a33', brows: 3, mouth: 'smirk' } },
  kubrick: { bg: '#ff9f9f', p: { skin: '#f0c7a2', hair: 'curly', hairColor: '#2a1d17', clothes: 'open', shirt: '#2f3540', beard: true, mouth: 'flat' } },
  gates: { bg: '#a0c4ff', p: { skin: '#f3cdaa', hair: 'side', hairColor: '#8a6a45', clothes: 'blazer', shirt: '#3b4a5a', glasses: true, mouth: 'grin' } },
  harrelson: { bg: '#b5e48c', p: { skin: '#efc29c', hair: 'receding', hairColor: '#c9a46a', clothes: 'open', shirt: '#355070', mouth: 'grin' } },
  kipas: { bg: '#b5e48c', p: { skin: '#b98457', hair: 'receding', hairColor: '#5a5450', clothes: 'batik', shirt: '#8a4b20', mustache: true, mouth: 'smile', extra: FAN } },
  levy: { bg: '#a8d8ff', p: { skin: '#f0c7a2', hair: 'quiff', hairColor: '#3a2618', clothes: 'hoodie', shirt: '#3b3f4a', beard: true } },
  // streamers: headsets and hoodies
  jynxzi: { bg: '#ffd166', p: { skin: '#f0c7a2', hair: 'short', hairColor: '#4a3020', clothes: 'hoodie', shirt: '#1f2a44', mouth: 'grin', extra: HEADSET('#2b2d42') } },
  ludwig: { bg: '#b5e48c', p: { skin: '#f3cdaa', hair: 'quiff', hairColor: '#c9a46a', clothes: 'hoodie', shirt: '#e85d4a', mustache: true, mouth: 'smile' } },
  xqc: { bg: '#a0c4ff', p: { skin: '#f1c9a5', hair: 'fringe', hairColor: '#5a3c26', clothes: 'hoodie', shirt: '#22223b', mouth: 'o', brows: 2.6, extra: HEADSET('#ff4d6d') } },
  samay: { bg: '#ffb4a2', p: { skin: '#c68e62', hair: 'curly', hairColor: '#1b1414', clothes: 'open', shirt: '#355070', beard: true, mouth: 'grin' } },
  tyler1: { bg: '#ff8c69', p: { skin: '#efc29c', hair: 'fringe', hairColor: '#c8a26a', clothes: 'hoodie', shirt: '#2b2d42', brows: 4, mouth: 'o', extra: HEADSET('#f2f2f2') } },
  polgar: { bg: '#d6c2ff', p: { skin: '#f3cfae', hair: 'fringe', long: 'wavy', hairColor: '#a8432a', clothes: 'blazer', shirt: '#2b2d42', blush: true } },
  fischer: { bg: '#c7ccd6', p: { skin: '#f0c9a4', hair: 'slick', hairColor: '#2a211c', clothes: 'suit', shirt: '#2a2a33', tie: '#16161c', mouth: 'flat' } },
  kasparov: { bg: '#ff9d7a', p: { skin: '#efc29c', hair: 'curly', hairColor: '#231a16', clothes: 'suit', shirt: '#4a4e5c', tie: '#7b2331', brows: 4, mouth: 'flat' } },
  hikaru: { bg: '#8ee6f0', p: { skin: '#ecc39b', hair: 'short', hairColor: '#17110f', clothes: 'hoodie', shirt: '#5b3fa8',
    extra: `<path d="M25 48 Q25 14 50 14 Q75 14 75 48" fill="none" stroke="${INK}" stroke-width="4"/><rect x="20" y="42" width="9" height="15" rx="4" fill="#ff5d5d" ${S.replace('3"', '2.4"')}/><rect x="71" y="42" width="9" height="15" rx="4" fill="#ff5d5d" ${S.replace('3"', '2.4"')}/><path d="M24 55 Q26 66 40 64" fill="none" stroke="${INK}" stroke-width="2.4"/>` } },
  carlsen: { bg: '#7fb7ff', p: { skin: '#f3cdaa', hair: 'side', hairColor: '#8a6a45', clothes: 'open', shirt: '#22325a', mouth: 'smirk' } },
  agadmator: { bg: '#ffb27a', p: { skin: '#efc19a', hair: 'short', hairColor: '#2b1e18', clothes: 'hoodie', shirt: '#2f3540', beard: true, mouth: 'grin' } },
  botez: { bg: '#ff8fa3', p: { skin: '#f2c8a6', hair: 'side', long: 'wavy', hairColor: '#2a1712', clothes: 'blazer', shirt: '#c8233a', mouth: 'grin', blush: true,
    extra: `<path d="M74 86 l4 -10 4 6 4 -6 4 10Z" fill="#ffd24d" ${S.replace('3"', '2"')}/>` } },
  cramling: { bg: '#bfe8a0', p: { skin: '#f6d3b5', hair: 'fringe', long: 'straight', hairColor: '#e9c76a', clothes: 'hoodie', shirt: '#f4f1ea', blush: true, mouth: 'grin',
    extra: `<path d="M32 22 q-8 -10 -4 -16 q4 8 10 10Z M68 22 q8 -10 4 -16 q-4 8 -10 10Z" fill="#fff6e0" ${S.replace('3"', '2.4"')}/><ellipse cx="22" cy="34" rx="8" ry="4.5" transform="rotate(-25 22 34)" fill="#fff" ${S.replace('3"', '2.4"')}/><ellipse cx="78" cy="34" rx="8" ry="4.5" transform="rotate(25 78 34)" fill="#fff" ${S.replace('3"', '2.4"')}/><circle cx="34" cy="92" r="4" fill="#1d1726"/><circle cx="62" cy="98" r="3.4" fill="#1d1726"/><circle cx="72" cy="88" r="2.6" fill="#1d1726"/>` } },
  rudolf: { bg: '#a5b4ff', p: { skin: '#f2cbab', hair: 'side', long: 'straight', hairColor: '#4a2a1c', clothes: 'blazer', shirt: '#2b3a67', mouth: 'smile', blush: true } },
  rosen: { bg: '#9ee0c8', p: { skin: '#f1c9a5', hair: 'short', hairColor: '#6b4a30', clothes: 'hoodie', shirt: '#4b6cb7', mouth: 'o', brows: 2.6 } },
  lasker: { bg: '#d8c7a0', p: { skin: '#efc6a0', hair: 'receding', hairColor: '#3a2a20', clothes: 'suit', shirt: '#2a2a33', tie: '#5a2a2a', mustache: true, mouth: 'flat',
    extra: `<path d="M57 63 l13 3" stroke="#6b4a2a" stroke-width="3.6" stroke-linecap="round"/><circle cx="71.5" cy="66.3" r="1.7" fill="#ff7a3a"/>` } },
  capablanca: { bg: '#9fd3ff', p: { skin: '#e2b48c', hair: 'slick', hairColor: '#15100e', clothes: 'suit', shirt: '#26324a', tie: '#c8323a', mouth: 'smile' } },
  alekhine: { bg: '#ffb3a7', p: { skin: '#f0c9a4', hair: 'side', hairColor: '#8a6a45', clothes: 'suit', shirt: '#3a3a44', tie: '#2a4a7a', mouth: 'flat', brows: 2.4 } },
  botvinnik: { bg: '#c3d6a6', p: { skin: '#eec29c', hair: 'receding', hairColor: '#3a2a20', clothes: 'suit', shirt: '#3a3f4c', tie: '#7b2331', glasses: true, mouth: 'flat' } },
  tal: { bg: '#c9a7ff', p: { skin: '#eec29c', hair: 'side', hairColor: '#1d1512', clothes: 'open', shirt: '#2b2d42', brows: 3.6, mouth: 'smirk' } },
  karpov: { bg: '#a8e0d0', p: { skin: '#f0c9a4', hair: 'side', hairColor: '#6b4a30', clothes: 'suit', shirt: '#4a4e5c', tie: '#2a2a33', brows: 2.4, mouth: 'flat' } },
  kramnik: { bg: '#b8c4ff', p: { skin: '#f1c9a5', hair: 'short', hairColor: '#7a5a3a', clothes: 'suit', shirt: '#2d3142', tie: '#3a6a9a', mouth: 'smile' } },
  menchik: { bg: '#e6c9a0', p: { skin: '#f2cbab', hair: 'fringe', long: 'straight', hairColor: '#3a2a20', clothes: 'blazer', shirt: '#3b4a5a', mouth: 'smile' } },
  gaprindashvili: { bg: '#ffd0a0', p: { skin: '#efc29c', hair: 'curly', hairColor: '#2a1d17', clothes: 'blazer', shirt: '#a8323a', mouth: 'grin', blush: true } },
  chiburdanidze: { bg: '#b0e0ff', p: { skin: '#efc6a0', hair: 'fringe', long: 'straight', hairColor: '#1b1414', clothes: 'blazer', shirt: '#2f5f8a', mouth: 'smile' } },
  humpy: { bg: '#ffc9de', p: { skin: '#b07a52', hair: 'side', long: 'straight', hairColor: '#16100e', clothes: 'blazer', shirt: '#6b2f8a', mouth: 'smile', blush: true } },
  hou: { bg: '#ffe08a', p: { skin: '#f0cfa8', hair: 'fringe', long: 'straight', hairColor: '#16100e', clothes: 'blazer', shirt: '#c8233a', mouth: 'grin', blush: true } },
  finegold: { bg: '#ffe08a', p: { skin: '#f0c6a0', hair: 'receding', hairColor: '#6d6a66', clothes: 'suit', shirt: '#33384a', tie: '#2f7a4a', glasses: true, mouth: 'smirk' } },
  steinitz: { bg: '#d9c9a3', p: { skin: '#efc6a0', hair: 'receding', hairColor: '#8a5a3a', clothes: 'suit', shirt: '#2a2a33', tie: '#2a2a33', mouth: 'flat', extra: BIG_BEARD('#8a5a3a') } },
  euwe: { bg: '#ffcc80', p: { skin: '#f2cbab', hair: 'receding', hairColor: '#3a2a20', clothes: 'suit', shirt: '#3b4a5a', tie: '#e07a1f', glasses: true, mouth: 'smile' } },
  smyslov: { bg: '#c5b3e6', p: { skin: '#f1c9a5', hair: 'side', hairColor: '#b5652e', clothes: 'suit', shirt: '#2d3142', tie: '#7b2331', glasses: true, mouth: 'smile' } },
  petrosian: { bg: '#a7c4a0', p: { skin: '#e8b98f', hair: 'receding', hairColor: '#1d1512', clothes: 'suit', shirt: '#3a3f4c', tie: '#2a2a33', brows: 3.4, mouth: 'flat' } },
  spassky: { bg: '#9cc9e8', p: { skin: '#f0c9a4', hair: 'side', hairColor: '#6b4a30', clothes: 'suit', shirt: '#2a3550', tie: '#a8323a', mouth: 'smile' } },
  anand: { bg: '#ffd27f', p: { skin: '#b07a52', hair: 'curly', hairColor: '#1b1414', clothes: 'suit', shirt: '#26324a', tie: '#3a6a9a', glasses: true, mouth: 'grin' } },
  ding: { bg: '#ff9f9f', p: { skin: '#f0cfa8', hair: 'fringe', hairColor: '#16100e', clothes: 'suit', shirt: '#2d3142', tie: '#c8323a', glasses: true, mouth: 'flat' } },
  gukesh: { bg: '#8fd3fe', p: { skin: '#a8714a', hair: 'short', hairColor: '#16100e', clothes: 'blazer', shirt: '#1f3a68', mouth: 'smile', blush: true } },
  morphy: { bg: '#e8d5b5', p: { skin: '#f2cbab', hair: 'side', hairColor: '#2a1d17', clothes: 'suit', shirt: '#2a2a33', tie: '#16161c', mustache: true, mouth: 'smirk' } },
  ivanchuk: { bg: '#ffe066', p: { skin: '#f0c6a0', hair: 'curly', hairColor: '#8a8580', clothes: 'suit', shirt: '#3a3f4c', tie: '#2a4a7a', brows: 3, mouth: 'o' } },
};

/** Avatar markup for a bot or legend id. size via CSS (.av). */
export function avatar(id, cls = '') {
  const b = BOT_AV[id];
  const l = LEGEND_AV[id];
  const bg = (b || l)?.bg || '#ccc';
  const body = b ? b.svg() : l ? person(l.p) : '';
  return `<span class="av ${cls}" style="--av:${bg}"><svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg></span>`;
}

/** The player's own badge: a pawn silhouette. */
export const youAvatar = (cls = '') => `<span class="av you ${cls}" style="--av:#ffe9a8"><svg viewBox="0 0 100 100" aria-hidden="true">${PIECES.pawn('#fffaf0')}${eyes(50)}${mouth(60)}${blush(57)}<path d="M28 42 Q50 30 72 42 L72 46 Q50 36 28 46Z" fill="#e2574c" ${S.replace('3"', '2.4"')}/></svg></span>`;
