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
    return;
  }
  setMessage("");
  const result = scoreGuess(currentGuess, answer);
  applyResultToRow(getRow(currentRow), currentGuess, result);

  if (currentGuess === answer) {
    gameOver = true;
    setMessage("🎉 You got it!");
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
    <h2>Today's Winners</h2>
    ${today.length === 0
      ? `<p class="empty">No winners yet today. Be the first!</p>`
      : `<ol>${today.map(s => `<li><span>${escapeHtml(s.player_name)}</span><span>${s.guesses} ${s.guesses === 1 ? "guess" : "guesses"}</span></li>`).join("")}</ol>`}
    <h2>All-Time</h2>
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
