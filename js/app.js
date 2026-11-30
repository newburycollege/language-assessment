(() => {
  "use strict";

  const levelOrder = ["A1", "A2", "B1", "B2+"];
  const questionsPerLevel = 6;
  const partialThreshold = 2;
  const strongThreshold = 4;
  const SKIPPED = "__SKIPPED__";

  const languageConfigs = {
    spanish: {
      name: "Spanish",
      adjective: "Spanish",
      bankUrl: "data/spanish-questions.json",
      email: "s-daubney@newbury-college.ac.uk",
      getPlacement: getSpanishPlacement
    },
    italian: {
      name: "Italian",
      adjective: "Italian",
      bankUrl: "data/italian-questions.json",
      email: "adults@newbury-college.ac.uk",
      getPlacement: getItalianPlacement
    }
  };

  const questionBankCache = {};
  let selectedLanguage = "spanish";
  let questions = [];
  let currentIndex = 0;
  let responses = [];
  let lastResult = null;

  const startScreen = document.getElementById("startScreen");
  const testScreen = document.getElementById("testScreen");
  const resultScreen = document.getElementById("resultScreen");
  const startBtn = document.getElementById("startBtn");
  const backBtn = document.getElementById("backBtn");
  const skipBtn = document.getElementById("skipBtn");
  const nextBtn = document.getElementById("nextBtn");
  const restartBtn = document.getElementById("restartBtn");
  const printBtn = document.getElementById("printBtn");
  const emailResultBtn = document.getElementById("emailResultBtn");
  const studentName = document.getElementById("studentName");
  const progressText = document.getElementById("progressText");
  const answeredText = document.getElementById("answeredText");
  const progressFill = document.getElementById("progressFill");
  const progressTrack = document.querySelector(".progress-track");
  const levelChip = document.getElementById("levelChip");
  const questionText = document.getElementById("questionText");
  const contextBox = document.getElementById("contextBox");
  const answersEl = document.getElementById("answers");
  const loadStatus = document.getElementById("loadStatus");
  const headerTitle = document.getElementById("headerTitle");
  const startTitle = document.getElementById("startTitle");
  const startLead = document.getElementById("startLead");
  const footerText = document.getElementById("footerText");

  function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  async function loadQuestionBank(languageKey) {
    if (questionBankCache[languageKey]) {
      return questionBankCache[languageKey];
    }

    const config = languageConfigs[languageKey];
    let bank;

    try {
      const response = await fetch(config.bankUrl, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Could not load ${config.name} questions (${response.status}).`);
      }
      bank = await response.json();
    } catch (error) {
      const fallbackBank = window.PLACEMENT_QUESTION_BANKS?.[languageKey];
      if (!fallbackBank) throw error;
      bank = fallbackBank;
    }

    validateQuestionBank(bank, config.name);
    questionBankCache[languageKey] = bank;
    return bank;
  }

  function validateQuestionBank(bank, languageName) {
    if (!Array.isArray(bank)) {
      throw new Error(`${languageName} question data is not a valid list.`);
    }

    levelOrder.forEach(level => {
      const levelQuestions = bank.filter(question => question.level === level);
      if (levelQuestions.length < questionsPerLevel) {
        throw new Error(`${languageName} needs at least ${questionsPerLevel} ${level} questions.`);
      }
    });

    bank.forEach((question, index) => {
      const isValid =
        levelOrder.includes(question.level) &&
        typeof question.prompt === "string" &&
        Array.isArray(question.options) &&
        question.options.length === 4 &&
        question.options.includes(question.answer) &&
        typeof question.explanation === "string";

      if (!isValid) {
        throw new Error(`${languageName} question ${index + 1} is incomplete or invalid.`);
      }
    });
  }

  function prepareQuestions(questionBank) {
    questions = levelOrder.flatMap(level =>
      shuffle(questionBank.filter(question => question.level === level))
        .slice(0, questionsPerLevel)
        .map(question => ({
          ...question,
          options: shuffle(question.options)
        }))
    );

    responses = new Array(questions.length).fill(null);
    currentIndex = 0;
  }

  function showScreen(screen) {
    [startScreen, testScreen, resultScreen].forEach(element => element.classList.remove("active"));
    screen.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setLoadStatus(message = "", isError = false) {
    loadStatus.hidden = !message;
    loadStatus.textContent = message;
    loadStatus.classList.toggle("load-status--error", isError);
  }

  async function startTest() {
    const config = languageConfigs[selectedLanguage];
    startBtn.disabled = true;
    startBtn.textContent = `Loading ${config.name} questions…`;
    setLoadStatus("");

    try {
      const bank = await loadQuestionBank(selectedLanguage);
      prepareQuestions(bank);
      showScreen(testScreen);
      renderQuestion();
    } catch (error) {
      console.error(error);
      setLoadStatus(`The ${config.name} questions could not be loaded. Please make sure the complete data and JavaScript folders have been uploaded.`, true);
    } finally {
      startBtn.disabled = false;
      startBtn.textContent = `Start the ${config.name} test`;
    }
  }

  function renderQuestion() {
    const question = questions[currentIndex];
    levelChip.textContent = question.level;
    questionText.textContent = question.prompt;

    if (question.context) {
      contextBox.hidden = false;
      contextBox.textContent = question.context;
    } else {
      contextBox.hidden = true;
      contextBox.textContent = "";
    }

    answersEl.innerHTML = "";
    question.options.forEach((option, index) => {
      const button = document.createElement("button");
      const isSelected = responses[currentIndex] === option;
      button.type = "button";
      button.className = `answer${isSelected ? " selected" : ""}`;
      button.setAttribute("role", "radio");
      button.setAttribute("aria-checked", isSelected ? "true" : "false");
      button.innerHTML = `<span class="answer-key">${index + 1}</span><span>${escapeHtml(option)}</span>`;
      button.addEventListener("click", () => selectAnswer(option));
      answersEl.appendChild(button);
    });

    const answered = responses.filter(response => response && response !== SKIPPED).length;
    const skipped = responses.filter(response => response === SKIPPED).length;
    const progress = ((currentIndex + 1) / questions.length) * 100;

    progressText.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
    answeredText.textContent = `${answered} answered · ${skipped} skipped`;
    progressFill.style.width = `${progress}%`;
    progressTrack.setAttribute("aria-valuenow", String(currentIndex + 1));
    backBtn.disabled = currentIndex === 0;
    nextBtn.disabled = responses[currentIndex] === null;
    nextBtn.textContent = currentIndex === questions.length - 1 ? "See result" : "Next";
    skipBtn.textContent = currentIndex === questions.length - 1 ? "Skip and see result" : "Skip question";
  }

  function selectAnswer(option) {
    responses[currentIndex] = option;
    renderQuestion();
  }

  function goNext() {
    if (responses[currentIndex] === null) return;

    if (currentIndex < questions.length - 1) {
      currentIndex += 1;
      renderQuestion();
    } else {
      showResults();
    }
  }

  function skipQuestion() {
    responses[currentIndex] = SKIPPED;

    if (currentIndex < questions.length - 1) {
      currentIndex += 1;
      renderQuestion();
    } else {
      showResults();
    }
  }

  function goBack() {
    if (currentIndex > 0) {
      currentIndex -= 1;
      renderQuestion();
    }
  }

  function calculateScores() {
    const scores = Object.fromEntries(levelOrder.map(level => [level, 0]));
    questions.forEach((question, index) => {
      if (responses[index] === question.answer) {
        scores[question.level] += 1;
      }
    });
    return scores;
  }

  function getSpanishPlacement(scores) {
    const a1Strong = scores.A1 >= strongThreshold;
    const a2Strong = scores.A2 >= strongThreshold;
    const b1Partial = scores.B1 >= partialThreshold;
    const b1Strong = scores.B1 >= strongThreshold;
    const b2Evidence = scores["B2+"] >= partialThreshold;

    if (!a1Strong) {
      return {
        title: "Beginners Year 1",
        reason: scores.A1 >= partialThreshold
          ? "You have some A1 knowledge, but A1 is not yet secure enough to progress. Beginners Year 1 will help turn that partial knowledge into a strong foundation."
          : "Your result suggests pre-A1 or early A1 knowledge. Beginners Year 1 will provide a clear foundation in core vocabulary, pronunciation and sentence patterns.",
        courseName: "Spanish Beginners Year 1",
        courseUrl: "https://newbury-college.ac.uk/courses/modern-languages/spanish-beginners-year-1"
      };
    }

    if (!a2Strong) {
      return {
        title: "Beginners Year 2",
        reason: scores.A2 >= partialThreshold
          ? "You have a strong A1 foundation and some A2 knowledge. Your recommendation is capped here until A2 is secure, so isolated higher-level answers do not move you past this point."
          : "You have a strong A1 foundation but not yet enough consistent A2 evidence. Beginners Year 2 will expand your range while reinforcing essential structures.",
        courseName: "Spanish Beginners Year 2",
        courseUrl: "https://newbury-college.ac.uk/courses/modern-languages/spanish-beginners-year-2"
      };
    }

    if (!b1Partial) {
      return {
        title: "Intermediate Year 1",
        reason: "You have strong A1 and A2 foundations and are ready to begin more sustained communication at B1.",
        courseName: "Spanish Intermediate",
        courseUrl: "https://newbury-college.ac.uk/courses/modern-languages/spanish-intermediate"
      };
    }

    if (!b1Strong) {
      return {
        title: "Intermediate Year 2",
        reason: "You have strong A1 and A2 foundations with some B1 evidence. This level should build confidence with more independent, connected communication.",
        courseName: "Spanish Intermediate",
        courseUrl: "https://newbury-college.ac.uk/courses/modern-languages/spanish-intermediate"
      };
    }

    if (!b2Evidence) {
      return {
        title: "Intermediate Year 3",
        reason: "You have strong B1 evidence and are ready to consolidate advanced grammar, fluency and extended communication before progressing to B2-level study.",
        courseName: "Spanish Intermediate",
        courseUrl: "https://newbury-college.ac.uk/courses/modern-languages/spanish-intermediate"
      };
    }

    return {
      title: "Online Study and Conversation",
      reason: "You have strong evidence at A1, A2 and B1 together with meaningful B2-level ability. A flexible, conversation-led programme is the best fit for continuing at B2 and above.",
      courseName: "Spanish Online Study and Conversation (Online)",
      courseUrl: "https://newbury-college.ac.uk/courses/modern-languages/spanish-online-study-and-conversation-online"
    };
  }

  function getItalianPlacement(scores) {
    if (scores.A1 < strongThreshold) {
      return {
        title: "Beginners Year 1",
        reason: scores.A1 >= partialThreshold
          ? "You have some A1 Italian knowledge, but the foundation is not yet secure enough to progress. Beginners Year 1 should help you develop consistency and confidence."
          : "Your result suggests pre-A1 or early A1 knowledge. Beginners Year 1 will provide a clear foundation in vocabulary, pronunciation and everyday sentence patterns.",
        courseName: "Italian Beginners Year 1",
        courseUrl: "https://newbury-college.ac.uk/courses/modern-languages/italian-beginners-year-1"
      };
    }

    return {
      title: "Italian Intermediate",
      reason: "Your result indicates a strong A1 foundation or knowledge above it. Newbury College does not currently offer Italian Beginners Year 2, so learners at this level and above should apply for Italian Intermediate and email their result. The tutor will assess the most suitable course or next step.",
      courseName: "Italian Intermediate",
      courseUrl: "https://newbury-college.ac.uk/courses/modern-languages/italian-intermediate"
    };
  }

  function showResults() {
    const scores = calculateScores();
    const total = Object.values(scores).reduce((sum, value) => sum + value, 0);
    const config = languageConfigs[selectedLanguage];
    const placement = config.getPlacement(scores);
    const name = studentName.value.trim();
    const skippedCount = responses.filter(response => response === SKIPPED).length;

    lastResult = {
      languageKey: selectedLanguage,
      languageName: config.name,
      scores,
      total,
      placement,
      name,
      skippedCount
    };

    document.getElementById("resultGreeting").textContent =
      name ? `${name}’s ${config.name} placement result` : `${config.name} placement result`;
    document.getElementById("placementTitle").textContent = placement.title;
    document.getElementById("placementReason").textContent = placement.reason;
    document.getElementById("resultSummary").textContent = skippedCount
      ? `${skippedCount} question${skippedCount === 1 ? " was" : "s were"} skipped and counted as unanswered.`
      : "All 24 questions were answered.";

    const courseLink = document.getElementById("courseLink");
    courseLink.href = placement.courseUrl;
    courseLink.textContent = `View ${placement.courseName} ↗`;

    document.getElementById("totalScore").textContent = `${total}/${questions.length}`;
    document.getElementById("scoreRing").style.setProperty(
      "--score-angle",
      `${(total / questions.length) * 360}deg`
    );

    renderLevelEvidence(scores);
    renderAnswerReview();
    showScreen(resultScreen);
  }

  function renderLevelEvidence(scores) {
    const levelsGrid = document.getElementById("levelsGrid");
    levelsGrid.innerHTML = "";

    levelOrder.forEach(level => {
      const score = scores[level];
      const label =
        score >= strongThreshold
          ? "Strong"
          : score >= partialThreshold
            ? "Partial"
            : "Developing";

      const card = document.createElement("div");
      card.className = "level-card";
      card.innerHTML = `
        <div class="level-card-head">
          <span>${level}</span>
          <span>${score}/${questionsPerLevel} · ${label}</span>
        </div>
        <div class="mini-track"><div class="mini-fill"></div></div>
      `;
      card.querySelector(".mini-fill").style.width = `${(score / questionsPerLevel) * 100}%`;
      levelsGrid.appendChild(card);
    });
  }

  function renderAnswerReview() {
    const reviewList = document.getElementById("reviewList");
    reviewList.innerHTML = "";

    questions.forEach((question, index) => {
      const isSkipped = responses[index] === SKIPPED;
      const isCorrect = responses[index] === question.answer;
      const statusClass = isSkipped ? "skipped" : isCorrect ? "correct" : "incorrect";
      const statusIcon = isSkipped ? "—" : isCorrect ? "✓" : "✕";
      const details = document.createElement("details");

      details.innerHTML = `
        <summary>
          <span class="${statusClass}">${statusIcon}</span>
          <span>${question.level}: ${escapeHtml(question.prompt)}</span>
        </summary>
        <div class="review-body">
          <div><strong>Your answer:</strong> ${escapeHtml(isSkipped ? "Skipped" : responses[index] || "No answer")}</div>
          <div><strong>Correct answer:</strong> ${escapeHtml(question.answer)}</div>
          <div class="review-explanation">${escapeHtml(question.explanation)}</div>
        </div>
      `;
      reviewList.appendChild(details);
    });
  }

  function emailResult() {
    if (!lastResult) return;

    const config = languageConfigs[lastResult.languageKey];
    const { scores, total, placement, name, skippedCount, languageName } = lastResult;
    const subject = `${languageName} placement result${name ? ` – ${name}` : ""}`;
    const body = [
      `${languageName} CEFR-informed placement test result`,
      "",
      `Learner: ${name || "Name not provided"}`,
      `Recommended placement: ${placement.title}`,
      `Overall score: ${total}/${questions.length}`,
      `Skipped questions: ${skippedCount}`,
      "",
      `A1: ${scores.A1}/${questionsPerLevel}`,
      `A2: ${scores.A2}/${questionsPerLevel}`,
      `B1: ${scores.B1}/${questionsPerLevel}`,
      `B2+: ${scores["B2+"]}/${questionsPerLevel}`,
      "",
      `Recommended course: ${placement.courseName}`,
      placement.courseUrl,
      "",
      `Placement note: ${placement.reason}`,
      "",
      "This test provides an indication of the learner’s current level. The learner may move levels after enrolment if they or their tutor feel that the class is unsuitable.",
      "",
      `This message was prepared by the Newbury College ${languageName} placement test.`
    ].join("\n");

    window.location.href =
      `mailto:${config.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function updateLanguageCopy() {
    const config = languageConfigs[selectedLanguage];
    headerTitle.textContent = `${config.name} Placement Test`;
    startTitle.textContent = `Find the ${config.name} class that fits you best.`;
    startLead.textContent =
      `Answer 24 multiple-choice questions covering vocabulary, grammar and reading in ${config.name}. Six questions are randomly selected from each CEFR band, so retakes use a different mix.`;
    startBtn.textContent = `Start the ${config.name} test`;
    footerText.textContent = `Newbury College · ${config.name} CEFR placement test`;
    document.title = `${config.name} Placement Test | Newbury College`;
    setLoadStatus("");
    lastResult = null;
  }

  function initialiseFlagFallbacks() {
    document.querySelectorAll(".language-flag").forEach(image => {
      const wrapper = image.closest(".language-option__flag-wrap");
      const showFallback = () => wrapper.classList.add("language-option__flag-wrap--fallback");

      image.addEventListener("error", showFallback);
      image.addEventListener("load", () => wrapper.classList.remove("language-option__flag-wrap--fallback"));

      if (image.complete && image.naturalWidth === 0) {
        showFallback();
      }
    });
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  document.querySelectorAll('input[name="testLanguage"]').forEach(input => {
    input.addEventListener("change", event => {
      selectedLanguage = event.target.value;
      updateLanguageCopy();
    });
  });

  startBtn.addEventListener("click", startTest);
  nextBtn.addEventListener("click", goNext);
  skipBtn.addEventListener("click", skipQuestion);
  backBtn.addEventListener("click", goBack);
  restartBtn.addEventListener("click", () => {
    showScreen(startScreen);
    studentName.focus();
  });
  printBtn.addEventListener("click", () => window.print());
  emailResultBtn.addEventListener("click", emailResult);

  document.addEventListener("keydown", event => {
    if (!testScreen.classList.contains("active")) return;

    const number = Number(event.key);
    if (number >= 1 && number <= 4) {
      const option = questions[currentIndex]?.options[number - 1];
      if (option) selectAnswer(option);
    } else if (event.key.toLowerCase() === "s") {
      skipQuestion();
    } else if (event.key === "ArrowRight" || event.key === "Enter") {
      if (!nextBtn.disabled) goNext();
    } else if (event.key === "ArrowLeft") {
      goBack();
    }
  });

  initialiseFlagFallbacks();
  updateLanguageCopy();
})();
