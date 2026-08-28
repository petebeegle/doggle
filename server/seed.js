const db = require("./db");
const NAMES = require("./names");

const DAYS_TO_SEED = 60;

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

async function fetchDogImage() {
  const res = await fetch("https://dog.ceo/api/breeds/image/random");
  if (!res.ok) throw new Error(`dog.ceo returned ${res.status}`);
  const data = await res.json();
  return data.message;
}

function pickName(usedNames) {
  const pool = NAMES.filter((n) => !usedNames.has(n));
  const source = pool.length ? pool : NAMES;
  const name = source[Math.floor(Math.random() * source.length)];
  usedNames.add(name);
  return name;
}

async function seed() {
  const existing = db.prepare("SELECT date FROM pairings").all();
  const existingDates = new Set(existing.map((r) => r.date));
  const usedNames = new Set();

  const insert = db.prepare(
    "INSERT OR REPLACE INTO pairings (date, image_url, name) VALUES (?, ?, ?)"
  );

  const today = new Date();
  let added = 0;
  for (let i = 0; i < DAYS_TO_SEED; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const date = isoDate(d);
    if (existingDates.has(date)) continue;

    const image = await fetchDogImage();
    const name = pickName(usedNames);
    insert.run(date, image, name);
    added++;
    console.log(`seeded ${date} → ${name}`);
  }
  console.log(`Done. Added ${added} new pairings.`);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
