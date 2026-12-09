// SQLite (built into Node 22+, run with --experimental-sqlite on 22.x). One file, WAL mode.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { env, now, cleanName } from './util.js';

const path = env.DB_PATH || 'data/chesster.db';
mkdirSync(dirname(path), { recursive: true });
export const db = new DatabaseSync(path);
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
`);

// databases from before Glicko: everyone starts with a fresh deviation
const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
if (!userCols.includes('rd')) db.exec('ALTER TABLE users ADD COLUMN rd INTEGER NOT NULL DEFAULT 350; ALTER TABLE users ADD COLUMN rated_at INTEGER;');
// ratings after each rated game, for the history chart (older games have none)
if (!db.prepare('PRAGMA table_info(games)').all().some((c) => c.name === 'white_rating')) db.exec('ALTER TABLE games ADD COLUMN white_rating INTEGER; ALTER TABLE games ADD COLUMN black_rating INTEGER;');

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
