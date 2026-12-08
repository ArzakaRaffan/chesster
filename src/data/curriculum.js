// The learning path (see docs/KURIKULUM.md for the why). Each unit: learn (worked example) -> guided practice -> exam.
// task.type: 'puzzles' (theme exam, 8/10), 'drills' (mate drills to N stars), 'lines' (opening lines memorised perfectly), 'middle' (middlegame challenges solved)
export const STAGES = [
  { n: 1, name: { id: 'Fondasi', en: 'Foundations' }, range: '400 → 600', motto: { id: 'Berhenti kehilangan bidak gratis.', en: 'Stop giving away free pieces.' } },
  { n: 2, name: { id: 'Taktik', en: 'Tactics' }, range: '600 → 850', motto: { id: 'Menang bidak pakai pola.', en: 'Win material with patterns.' } },
  { n: 3, name: { id: 'Rencana', en: 'Planning' }, range: '850 → 1000+', motto: { id: 'Tahu harus ngapain kalau nggak ada taktik.', en: 'Know what to do when there is no tactic.' } },
];

export const UNITS = [
  { id: 'u1', stage: 1, lesson: 'hanging', task: { type: 'puzzles', theme: 'hangingPiece' },
    title: { id: 'Bidak menggantung', en: 'Hanging pieces' }, goal: { id: 'Menemukan bidak yang nggak dijaga, punya lawan maupun punyamu.', en: 'Spot undefended pieces, theirs and yours.' } },
  { id: 'u2', stage: 1, lesson: 'cct', task: { type: 'puzzles', theme: 'mix', easy: 250 },
    title: { id: 'Skak · Makan · Ancaman', en: 'Checks · Captures · Threats' }, goal: { id: 'Memeriksa tiga hal ini sebelum melangkah.', en: 'Run this check before every move.' } },
  { id: 'u3', stage: 1, lesson: 'mates', task: { type: 'puzzles', theme: 'mateIn1' },
    title: { id: 'Mat 1 langkah', en: 'Mate in 1' }, goal: { id: 'Melihat skakmat langsung.', en: 'See checkmate in one.' } },
  { id: 'u4', stage: 1, lesson: 'basicmate', task: { type: 'drills', ids: ['kq', 'rr'], stars: 2 },
    title: { id: 'Mat dasar', en: 'Basic mates' }, goal: { id: 'Mematikan raja sendirian pakai ratu atau dua benteng.', en: 'Mate a lone king with a queen or two rooks.' } },
  { id: 'u5', stage: 1, lesson: 'opening', task: { type: 'lines', ids: ['italian', 'scholar', 'london', 'italian-black', 'qgd', 'scandi'], need: 2 },
    title: { id: 'Prinsip pembukaan', en: 'Opening principles' }, goal: { id: 'Keluarkan bidak, kuasai tengah, rokade. Dan nangkal Scholar\'s Mate.', en: "Develop, take the center, castle. And stop Scholar's Mate." } },
  { id: 'u6', stage: 2, lesson: 'fork', task: { type: 'puzzles', theme: 'fork' },
    title: { id: 'Garpu', en: 'Forks' }, goal: { id: 'Menyerang dua sasaran sekaligus.', en: 'Attack two targets at once.' } },
  { id: 'u7', stage: 2, lesson: 'pin', task: { type: 'puzzles', theme: 'pin', also: 'skewer' },
    title: { id: 'Pin & tusuk sate', en: 'Pins & skewers' }, goal: { id: 'Mengunci bidak dan menyerang lewat garis.', en: 'Freeze pieces and attack through lines.' } },
  { id: 'u8', stage: 2, lesson: 'discovered', task: { type: 'puzzles', theme: 'discoveredAttack' },
    title: { id: 'Serangan tersingkap', en: 'Discovered attacks' }, goal: { id: 'Membuka garis serang dengan menggeser bidak.', en: 'Unleash a line by moving the piece in front.' } },
  { id: 'u9', stage: 2, lesson: 'mates', task: { type: 'puzzles', theme: 'backRankMate' },
    title: { id: 'Mat baris belakang', en: 'Back-rank mates' }, goal: { id: 'Memanfaatkan raja yang terkurung pionnya sendiri.', en: 'Punish a king boxed in by its own pawns.' } },
  { id: 'u10', stage: 2, lesson: 'mates', task: { type: 'puzzles', theme: 'mateIn2' },
    title: { id: 'Mat 2 langkah', en: 'Mate in 2' }, goal: { id: 'Menghitung dua langkah paksa ke depan.', en: 'Calculate two forcing moves ahead.' } },
  { id: 'u11', stage: 3, lesson: 'opening', task: { type: 'lines', ids: null, need: 3, deep: true },
    title: { id: 'Repertoar pembukaan', en: 'Opening repertoire' }, goal: { id: 'Main 1 pembukaan putih + 1 pertahanan hitam, lengkap dengan variasi dan jebakannya.', en: 'Play one White opening and one Black defence, with sidelines and traps.' } },
  { id: 'u12', stage: 3, lesson: 'position', task: { type: 'middle', need: 4 },
    title: { id: 'Rencana di middlegame', en: 'Middlegame plans' }, goal: { id: 'Mengenali struktur dan memilih rencana: serang raja, pion lemah, lajur terbuka.', en: 'Read the structure and pick a plan: king attack, weak pawns, open files.' } },
  { id: 'u13', stage: 3, lesson: 'endgame', task: { type: 'puzzles', theme: 'endgame', drill: 'kr' },
    title: { id: 'Akhir permainan', en: 'Endgames' }, goal: { id: 'Raja aktif, pion lolos, mat benteng.', en: 'Active king, passed pawns, rook mate.' } },
];

export const EXAM = { size: 10, pass: 8, mixed: 3 };
export const GUIDED = { size: 5, shown: 2 }; // first `shown` puzzles reveal the piece to move (worked example), then fade
export const REVIEW_DAYS = [1, 3, 7, 14, 30];  // expanding spacing (Cepeda et al. 2008)
