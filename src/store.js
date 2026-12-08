// All progress lives in localStorage. No backend.
const KEY = 'chesster.v1';
const defaults = () => ({
  lang: 'id',
  muted: false,
  puzzleRating: 600,
  solved: {},      // puzzleId -> true (solved first try) / false (failed)
  openings: {},    // openingId -> true
  mates: {},       // drillId -> stars
  lessons: {},     // lessonId -> true
  crowns: {},      // botId -> 1 (won with help) / 2 (won clean)
  bestBot: 0,      // highest bot elo beaten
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
});

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* corrupted -> start fresh */ }
export const store = { ...defaults(), ...saved };
export const save = () => localStorage.setItem(KEY, JSON.stringify(store));
export const resetAll = () => { const { lang, muted } = store; localStorage.setItem(KEY, JSON.stringify({ lang, muted })); location.reload(); };
