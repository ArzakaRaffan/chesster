// Glicko-1 (Glickman 1999), rated one game at a time like chess.com.
// Every rating carries a deviation (rd): high = not sure yet, so the rating moves faster.
const Q = Math.LN10 / 400;
export const RD_START = 350;
export const RD_MIN = 30;
export const PROVISIONAL = 110; // rd above this shows the rating with a "?"
export const DRIFT = (RD_START ** 2 - 50 ** 2) / 365; // rd^2 per idle day: a settled 50 drifts back to 350 in a year
const g = (rd) => 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI));

/** rd after `days` without a rated game. */
export const aged = (rd, days) => Math.min(RD_START, Math.sqrt(rd * rd + DRIFT * Math.max(0, days)));
/** rd today for a rating last played at `at` (ms, null = never). */
export const rdNow = (rd, at, t = Date.now()) => (at ? Math.round(aged(rd, (t - at) / 864e5)) : rd);

/** New { r, rd } after one game vs (r2, rd2). score: 1 win, 0.5 draw, 0 loss. */
export function rate({ r, rd }, r2, rd2, score) {
  const gj = g(rd2);
  const e = 1 / (1 + 10 ** (-gj * (r - r2) / 400));
  const d2 = 1 / (Q * Q * gj * gj * e * (1 - e));
  const inv = 1 / (rd * rd) + 1 / d2;
  return {
    r: Math.max(100, Math.round(r + (Q / inv) * gj * (score - e))),
    rd: Math.max(RD_MIN, Math.round(Math.sqrt(1 / inv))),
  };
}

export const HISTORY = 500; // rating points kept for the chart (synced with progress, so it stays small)
export const keepRecent = (points) => points.slice(-HISTORY);

/** "1234" or "1234?" while still provisional. */
export const shown = (r, rd) => `${r}${rd > PROVISIONAL ? '?' : ''}`;
