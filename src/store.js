// All progress lives in localStorage. No backend.
const KEY = 'chesster.v1';
const defaults = () => ({
  lang: typeof navigator !== 'undefined' && !/^(id|ms)\b/i.test(navigator.language || '') ? 'en' : 'id', // Indonesian/Malay browsers get ID, everyone else EN
  muted: false,
  puzzleRating: 600,
  puzzleRd: null,  // Glicko deviation, null until the first rated puzzle (see puzzles.js)
  puzzleAt: null,
  puzzleHistory: [], // [[time, rating], ...] for the chart
  solved: {},      // puzzleId -> true (solved first try) / false (failed)
  safety: {},      // safety position id -> true (safe move first try) / false
  openings: {},    // openingId -> true
  mates: {},       // drillId -> stars
  lessons: {},     // lessonId -> true
  crowns: {},      // botId -> 1 (won with help) / 2 (won clean)
  bestBot: 0,      // highest bot elo beaten
  botRating: null, // Glicko vs bots { r, rd, n, at }, no-help games only (see play.js)
  botHistory: [],  // [[time, rating], ...] for the chart
  lastBot: 'udin',
  games: 0,
  wins: 0,
  daily: null,
  climb: null,     // active roguelike run
  bestFloor: 0,
  current: null,   // unfinished free-play game { bot, color, assisted, pgn, fromArchive? }
  path: {},        // unitId -> { guided, passed, best }
  review: {},      // unitId -> { box, due } spaced review
  redo: {},        // puzzleId -> due date (missed puzzles come back)
  lineReview: {},  // openingLineId -> { box, due }
  middle: {},      // middlegame challenge id -> true
  rushBest: 0,
  dailyPz: null,   // daily puzzle { date, ok, streak, best }, see dailyPuzzle in puzzles.js
  onboarded: false,
  rivals: {},      // botId -> { w, d, l, streak, last: 'win'|'loss'|'draw' } (bots remember you)
  clips: [],       // newest first: front pages printed after your games (max 30), see paper.js
  clipNo: 0,       // edition counter for those front pages
  lastGame: null,  // last finished bot game for #/review/last (its engine analysis is cached by review.js)
  imported: null,  // any other game under review (online, pasted PGN) for #/review/pgn, see openReview in review.js
  mistakes: null,  // imported games and the slips found in them, see mistakes.js
  party: { cur: null, hb: null, tour: null, four: null, wins: {}, tourBest: 0 }, // see party.js: open variant game, Hand & Brain game, Variant Tour run, four-player game
  // settings
  theme: 'auto',   // 'auto' | 'light' | 'dark'
  boardTheme: 'koran',
  coords: true,
  dests: true,
  motion: 'full',  // 'full' | 'calm'
});
const PREFS = ['lang', 'muted', 'theme', 'boardTheme', 'coords', 'dests', 'motion', 'onboarded'];

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* corrupted -> start fresh */ }
export const store = { ...defaults(), ...saved };
// review analysis used to ride along inside the synced store (`an`); it now has its own device-only key
const dropAnalysis = (s) => { delete s.lastGame?.an; (s.clips || []).forEach((c) => delete c.an); };
dropAnalysis(store);
const listeners = [];
/** Called after every save (account sync uploads from here). */
export const onSave = (fn) => listeners.push(fn);
export const save = () => { localStorage.setItem(KEY, JSON.stringify(store)); listeners.forEach((fn) => fn()); };
/** Swap the whole store (progress pulled from the account). */
export const replaceStore = (data) => { for (const k of Object.keys(store)) delete store[k]; Object.assign(store, defaults(), data); dropAnalysis(store); localStorage.setItem(KEY, JSON.stringify(store)); };
/** Erase progress, keep settings. */
export const resetAll = () => { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(PREFS.map((k) => [k, store[k]])))); location.reload(); };
