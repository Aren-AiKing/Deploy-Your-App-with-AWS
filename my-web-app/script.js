const MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"];
const QUESTION_COUNT = 5;
let questions = [];

function shuffle(list) {
  return [...list].sort(() => Math.random() - 0.5);
}

async function requestQuestions(model, topic) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: "You write simple school-level quiz questions in correct, natural Eastern Armenian. Use only well-known, verified facts. Reply with JSON only.",
          },
        ],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Write ${QUESTION_COUNT} different multiple choice questions about ${topic}. Difficulty: easy, for school students aged 10 to 14. Write the questions and answers in natural Eastern Armenian. Questions must be short, clear and have one undeniably correct answer. No tricky, ambiguous or very specialized questions. Each question has one correct answer and 3 clearly wrong answers. Keep answers short, one to three words. Random seed: ${Math.random()}. Format: {"questions":[{"q":"","correct":"","wrong":["","",""]}]}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: 2500,
      },
    }),
  });

  if (!response.ok) throw new Error(await response.text());

  const data = await response.json();
  const list = JSON.parse(data.candidates[0].content.parts[0].text).questions;

  if (!Array.isArray(list) || list.length === 0) throw new Error("Bad format");

  return list.map((item) => {
    const options = shuffle([item.correct, ...item.wrong]);
    return { q: item.q, options, answer: options.indexOf(item.correct) };
  });
}

async function generateQuestions(topic) {
  let lastError;
  for (const model of MODELS) {
    try {
      return await requestQuestions(model, topic);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
  throw lastError;
}

const scoreEl = document.querySelector("#score");
const bestEl = document.querySelector("#best");
const themeBtn = document.querySelector("#theme-btn");
const themeLabel = document.querySelector(".theme-label");

const startScreen = document.querySelector("#start-screen");
const quizScreen = document.querySelector("#quiz-screen");
const resultScreen = document.querySelector("#result-screen");

const nameForm = document.querySelector("#name-form");
const nameInput = document.querySelector("#name-input");
const progressEl = document.querySelector("#progress");
const questionEl = document.querySelector("#question");
const answersEl = document.querySelector("#answers");
const nextBtn = document.querySelector("#next-btn");
const resultTitle = document.querySelector("#result-title");
const resultText = document.querySelector("#result-text");
const restartBtn = document.querySelector("#restart-btn");
const topicButtons = document.querySelectorAll(".topic-card");
const startBtn = document.querySelector("#start-btn");
const startError = document.querySelector("#start-error");
const quizTopic = document.querySelector("#quiz-topic");
const progressFill = document.querySelector("#progress-fill");
const loadingMessage = document.querySelector("#loading-message");

let current = 0;
let score = 0;
let playerName = "";
let selectedTopic = "";

function updateThemeButton() {
  const isDark = document.body.classList.contains("dark");
  themeLabel.textContent = isDark ? "Լուսավոր ռեժիմ" : "Մութ ռեժիմ";
  themeBtn.setAttribute("aria-pressed", String(isDark));
}

if (localStorage.getItem("theme") === "dark") {
  document.body.classList.add("dark");
}
updateThemeButton();

themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  localStorage.setItem("theme", isDark ? "dark" : "light");
  updateThemeButton();
});

bestEl.textContent = localStorage.getItem("best") || 0;

topicButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectedTopic = button.dataset.topic;
    topicButtons.forEach((topicButton) => {
      const isSelected = topicButton === button;
      topicButton.classList.toggle("selected", isSelected);
      topicButton.setAttribute("aria-pressed", String(isSelected));
    });
    startBtn.disabled = false;
    startError.classList.add("hidden");
  });
});

function showScreen(screen) {
  [startScreen, quizScreen, resultScreen].forEach((s) => s.classList.add("hidden"));
  screen.classList.remove("hidden");
}

function showQuestion() {
  const item = questions[current];
  progressEl.textContent = `Հարց ${current + 1} / ${questions.length}`;
  progressFill.style.width = `${((current + 1) / questions.length) * 100}%`;
  questionEl.textContent = item.q;
  answersEl.innerHTML = "";
  nextBtn.classList.add("hidden");
  loadingMessage.classList.add("hidden");

  item.options.forEach((text, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "answer";
    btn.textContent = text;
    btn.dataset.correct = index === item.answer ? "true" : "false";
    btn.addEventListener("click", () => checkAnswer(btn));
    answersEl.appendChild(btn);
  });
}

function checkAnswer(btn) {
  const all = answersEl.querySelectorAll(".answer");

  if (btn.dataset.correct === "true") {
    score++;
    btn.classList.add("correct");
  } else {
    btn.classList.add("wrong");
    all.forEach((b) => {
      if (b.dataset.correct === "true") b.classList.add("correct");
    });
  }

  scoreEl.textContent = score;
  all.forEach((b) => (b.disabled = true));

  nextBtn.textContent = current === questions.length - 1 ? "Տեսնել արդյունքը" : "Հաջորդը";
  nextBtn.classList.remove("hidden");
}

function showResult() {
  const best = Number(localStorage.getItem("best") || 0);
  if (score > best) {
    localStorage.setItem("best", score);
    bestEl.textContent = score;
  }

  resultTitle.textContent = `${playerName ? playerName + ", " : ""}դու հավաքեցիր ${score} / ${questions.length}`;
  if (score === questions.length) {
    resultText.textContent = "Գերազանց։ Քո հետաքրքրասիրությունը քեզ հեռու կտանի։";
  } else if (score >= 3) {
    resultText.textContent = "Լավ արդյունք։ Փորձիր նորից և հավաքիր առավելագույնը";
  } else {
    resultText.textContent = "Փորձիր նորից, այս անգամ կստացվի";
  }
  showScreen(resultScreen);
}

nameForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedTopic) return;

  playerName = nameInput.value.trim();
  current = 0;
  score = 0;
  scoreEl.textContent = score;
  startBtn.disabled = true;
  startError.classList.add("hidden");
  quizTopic.textContent = topicButtons.length
    ? document.querySelector(".topic-card.selected .topic-name").textContent
    : "";

  showScreen(quizScreen);
  progressEl.textContent = "Հարցերը ստեղծվում են...";
  questionEl.textContent = "";
  answersEl.innerHTML = "";
  nextBtn.classList.add("hidden");
  loadingMessage.classList.remove("hidden");

  try {
    questions = await generateQuestions(selectedTopic);
    showQuestion();
  } catch (error) {
    console.error(error);
    const details = error instanceof Error ? error.message : String(error);
    startError.textContent = `Հարցերը ստանալ չհաջողվեց։ ${details.slice(0, 300)}`;
    startError.classList.remove("hidden");
    showScreen(startScreen);
  } finally {
    startBtn.disabled = !selectedTopic;
  }
});

nextBtn.addEventListener("click", () => {
  current++;
  if (current < questions.length) {
    showQuestion();
  } else {
    showResult();
  }
});

restartBtn.addEventListener("click", () => {
  score = 0;
  scoreEl.textContent = score;
  showScreen(startScreen);
});
