// All progress lives in localStorage. No backend.
const KEY = 'chesster.v1';
const defaults = () => ({
  puzzleRating: 600,
  solved: {},      // puzzleId -> true (solved first try) / false (failed)
  openings: {},    // openingId -> true
  mates: {},       // drillId -> true
  bestBot: 0,      // highest bot elo beaten
  games: 0,
  wins: 0,
  climb: null,     // active roguelike run
  bestFloor: 0,
  current: null,   // unfinished free-play game { elo, color, pgn }
});

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* corrupted -> start fresh */ }
export const store = { ...defaults(), ...saved };
export const save = () => localStorage.setItem(KEY, JSON.stringify(store));
export const resetAll = () => { localStorage.removeItem(KEY); location.reload(); };
