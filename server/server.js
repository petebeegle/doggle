const path = require("path");
const express = require("express");
const db = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const STATIC_DIR = path.join(__dirname, "..");
app.use(express.static(STATIC_DIR));

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

app.get("/api/today", (req, res) => {
  const date = todayIso();
  const row = db
    .prepare("SELECT date, image_url, name FROM pairings WHERE date = ?")
    .get(date);
  if (!row) {
    return res.status(404).json({ error: "No pairing seeded for today. Run npm run seed." });
  }
  res.json({ date: row.date, image_url: row.image_url, name: row.name });
});

app.post("/api/score", (req, res) => {
  const { player_name, date, guesses, won } = req.body || {};
  if (
    typeof player_name !== "string" ||
    !player_name.trim() ||
    typeof date !== "string" ||
    typeof guesses !== "number" ||
    typeof won !== "boolean"
  ) {
    return res.status(400).json({ error: "Invalid payload" });
  }
  const trimmed = player_name.trim().slice(0, 24);
  const result = db
    .prepare(
      "INSERT INTO scores (player_name, date, guesses, won) VALUES (?, ?, ?, ?)"
    )
    .run(trimmed, date, guesses, won ? 1 : 0);
  res.json({ ok: true, id: result.lastInsertRowid });
});

app.get("/api/highscores", (req, res) => {
  const date = req.query.date || todayIso();
  const today = db
    .prepare(
      `SELECT player_name, guesses, won, created_at
       FROM scores
       WHERE date = ? AND won = 1
       ORDER BY guesses ASC, created_at ASC
       LIMIT 10`
    )
    .all(date);
  const allTime = db
    .prepare(
      `SELECT player_name, COUNT(*) AS wins, AVG(guesses) AS avg_guesses
       FROM scores
       WHERE won = 1
       GROUP BY player_name
       ORDER BY wins DESC, avg_guesses ASC
       LIMIT 10`
    )
    .all();
  res.json({ date, today, all_time: allTime });
});

app.listen(PORT, () => {
  console.log(`Doggle server on http://localhost:${PORT}`);
});
