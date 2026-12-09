// SQLite (built into Node 22+, run with --experimental-sqlite on 22.x). One file, WAL mode.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { env, now, cleanName } from './util.js';

const path = env.DB_PATH || 'data/chesster.db';
const BACKUPS = join(dirname(path), 'backups');
const KEEP_BACKUPS = 7; // one a day (plus one per restart that day), so a week back
mkdirSync(dirname(path), { recursive: true });
const existed = existsSync(path);
export const db = new DatabaseSync(path);

/** Snapshot the whole database to backups/chesster-YYYY-MM-DD.db and drop all but the newest KEEP_BACKUPS days. */
export function backup() {
  mkdirSync(BACKUPS, { recursive: true });
  const file = join(BACKUPS, `chesster-${new Date().toISOString().slice(0, 10)}.db`);
  rmSync(file, { force: true }); // VACUUM INTO won't overwrite; a restart later the same day replaces that day's copy
  db.prepare('VACUUM INTO ?').run(file);
  const days = readdirSync(BACKUPS).filter((f) => /^chesster-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
  for (const old of days.slice(0, -KEEP_BACKUPS)) rmSync(join(BACKUPS, old));
}
// every start is a deploy: copy the data before this version's migrations touch it, then once a day
if (existed) backup();
setInterval(backup, 864e5).unref();
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    email TEXT UNIQUE,
    google_sub TEXT UNIQUE,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    rating INTEGER NOT NULL DEFAULT 800,
    rd INTEGER NOT NULL DEFAULT 350,
    rated_at INTEGER,
    games INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    draws INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS login_tokens (hash TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS progress (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    updated INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY, white INTEGER, black INTEGER, white_name TEXT, black_name TEXT,
    tc TEXT, pgn TEXT, result TEXT, reason TEXT, rated INTEGER, created INTEGER,
    white_rating INTEGER, black_rating INTEGER
  );
  CREATE INDEX IF NOT EXISTS games_white ON games(white, created);
  CREATE INDEX IF NOT EXISTS games_black ON games(black, created);
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
`);

// databases from before Glicko: everyone starts with a fresh deviation
const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
if (!userCols.includes('rd')) db.exec('ALTER TABLE users ADD COLUMN rd INTEGER NOT NULL DEFAULT 350; ALTER TABLE users ADD COLUMN rated_at INTEGER;');
// ratings after each rated game, for the history chart (older games have none)
if (!db.prepare('PRAGMA table_info(games)').all().some((c) => c.name === 'white_rating')) db.exec('ALTER TABLE games ADD COLUMN white_rating INTEGER; ALTER TABLE games ADD COLUMN black_rating INTEGER;');
// the bot rating used to be read out of every progress blob on each leaderboard request; it now lives in
// columns filled when progress syncs. Older databases copy it over once, with the same sanity checks.
if (!userCols.includes('bot_rating')) {
  db.exec(`ALTER TABLE users ADD COLUMN bot_rating INTEGER; ALTER TABLE users ADD COLUMN bot_rd INTEGER;
    ALTER TABLE users ADD COLUMN bot_games INTEGER; ALTER TABLE users ADD COLUMN bot_at INTEGER;`);
  for (const row of db.prepare('SELECT user_id, data FROM progress').all()) {
    const bot = botStanding(JSON.parse(row.data).botRating);
    if (bot) db.prepare('UPDATE users SET bot_rating = ?, bot_rd = ?, bot_games = ?, bot_at = ? WHERE id = ?').run(...bot, row.user_id);
  }
}

// expired sessions / login links
setInterval(() => {
  const t = now();
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(t);
  db.prepare('DELETE FROM login_tokens WHERE expires < ?').run(t);
}, 3600_000).unref();

/** A display name nobody has yet, based on `want` (falls back to Player1234). */
export function freeName(want) {
  const base = cleanName(want).slice(0, 16) || 'Player';
  const taken = db.prepare('SELECT 1 FROM users WHERE name = ?');
  if (base.length >= 3 && !taken.get(base)) return base;
  for (;;) { const n = `${base.slice(0, 15)}${Math.floor(1000 + Math.random() * 9000)}`; if (!taken.get(n)) return n; }
}

export const PUBLIC_USER = 'id, name, rating, rd, games, wins, losses, draws, created';

/** Run fn inside one transaction: all of its writes land, or none do. */
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/**
 * The client's bot rating { r, rd, n, at } as [rating, rd, games, at], or null when it isn't sane.
 * It comes from synced progress, so it is not tamper-proof: these checks only keep junk off the board.
 */
export function botStanding(b) {
  if (!b || typeof b !== 'object') return null;
  const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
  if (!int(b.r, 100, 3500) || !int(b.rd, 30, 350) || !int(b.n, 1, 1e6)) return null;
  if (b.at != null && !int(b.at, 0, 8.64e15)) return null;
  return [b.r, b.rd, b.n, b.at ?? null];
}
