const path = require("path");
const Database = require("better-sqlite3");

const DB_PATH = path.join(__dirname, "doggle.db");
const db = new Database(DB_PATH);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS pairings (
    date TEXT PRIMARY KEY,
    image_url TEXT NOT NULL,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_name TEXT NOT NULL,
    date TEXT NOT NULL,
    guesses INTEGER NOT NULL,
    won INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_scores_date ON scores(date);
`);

module.exports = db;
