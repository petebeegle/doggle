const WORD_LENGTH = 6;
const MAX_GUESSES = 5;

const boardEl = document.getElementById("board");
const messageEl = document.getElementById("message");
const dogEl = document.getElementById("dog");
const newDogBtn = document.getElementById("new-dog");
const keyboardEl = document.getElementById("keyboard");
const leaderboardEl = document.getElementById("leaderboard");
const dateLabelEl = document.getElementById("date-label");

let answer = "";
let currentDate = "";
let currentRow = 0;
let currentGuess = "";
let gameOver = false;
let submitted = false;
const keyStates = {};

function buildBoard() {
  boardEl.innerHTML = "";
  for (let r = 0; r < MAX_GUESSES; r++) {
    const row = document.createElement("div");
    row.className = "row";
    row.dataset.row = r;
    for (let c = 0; c < WORD_LENGTH; c++) {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.dataset.col = c;
      row.appendChild(tile);
    }
    boardEl.appendChild(row);
  }
}

const KB_LAYOUT = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L"],
  ["ENTER","Z","X","C","V","B","N","M","BACK"],
];

function buildKeyboard() {
  keyboardEl.innerHTML = "";
  for (const row of KB_LAYOUT) {
    const rowEl = document.createElement("div");
    rowEl.className = "kb-row";
    for (const key of row) {
      const btn = document.createElement("button");
      btn.className = "key" + (key === "ENTER" || key === "BACK" ? " wide" : "");
      btn.textContent = key === "BACK" ? "⌫" : key;
      btn.dataset.key = key;
      btn.addEventListener("click", () => handleKey(key));
      rowEl.appendChild(btn);
    }
    keyboardEl.appendChild(rowEl);
  }
}

function setMessage(text) {
  messageEl.textContent = text;
}

function getRow(r) {
  return boardEl.querySelector(`.row[data-row="${r}"]`);
}

function renderCurrentGuess() {
  const row = getRow(currentRow);
  if (!row) return;
  const tiles = row.querySelectorAll(".tile");
  tiles.forEach((tile, i) => {
    const ch = currentGuess[i] || "";
    tile.textContent = ch;
    tile.classList.toggle("filled", !!ch);
  });
}

function scoreGuess(guess, target) {
  const result = Array(WORD_LENGTH).fill("absent");
  const counts = {};
  for (const ch of target) counts[ch] = (counts[ch] || 0) + 1;
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guess[i] === target[i]) {
      result[i] = "correct";
      counts[guess[i]]--;
    }
  }
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === "correct") continue;
    const ch = guess[i];
    if (counts[ch] > 0) {
      result[i] = "present";
      counts[ch]--;
    }
  }
  return result;
}

function applyResultToRow(row, guess, result) {
  const tiles = row.querySelectorAll(".tile");
  tiles.forEach((tile, i) => tile.classList.add(result[i]));
  for (let i = 0; i < WORD_LENGTH; i++) {
    const ch = guess[i];
    const prev = keyStates[ch];
    const next = result[i];
    if (prev === "correct") continue;
    if (prev === "present" && next === "absent") continue;
    keyStates[ch] = next;
  }
  refreshKeyboard();
}

function refreshKeyboard() {
  keyboardEl.querySelectorAll(".key").forEach((btn) => {
    const k = btn.dataset.key;
    btn.classList.remove("correct", "present", "absent");
    if (keyStates[k]) btn.classList.add(keyStates[k]);
  });
}

async function submitScore(won) {
  if (submitted) return;
  submitted = true;
  let stored = localStorage.getItem("doggle_player_name") || "";
  let playerName = stored;
  if (!playerName) {
    playerName = (prompt("Name for the leaderboard?") || "").trim();
    if (!playerName) {
      submitted = false;
      return;
    }
    localStorage.setItem("doggle_player_name", playerName);
  }
  try {
    await fetch("/api/score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        player_name: playerName,
        date: currentDate,
        guesses: currentRow + (won ? 1 : 0),
        won,
      }),
    });
    await loadLeaderboard();
  } catch (err) {
    console.error(err);
  }
}

function submitGuess() {
  if (currentGuess.length !== WORD_LENGTH) {
    setMessage("Need 6 letters.");
    const row = getRow(currentRow);
    row.classList.remove("shake");
    void row.offsetWidth;
    row.classList.add("shake");
    return;
  }
  setMessage("");
  const result = scoreGuess(currentGuess, answer);
  applyResultToRow(getRow(currentRow), currentGuess, result);

  if (currentGuess === answer) {
    gameOver = true;
    setMessage("🎉 You got it!");
    launchDogFireworks();
    submitScore(true);
    return;
  }

  currentRow++;
  currentGuess = "";

  if (currentRow >= MAX_GUESSES) {
    gameOver = true;
    setMessage(`Out of guesses — the dog was ${answer}.`);
    submitScore(false);
  }
}

const DOG_EMOJI = ["🐶", "🐕", "🐩", "🦮", "🐕‍🦺", "🐾", "🌭"];

function launchDogFireworks() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.className = "fireworks";
  document.body.appendChild(layer);

  const W = window.innerWidth;
  const H = window.innerHeight;
  const launchSpeed = Math.min(H * 0.034, 30);
  const gravity = 0.4;
  const pieces = [];

  // spread: degrees of fan around `aim` (-90 = straight up); 360 = full ring
  function burst({ x, y, delay, count, aim, spread, speed, life }) {
    for (let i = 0; i < count; i++) {
      const el = document.createElement("span");
      el.textContent = DOG_EMOJI[Math.floor(Math.random() * DOG_EMOJI.length)];
      el.style.fontSize = `${22 + Math.random() * 30}px`;
      el.style.opacity = "0";
      layer.appendChild(el);
      const angle = (aim + (Math.random() - 0.5) * spread) * (Math.PI / 180);
      const v = speed * (0.45 + Math.random() * 0.55);
      pieces.push({
        el, x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        spin: (Math.random() - 0.5) * 12,
        rot: 0,
        born: delay + Math.random() * 250,
        life: life * (0.8 + Math.random() * 0.4),
      });
    }
  }

  // main launch from the bottom center, in three waves
  burst({ x: W / 2, y: H, delay: 0, count: 50, aim: -90, spread: 90, speed: launchSpeed, life: 4200 });
  burst({ x: W / 2, y: H, delay: 450, count: 40, aim: -90, spread: 130, speed: launchSpeed * 0.85, life: 4200 });
  burst({ x: W / 2, y: H, delay: 900, count: 40, aim: -90, spread: 160, speed: launchSpeed * 0.7, life: 4200 });
  // two ring bursts, upper left and upper right
  const ring = { y: H * 0.3, count: 36, aim: -90, spread: 360, speed: Math.min(H * 0.016, 14), life: 3600 };
  burst({ ...ring, x: W * 0.22, delay: 1100 });
  burst({ ...ring, x: W * 0.78, delay: 1500 });

  const start = performance.now();
  let last = start;
  let end = 0;
  for (const p of pieces) end = Math.max(end, p.born + p.life);

  function frame(now) {
    const age = now - start;
    const step = Math.min((now - last) / 16.67, 3);
    last = now;
    for (const p of pieces) {
      const t = age - p.born;
      if (t < 0) continue;
      p.vy += gravity * step;
      p.vx *= Math.pow(0.992, step);
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.rot += p.spin * step;
      p.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${p.rot}deg)`;
      p.el.style.opacity = String(Math.max(0, Math.min(1, (p.life - t) / 800)));
    }
    if (age < end) requestAnimationFrame(frame);
    else layer.remove();
  }
  requestAnimationFrame(frame);
}

function handleKey(key) {
  if (gameOver) return;
  if (key === "ENTER") { submitGuess(); return; }
  if (key === "BACK") {
    currentGuess = currentGuess.slice(0, -1);
    renderCurrentGuess();
    setMessage("");
    return;
  }
  if (/^[A-Z]$/.test(key) && currentGuess.length < WORD_LENGTH) {
    currentGuess += key;
    renderCurrentGuess();
  }
}

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Enter") handleKey("ENTER");
  else if (e.key === "Backspace") handleKey("BACK");
  else if (/^[a-zA-Z]$/.test(e.key)) handleKey(e.key.toUpperCase());
});

async function loadLeaderboard() {
  try {
    const res = await fetch(`/api/highscores?date=${currentDate}`);
    const data = await res.json();
    renderLeaderboard(data);
  } catch (err) {
    console.error(err);
  }
}

function renderLeaderboard(data) {
  if (!leaderboardEl) return;
  const today = data.today || [];
  const allTime = data.all_time || [];
  leaderboardEl.innerHTML = `
    <h2>Today's winners</h2>
    ${today.length === 0
      ? `<p class="empty">No winners yet today. Be the first!</p>`
      : `<ol>${today.map(s => `<li><span>${escapeHtml(s.player_name)}</span><span>${s.guesses} ${s.guesses === 1 ? "guess" : "guesses"}</span></li>`).join("")}</ol>`}
    <h2>All-time</h2>
    ${allTime.length === 0
      ? `<p class="empty">No scores yet.</p>`
      : `<ol>${allTime.map(s => `<li><span>${escapeHtml(s.player_name)}</span><span>${s.wins} wins · avg ${Number(s.avg_guesses).toFixed(1)}</span></li>`).join("")}</ol>`}
  `;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
}

async function loadToday() {
  try {
    const res = await fetch("/api/today");
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setMessage(err.error || "No puzzle available.");
      return;
    }
    const data = await res.json();
    answer = data.name.toUpperCase();
    currentDate = data.date;
    if (dateLabelEl) dateLabelEl.textContent = currentDate;
    dogEl.src = data.image_url;
  } catch (err) {
    setMessage("Couldn't reach the server.");
  }
}

async function init() {
  currentRow = 0;
  currentGuess = "";
  gameOver = false;
  submitted = false;
  for (const k of Object.keys(keyStates)) delete keyStates[k];
  buildBoard();
  buildKeyboard();
  refreshKeyboard();
  setMessage("");
  newDogBtn.hidden = true;
  await loadToday();
  await loadLeaderboard();
}

newDogBtn.addEventListener("click", () => {
  setMessage("Come back tomorrow for a new dog!");
});

init();
