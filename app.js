const DATA_PATH = "data/players.json";
const MAX_WRONG_GUESSES = 6;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

const state = {
  players: [],
  score: 0,
  roundActive: false,
  hintUsed: false,
  currentAnswer: "",
  currentTeam: "",
  guessedLetters: new Set(),
  wrongGuesses: 0
};

const refs = {
  playBtn: document.getElementById("playBtn"),
  hintBtn: document.getElementById("hintBtn"),
  score: document.getElementById("score"),
  attempts: document.getElementById("attempts"),
  maskedWord: document.getElementById("maskedWord"),
  statusMessage: document.getElementById("statusMessage"),
  hintText: document.getElementById("hintText"),
  answerReveal: document.getElementById("answerReveal"),
  alphabetGrid: document.getElementById("alphabetGrid"),
  pitch: document.getElementById("pitch")
};

function sanitizeLetter(char) {
  return char.toUpperCase();
}

function isAlphabet(char) {
  return /^[A-Z]$/.test(char);
}

function resetPitchState() {
  refs.pitch.classList.remove("state-win", "state-loss");
  refs.pitch.classList.add("state-idle");
}

function setPitchState(status) {
  refs.pitch.classList.remove("state-idle", "state-win", "state-loss");
  refs.pitch.classList.add(status);
}

function createAlphabetButtons() {
  refs.alphabetGrid.innerHTML = "";
  ALPHABET.forEach((letter) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "letter-btn";
    button.textContent = letter;
    button.dataset.letter = letter;
    button.disabled = true;
    button.addEventListener("click", () => guessLetter(letter));
    refs.alphabetGrid.appendChild(button);
  });
}

function resetAlphabetButtons() {
  const allLetterButtons = refs.alphabetGrid.querySelectorAll(".letter-btn");
  allLetterButtons.forEach((button) => {
    button.classList.remove("used-good", "used-bad");
    button.disabled = false;
  });
}

function setKeyboardEnabled(enabled) {
  const allLetterButtons = refs.alphabetGrid.querySelectorAll(".letter-btn");
  allLetterButtons.forEach((button) => {
    const alreadyUsed = state.guessedLetters.has(button.dataset.letter);
    button.disabled = !enabled || alreadyUsed;
  });
}

function displayMaskedWord() {
  const output = [...state.currentAnswer]
    .map((char) => {
      const upperChar = sanitizeLetter(char);
      if (isAlphabet(upperChar)) {
        return state.guessedLetters.has(upperChar) ? upperChar : "_";
      }
      return char;
    })
    .join(" ");

  refs.maskedWord.textContent = output;
}

function hasSolvedAnswer() {
  return [...state.currentAnswer].every((char) => {
    const upperChar = sanitizeLetter(char);
    if (!isAlphabet(upperChar)) {
      return true;
    }
    return state.guessedLetters.has(upperChar);
  });
}

function updateScore(change) {
  state.score += change;
  refs.score.textContent = String(state.score);
}

function updateAttemptCount() {
  refs.attempts.textContent = String(MAX_WRONG_GUESSES - state.wrongGuesses);
}

function markUsedLetter(letter, isHit) {
  const btn = refs.alphabetGrid.querySelector(`[data-letter="${letter}"]`);
  if (!btn) {
    return;
  }
  btn.disabled = true;
  btn.classList.add(isHit ? "used-good" : "used-bad");
}

function endRoundWithWin() {
  state.roundActive = false;
  setKeyboardEnabled(false);
  refs.hintBtn.disabled = true;
  setPitchState("state-win");
  updateScore(100);
  refs.statusMessage.textContent = "Great shot! The ball misses the wickets. You got it right (+100).";
  refs.answerReveal.classList.add("hidden");
  refs.playBtn.textContent = "Next Round";
}

function endRoundWithLoss() {
  state.roundActive = false;
  setKeyboardEnabled(false);
  refs.hintBtn.disabled = true;
  setPitchState("state-loss");
  updateScore(-20);
  refs.statusMessage.textContent = "Bowled! Wickets are broken. Round lost (-20).";
  refs.answerReveal.textContent = `Answer: ${state.currentAnswer}`;
  refs.answerReveal.classList.remove("hidden");
  refs.playBtn.textContent = "Next Round";
}

function guessLetter(rawLetter) {
  if (!state.roundActive) {
    return;
  }

  const letter = sanitizeLetter(rawLetter);
  if (!isAlphabet(letter) || state.guessedLetters.has(letter)) {
    return;
  }

  state.guessedLetters.add(letter);
  const isHit = state.currentAnswer.toUpperCase().includes(letter);

  markUsedLetter(letter, isHit);
  if (!isHit) {
    state.wrongGuesses += 1;
    updateAttemptCount();
  }

  displayMaskedWord();

  if (hasSolvedAnswer()) {
    endRoundWithWin();
    return;
  }

  if (state.wrongGuesses >= MAX_WRONG_GUESSES) {
    endRoundWithLoss();
  }
}

function startRound() {
  if (!state.players.length) {
    refs.statusMessage.textContent = "Could not load player data. Please refresh.";
    return;
  }

  const pick = state.players[Math.floor(Math.random() * state.players.length)];
  state.currentAnswer = pick.playerName;
  state.currentTeam = pick.teamName;
  state.guessedLetters = new Set();
  state.wrongGuesses = 0;
  state.hintUsed = false;
  state.roundActive = true;

  resetPitchState();
  resetAlphabetButtons();
  setKeyboardEnabled(true);
  updateAttemptCount();
  displayMaskedWord();

  refs.statusMessage.textContent = "Round started. Guess the IPL player name!";
  refs.hintText.classList.add("hidden");
  refs.hintText.textContent = "Hint: ";
  refs.answerReveal.classList.add("hidden");
  refs.answerReveal.textContent = "";
  refs.hintBtn.disabled = false;
  refs.playBtn.textContent = "Restart Round";
}

function useHint() {
  if (!state.roundActive || state.hintUsed) {
    return;
  }
  state.hintUsed = true;
  refs.hintText.textContent = `Hint: Team - ${state.currentTeam}`;
  refs.hintText.classList.remove("hidden");
  refs.hintBtn.disabled = true;
}

async function loadData() {
  try {
    const response = await fetch(DATA_PATH);
    if (!response.ok) {
      throw new Error("Network error while loading player list.");
    }
    const rawData = await response.json();
    state.players = rawData.filter((item) => item.playerName && item.teamName);
    if (!state.players.length) {
      throw new Error("No usable player names found.");
    }
  } catch (error) {
    refs.statusMessage.textContent = "Unable to load IPL player data.";
    refs.playBtn.disabled = true;
    refs.hintBtn.disabled = true;
    console.error(error);
  }
}

function setupKeyboard() {
  document.addEventListener("keydown", (event) => {
    const letter = sanitizeLetter(event.key);
    if (!isAlphabet(letter)) {
      return;
    }
    guessLetter(letter);
  });
}

async function init() {
  createAlphabetButtons();
  refs.playBtn.addEventListener("click", startRound);
  refs.hintBtn.addEventListener("click", useHint);
  setupKeyboard();
  await loadData();
  resetPitchState();
  refs.score.textContent = String(state.score);
  updateAttemptCount();
}

init();
