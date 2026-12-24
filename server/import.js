// Recent public games of a Lichess or Chess.com player, for the mistake finder (src/mistakes.js).
// The browser cannot ask those sites itself (connect-src 'self'), and both want one request at a time.
import { HttpError, ipOf, limited, now, send } from './util.js';

const MAX_GAMES = 20;
const MONTHS = 3;            // Chess.com archives are monthly: how far back to look for MAX_GAMES
const KEEP = 10 * 60_000;    // the same player again within this time gets the same answer
const KEEP_PLAYERS = 200;
const QUEUE = 10;
const PLAYER = /^[\w-]{2,30}$/;

async function ask(url, accept) {
  let r;
  try {
    r = await fetch(url, { headers: { Accept: accept, 'User-Agent': 'Chesster' }, signal: AbortSignal.timeout(15_000) });
  } catch { throw new HttpError(503, 'site_down'); }
  if (r.status === 404) throw new HttpError(404, 'no_player');
  if (r.status === 429) throw new HttpError(503, 'site_busy');
  if (!r.ok) throw new HttpError(503, 'site_down');
  return r.text();
}

const side = (white, black, player) => (white.name.toLowerCase() === player.toLowerCase() ? ['white', black] : ['black', white]);

/** One line of the Lichess export -> { pgn, color, opp, elo, speed, at, url }. Null for variants and games without moves. */
export function fromLichess(g, player) {
  if (g.variant !== 'standard' || !g.moves) return null;
  const who = (p) => ({ name: p.user?.name || (p.aiLevel ? `Stockfish ${p.aiLevel}` : 'Anonymous'), elo: p.rating ?? '' });
  const [color, opp] = side(who(g.players.white), who(g.players.black), player);
  return { pgn: g.moves, color, opp: opp.name, elo: opp.elo, speed: g.speed, at: g.createdAt, url: `https://lichess.org/${g.id}` };
}

/** One game of a Chess.com archive, same shape. A game set up from a custom position is no use here either. */
export function fromChesscom(g, player) {
  if (g.rules !== 'chess' || !g.pgn || g.pgn.includes('[SetUp ')) return null;
  const who = (p) => ({ name: p.username, elo: p.rating });
  const [color, opp] = side(who(g.white), who(g.black), player);
  return { pgn: g.pgn, color, opp: opp.name, elo: opp.elo, speed: g.time_class, at: g.end_time * 1000, url: g.url };
}

const SITES = {
  async lichess(player) {
    const speeds = 'ultraBullet,bullet,blitz,rapid,classical,correspondence';
    const text = await ask(`https://lichess.org/api/games/user/${player}?max=${MAX_GAMES}&perfType=${speeds}`, 'application/x-ndjson');
    return text.split('\n').filter(Boolean).map((line) => fromLichess(JSON.parse(line), player)).filter(Boolean);
  },
  async chesscom(player) {
    const base = `https://api.chess.com/pub/player/${player.toLowerCase()}/games`;
    const { archives } = JSON.parse(await ask(`${base}/archives`, 'application/json'));
    const months = archives.map((url) => url.match(/\d{4}\/\d{2}$/)[0]).slice(-MONTHS).reverse();
    const games = [];
    for (const month of months) {
      if (games.length >= MAX_GAMES) break;
      const batch = JSON.parse(await ask(`${base}/${month}`, 'application/json')).games;
      games.push(...batch.reverse().map((g) => fromChesscom(g, player)).filter(Boolean)); // oldest first in the file
    }
    return games.slice(0, MAX_GAMES);
  },
};

const cache = new Map(); // "site:player" -> { games, until }
let line = Promise.resolve(), waiting = 0;

export async function importRoutes(req, res, url) {
  if (url.pathname !== '/api/import' || req.method !== 'GET') return false;
  const site = url.searchParams.get('site'), player = url.searchParams.get('player') || '';
  if (!Object.hasOwn(SITES, site) || !PLAYER.test(player)) throw new HttpError(400, 'bad_player');
  const key = `${site}:${player.toLowerCase()}`;
  let hit = cache.get(key);
  if (!hit || hit.until < now()) {
    if (limited(`import:${ipOf(req)}`, 10, 10 * 60_000)) throw new HttpError(429, 'slow_down');
    if (waiting >= QUEUE) throw new HttpError(503, 'site_busy');
    waiting++;
    const job = line.then(() => SITES[site](player)).finally(() => { waiting--; });
    line = job.catch(() => {});
    hit = { games: await job, until: now() + KEEP };
    cache.delete(key);
    cache.set(key, hit);
    if (cache.size > KEEP_PLAYERS) cache.delete(cache.keys().next().value);
  }
  send(res, 200, { games: hit.games });
  return true;
}
