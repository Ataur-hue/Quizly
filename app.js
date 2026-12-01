const topics = [
  { id: "science", name: "Science", description: "Big ideas, little atoms", icon: "⚛", color: "#b9a8ff", bg: "rgba(156,131,255,.13)" },
  { id: "history", name: "History", description: "The past, unpacked", icon: "⌛", color: "#f0bf88", bg: "rgba(240,191,136,.12)" },
  { id: "geography", name: "Geography", description: "A world of wonder", icon: "🌎", color: "#80dfc5", bg: "rgba(115,229,193,.11)" },
  { id: "technology", name: "Technology", description: "How the future works", icon: "⌘", color: "#8ed5ff", bg: "rgba(105,195,255,.12)" },
  { id: "nature", name: "Nature", description: "Wild things, explained", icon: "❋", color: "#a6df9e", bg: "rgba(133,220,123,.12)" },
  { id: "arts", name: "Arts & culture", description: "Stories worth knowing", icon: "✿", color: "#f3a5d6", bg: "rgba(243,165,214,.12)" }
];

const difficultyNames = { easy: "Easy breezy", medium: "In the zone", hard: "Brainiac" };
const questionLimit = 5;
const secondsPerQuestion = 20;
const $ = (selector) => document.querySelector(selector);
const appState = {
  topic: "science",
  difficulty: "easy",
  questions: [],
  questionIndex: 0,
  score: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  lifelines: { fifty: true, hint: true, skip: true },
  timer: null,
  timeLeft: secondsPerQuestion,
  locked: false,
  generating: false,
  soundOn: true
};

const sounds = {
  context: null,
  play(frequency, duration = 0.12, type = "sine") {
    if (!appState.soundOn) return;
    try {
      this.context = this.context || new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.06, this.context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(this.context.destination);
      oscillator.start();
      oscillator.stop(this.context.currentTime + duration);
    } catch (error) {
      console.warn("Sound effects are unavailable in this browser.", error);
    }
  }
};

function renderTopics() {
  $("#topic-grid").innerHTML = topics.map((topic) => `
    <button class="topic-card${topic.id === appState.topic ? " is-selected" : ""}" type="button" data-topic="${topic.id}" aria-pressed="${topic.id === appState.topic}" style="--topic-color:${topic.color};--topic-bg:${topic.bg}">
      <span class="topic-emoji">${topic.icon}</span>
      <span class="topic-details"><strong>${topic.name}</strong><small>${topic.description}</small></span>
      <span class="topic-check" aria-hidden="true">✓</span>
    </button>`).join("");
}

function setGenerationStatus(message, isError = false) {
  ["#generation-status", "#results-generation-status"].forEach((selector) => {
    const status = $(selector);
    status.textContent = message;
    status.classList.toggle("is-hidden", !message);
    status.classList.toggle("is-error", isError);
  });
}

function setGenerating(isGenerating) {
  appState.generating = isGenerating;
  $("#start-button").disabled = isGenerating;
  $("#play-again-button").disabled = isGenerating;
  document.querySelectorAll(".topic-card, .difficulty-option").forEach((button) => {
    button.disabled = isGenerating;
  });
  $("#start-button").querySelector("span:first-child").textContent = isGenerating ? "Nova’s thinking…" : "Let’s play";
  $("#play-again-button").querySelector("span:first-child").textContent = isGenerating ? "Nova’s thinking…" : "Play again";
}

function validateQuestions(questions) {
  if (!Array.isArray(questions) || questions.length !== questionLimit) {
    throw new Error("Nova couldn’t create a complete round. Please try again.");
  }
  const valid = questions.every((question) =>
    question &&
    typeof question.question === "string" &&
    question.question.trim().length > 0 &&
    Array.isArray(question.choices) &&
    question.choices.length === 4 &&
    question.choices.every((choice) => typeof choice === "string" && choice.trim().length > 0) &&
    Number.isInteger(question.answer) &&
    question.answer >= 0 &&
    question.answer < 4 &&
    typeof question.hint === "string" &&
    typeof question.explanation === "string"
  );
  if (!valid) throw new Error("Nova returned an invalid question set. Please try again.");
  return questions;
}

async function startRound() {
  if (appState.generating) return;
  setGenerating(true);
  setGenerationStatus("Nova is creating five fresh questions for your round…");
  try {
    const response = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: appState.topic, difficulty: appState.difficulty })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.error || "Nova couldn’t create your questions. Please try again.");
    }

    appState.questions = validateQuestions(payload.questions);
    appState.questionIndex = 0;
    appState.score = 0;
    appState.correct = 0;
    appState.streak = 0;
    appState.bestStreak = 0;
    appState.lifelines = { fifty: true, hint: true, skip: true };
    appState.locked = false;
    $("#score-value").textContent = "0";
    const topic = topics.find((item) => item.id === appState.topic);
    $("#game-topic-icon").textContent = topic.icon;
    $("#game-topic-name").textContent = topic.name;
    $("#game-difficulty").textContent = difficultyNames[appState.difficulty];
    setGenerationStatus("");
    updateLifelineButtons();
    showView("game-view");
    renderQuestion();
  } catch (error) {
    console.error("Question generation failed:", error);
    setGenerationStatus(error.message || "Could not reach Nova. Check your connection and try again.", true);
  } finally {
    setGenerating(false);
  }
}

function showView(viewId) {
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("is-hidden", view.id !== viewId));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderQuestion() {
  clearInterval(appState.timer);
  const question = appState.questions[appState.questionIndex];
  if (!question) return finishRound();
  appState.locked = false;
  appState.timeLeft = secondsPerQuestion;
  const topic = topics.find((item) => item.id === appState.topic);
  $("#question-number").textContent = String(appState.questionIndex + 1).padStart(2, "0");
  $("#question-total").textContent = String(appState.questions.length).padStart(2, "0");
  $("#question-topic").textContent = topic.name.toUpperCase();
  $("#question-text").textContent = question.question;
  $("#question-subtitle").textContent = "Choose the answer that feels right.";
  $("#progress-fill").style.width = `${(appState.questionIndex / appState.questions.length) * 100}%`;
  $("#answer-list").innerHTML = question.choices.map((choice, index) => `
    <button class="answer-option" type="button" data-answer="${index}" aria-label="Answer ${index + 1}: ${choice}">
      <span class="answer-letter">${String.fromCharCode(65 + index)}</span><span class="answer-copy">${choice}</span>
    </button>`).join("");
  $("#feedback-message").className = "feedback-message is-hidden";
  $("#feedback-message").textContent = "";
  $("#lifeline-feedback").className = "lifeline-feedback is-hidden";
  $("#lifeline-feedback").textContent = "";
  $("#streak-note").innerHTML = appState.streak >= 2 ? `✦ ${appState.streak} in a row!` : "You’ve got this <span class=\"footer-heart\">♥</span>";
  $("#game-host-message").textContent = appState.streak >= 2 ? "Look at that streak! Keep trusting yourself." : "Trust your first instinct. It’s usually a good one.";
  $("#timer").classList.remove("is-urgent");
  $("#timer-value").textContent = String(appState.timeLeft);
  updateLifelineButtons();
  appState.timer = setInterval(() => {
    if (appState.locked) return;
    appState.timeLeft -= 1;
    $("#timer-value").textContent = String(appState.timeLeft);
    $("#timer").classList.toggle("is-urgent", appState.timeLeft <= 5);
    if (appState.timeLeft <= 0) answerQuestion(null);
  }, 1000);
}

function answerQuestion(answerIndex) {
  if (appState.locked) return;
  appState.locked = true;
  clearInterval(appState.timer);
  const question = appState.questions[appState.questionIndex];
  const isCorrect = answerIndex === question.answer;
  document.querySelectorAll(".answer-option").forEach((button) => {
    const index = Number(button.dataset.answer);
    button.disabled = true;
    if (index === question.answer) button.classList.add("is-correct");
    if (answerIndex === index && !isCorrect) button.classList.add("is-wrong");
  });
  const feedback = $("#feedback-message");
  if (isCorrect) {
    appState.correct += 1;
    appState.streak += 1;
    appState.bestStreak = Math.max(appState.bestStreak, appState.streak);
    const points = 100 + Math.min(appState.streak - 1, 5) * 20 + appState.timeLeft * 2;
    appState.score += points;
    $("#score-value").textContent = String(appState.score);
    feedback.className = "feedback-message is-correct";
    feedback.textContent = `That’s right! +${points} points. ${question.explanation}`;
    sounds.play(660, 0.14);
  } else {
    appState.streak = 0;
    feedback.className = "feedback-message is-wrong";
    feedback.textContent = answerIndex === null
      ? `Time’s up! ${question.explanation}`
      : `Not quite — the answer was ${question.choices[question.answer]}. ${question.explanation}`;
    sounds.play(190, 0.16, "triangle");
  }
  $("#streak-note").textContent = appState.streak >= 2 ? `✦ ${appState.streak} in a row!` : "Every question teaches you something.";
  feedback.classList.remove("is-hidden");
  window.setTimeout(() => {
    appState.questionIndex += 1;
    if (appState.questionIndex >= appState.questions.length) finishRound();
    else renderQuestion();
  }, 1750);
}

function updateLifelineButtons() {
  document.querySelectorAll("[data-lifeline]").forEach((button) => {
    button.disabled = !appState.lifelines[button.dataset.lifeline] || appState.locked;
    button.setAttribute("aria-disabled", String(button.disabled));
  });
}

function useLifeline(name) {
  if (!appState.lifelines[name] || appState.locked) return;
  const question = appState.questions[appState.questionIndex];
  const feedback = $("#lifeline-feedback");
  appState.lifelines[name] = false;
  if (name === "fifty") {
    const wrongAnswers = [...document.querySelectorAll(".answer-option")]
      .filter((button) => Number(button.dataset.answer) !== question.answer)
      .sort(() => Math.random() - 0.5);
    wrongAnswers.slice(0, 2).forEach((button) => {
      button.classList.add("is-removed");
      button.disabled = true;
      button.setAttribute("aria-hidden", "true");
      button.tabIndex = -1;
    });
    feedback.textContent = "Two choices are out of the picture. You’ve got this.";
  } else if (name === "hint") {
    feedback.textContent = question.hint;
  } else {
    appState.streak = 0;
    clearInterval(appState.timer);
    appState.locked = true;
    feedback.textContent = "No worries — on to the next question!";
    updateLifelineButtons();
    sounds.play(420, 0.1);
    window.setTimeout(() => {
      appState.questionIndex += 1;
      if (appState.questionIndex >= appState.questions.length) finishRound();
      else renderQuestion();
    }, 850);
    feedback.classList.remove("is-hidden");
    return;
  }
  feedback.classList.remove("is-hidden");
  updateLifelineButtons();
  if (name === "hint") $("#game-host-message").textContent = "Here’s a little nudge — no pressure.";
}

function finishRound() {
  clearInterval(appState.timer);
  $("#progress-fill").style.width = "100%";
  $("#final-score").textContent = String(appState.score);
  $("#correct-count").textContent = `${appState.correct}/${appState.questions.length}`;
  $("#best-streak").textContent = String(appState.bestStreak);
  $("#accuracy-value").textContent = `${Math.round((appState.correct / appState.questions.length) * 100)}%`;
  let title = "Look at you go!";
  let copy = "You showed up, got curious, and made it through.";
  let icon = "🏆";
  if (appState.correct === appState.questions.length) {
    title = "Absolutely brilliant!";
    copy = "A perfect round. Nova is seriously impressed.";
    icon = "🌟";
  } else if (appState.correct === 0) {
    title = "That’s how you learn!";
    copy = "Every great mind starts with a question. Ready for another?";
    icon = "🌱";
  } else if (appState.correct >= 4) {
    title = "You’re on a roll!";
    copy = "So many good answers. Your curiosity is paying off.";
    icon = "✨";
  }
  $("#results-title").textContent = title;
  $("#results-copy").textContent = copy;
  $("#results-icon").textContent = icon;
  showView("results-view");
  sounds.play(520, 0.2);
}

$("#topic-grid").addEventListener("click", (event) => {
  const button = event.target.closest("[data-topic]");
  if (!button) return;
  appState.topic = button.dataset.topic;
  renderTopics();
  const topic = topics.find((item) => item.id === appState.topic);
  $("#host-message").textContent = `Ooh, ${topic.name.toLowerCase()}! I’ll create a fresh round for you.`;
});

$("#difficulty-options").addEventListener("click", (event) => {
  const button = event.target.closest("[data-difficulty]");
  if (!button) return;
  appState.difficulty = button.dataset.difficulty;
  document.querySelectorAll(".difficulty-option").forEach((option) => {
    const selected = option === button;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-pressed", String(selected));
  });
});

$("#start-button").addEventListener("click", startRound);
$("#answer-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-answer]");
  if (button && !button.disabled) answerQuestion(Number(button.dataset.answer));
});
document.querySelector(".game-lifelines").addEventListener("click", (event) => {
  const button = event.target.closest("[data-lifeline]");
  if (button) useLifeline(button.dataset.lifeline);
});
$("#quit-button").addEventListener("click", () => {
  clearInterval(appState.timer);
  showView("setup-view");
});
$("#play-again-button").addEventListener("click", startRound);
$("#change-topic-button").addEventListener("click", () => showView("setup-view"));
$("#sound-toggle").addEventListener("click", (event) => {
  appState.soundOn = !appState.soundOn;
  event.currentTarget.classList.toggle("is-muted", !appState.soundOn);
  event.currentTarget.setAttribute("aria-pressed", String(appState.soundOn));
  event.currentTarget.setAttribute("aria-label", appState.soundOn ? "Mute sound effects" : "Enable sound effects");
});
document.addEventListener("keydown", (event) => {
  if (!$("#game-view").classList.contains("is-hidden") && /^[1-4]$/.test(event.key)) {
    const answer = document.querySelector(`[data-answer="${Number(event.key) - 1}"]`);
    if (answer && !answer.disabled) answerQuestion(Number(event.key) - 1);
  }
});

renderTopics();
document.querySelectorAll(".difficulty-option").forEach((button) => button.setAttribute("aria-pressed", String(button.classList.contains("is-selected"))));
