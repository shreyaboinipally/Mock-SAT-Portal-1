/*
 * Client-side script for the Mock SAT portal.
 * It loads questions, manages timed sections, tracks answers,
 * supports section navigation, and renders a richer results view.
 */

(function () {
  const startScreen = document.getElementById('start-screen');
  const testScreen = document.getElementById('test-screen');
  const resultsScreen = document.getElementById('results-screen');
  const startBtn = document.getElementById('start-btn');
  const resumeBtn = document.getElementById('resume-btn');
  const timedModeToggle = document.getElementById('timed-mode-toggle');
  const shuffleToggle = document.getElementById('shuffle-toggle');
  const homeBtn = document.getElementById('home-btn');
  const resultsHomeBtn = document.getElementById('results-home-btn');
  const flagBtn = document.getElementById('flag-btn');
  const unansweredBtn = document.getElementById('unanswered-btn');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');
  const restartBtn = document.getElementById('restart-btn');
  const sectionTitleEl = document.getElementById('section-title');
  const timerEl = document.getElementById('timer');
  const statusBannerEl = document.getElementById('status-banner');
  const questionContainer = document.getElementById('question-container');
  const resultsContainer = document.getElementById('results-container');
  const progressTextEl = document.getElementById('progress-text');
  const selectionStatusEl = document.getElementById('selection-status');
  const answeredCountEl = document.getElementById('answered-count');
  const markedCountEl = document.getElementById('marked-count');
  const overallProgressTextEl = document.getElementById('overall-progress-text');
  const overallProgressBarEl = document.getElementById('overall-progress-bar');
  const sectionPillsEl = document.getElementById('section-pills');
  const questionPaletteEl = document.getElementById('question-palette');
  const resultsSummaryEl = document.getElementById('results-summary');
  const resultsInsightsEl = document.getElementById('results-insights');
  const nextStepPanelEl = document.getElementById('next-step-panel');
  const heroQuestionCountEl = document.getElementById('hero-question-count');
  const heroSectionCountEl = document.getElementById('hero-section-count');
  const heroDurationEl = document.getElementById('hero-duration');
  const heroAccuracyTargetEl = document.getElementById('hero-accuracy-target');
  const heroModeLabelEl = document.getElementById('hero-mode-label');
  const setupPreviewEl = document.getElementById('setup-preview');
  const scoreOrbitFillEl = document.getElementById('score-orbit-fill');
  const scoreOrbitValueEl = document.getElementById('score-orbit-value');
  const scoreOrbitLabelEl = document.getElementById('score-orbit-label');

  let questionsBySection = {};
  let sectionOrder = [];
  let currentSectionIndex = 0;
  let currentQuestionIndex = 0;
  let answers = {};
  let flaggedQuestions = {};
  let timeLeft = 0;
  let timerInterval = null;
  let timedMode = true;
  let shuffleMode = false;
  let savedSessionAvailable = false;

  const SESSION_STORAGE_KEY = 'mock-sat-portal-session';

  const sectionDurations = {
    'Reading and Writing': 600,
    'Math': 600
  };

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function showScreen(screen) {
    startScreen.classList.remove('active');
    testScreen.classList.remove('active');
    resultsScreen.classList.remove('active');
    screen.classList.add('active');
  }

  function showStatus(message) {
    statusBannerEl.textContent = message;
    statusBannerEl.hidden = false;
  }

  function clearStatus() {
    statusBannerEl.hidden = true;
    statusBannerEl.textContent = '';
  }

  function getSessionSnapshot() {
    return {
      answers,
      flaggedQuestions,
      currentSectionIndex,
      currentQuestionIndex,
      timeLeft,
      timedMode,
      shuffleMode,
      questionsBySection
    };
  }

  function saveSession() {
    if (!sectionOrder.length) {
      return;
    }
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(getSessionSnapshot()));
      savedSessionAvailable = true;
      resumeBtn.hidden = false;
    } catch (error) {
      showStatus(`Unable to save progress locally: ${error}`);
    }
  }

  function clearSavedSession() {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    savedSessionAvailable = false;
    resumeBtn.hidden = true;
  }

  function loadSavedSession() {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) {
        savedSessionAvailable = false;
        resumeBtn.hidden = true;
        return null;
      }
      const parsed = JSON.parse(raw);
      savedSessionAvailable = true;
      resumeBtn.hidden = false;
      return parsed;
    } catch (error) {
      clearSavedSession();
      showStatus(`Unable to restore a previous session: ${error}`);
      return null;
    }
  }

  function isFlagged(questionId) {
    return flaggedQuestions[questionId] === true;
  }

  function getCurrentSectionName() {
    return sectionOrder[currentSectionIndex];
  }

  function getCurrentQuestions() {
    return questionsBySection[getCurrentSectionName()] || [];
  }

  function getAnsweredCount(sectionName) {
    const questions = questionsBySection[sectionName] || [];
    return questions.filter(question => answers[question.id] !== undefined).length;
  }

  function getTotalQuestionCount() {
    return sectionOrder.reduce((sum, sectionName) => {
      return sum + (questionsBySection[sectionName] || []).length;
    }, 0);
  }

  function getOverallAnsweredCount() {
    return Object.keys(answers).length;
  }

  function updateHeroStats() {
    const totalQuestions = getTotalQuestionCount();
    const totalMinutes = Math.round(
      sectionOrder.reduce((sum, sectionName) => sum + (sectionDurations[sectionName] || 0), 0) / 60
    );
    const targetAccuracy = totalQuestions >= 20 ? 85 : 80;
    const modeLabel = timedMode ? 'Timed' : 'Practice';
    const orderLabel = shuffleToggle.checked ? 'Shuffled' : 'Standard';
    heroQuestionCountEl.textContent = `${totalQuestions} practice questions`;
    heroSectionCountEl.textContent = `${sectionOrder.length} timed blocks`;
    heroDurationEl.textContent = timedMode ? `About ${totalMinutes} minutes` : 'Self-paced practice';
    heroAccuracyTargetEl.textContent = `${targetAccuracy}%`;
    heroModeLabelEl.textContent = `${modeLabel} + ${orderLabel}`;
    setupPreviewEl.textContent = `Current setup: ${modeLabel} + ${orderLabel.toLowerCase()} order`;
  }

  function updateOverallProgress() {
    const totalQuestions = getTotalQuestionCount();
    const answeredQuestions = getOverallAnsweredCount();
    const completion = totalQuestions > 0 ? Math.round((answeredQuestions / totalQuestions) * 100) : 0;
    overallProgressTextEl.textContent = `${completion}% complete`;
    overallProgressBarEl.style.width = `${completion}%`;
  }

  function updateSectionStatus() {
    const sectionName = getCurrentSectionName();
    const questions = getCurrentQuestions();
    const answeredCount = getAnsweredCount(sectionName);
    const markedCount = questions.filter(question => isFlagged(question.id)).length;
    const currentAnswer = questions[currentQuestionIndex]
      ? answers[questions[currentQuestionIndex].id]
      : undefined;
    const currentQuestion = questions[currentQuestionIndex];

    progressTextEl.textContent = `Question ${currentQuestionIndex + 1} of ${questions.length}`;
    answeredCountEl.textContent = `${answeredCount} of ${questions.length} answered`;
    markedCountEl.textContent = `${markedCount} flagged`;
    selectionStatusEl.textContent = currentAnswer !== undefined
      ? `Choice ${String.fromCharCode(65 + currentAnswer)} selected`
      : 'Not selected';

    prevBtn.disabled = currentQuestionIndex === 0;
    flagBtn.textContent = currentQuestion && isFlagged(currentQuestion.id) ? 'Unmark Review' : 'Mark for Review';
    updateOverallProgress();
  }

  function renderSectionPills() {
    sectionPillsEl.innerHTML = '';
    sectionOrder.forEach((sectionName, index) => {
      const pill = document.createElement('div');
      const answeredCount = getAnsweredCount(sectionName);
      const total = (questionsBySection[sectionName] || []).length;
      let state = 'pending';
      if (index < currentSectionIndex) {
        state = 'done';
      } else if (index === currentSectionIndex) {
        state = 'active';
      }
      pill.className = `section-pill ${state}`;
      pill.innerHTML = `
        <strong>${sectionName}</strong>
        <span>${answeredCount}/${total} answered</span>
      `;
      sectionPillsEl.appendChild(pill);
    });
  }

  function renderQuestionPalette() {
    const questions = getCurrentQuestions();
    questionPaletteEl.innerHTML = '';

    questions.forEach((question, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'palette-btn';
      if (index === currentQuestionIndex) {
        button.classList.add('active');
      }
      if (answers[question.id] !== undefined) {
        button.classList.add('answered');
      }
      if (isFlagged(question.id)) {
        button.classList.add('flagged');
      }
      button.textContent = index + 1;
      button.addEventListener('click', () => {
        currentQuestionIndex = index;
        renderAssessment();
        saveSession();
      });
      questionPaletteEl.appendChild(button);
    });
  }

  function updateTimerDisplay() {
    if (!timedMode) {
      timerEl.textContent = 'Practice Mode';
      timerEl.classList.remove('warning');
      timerEl.title = 'Click to switch back to timed mode';
      return;
    }
    timerEl.textContent = formatTime(timeLeft);
    timerEl.classList.toggle('warning', timeLeft <= 60);
    timerEl.title = 'Click to switch to practice mode';
  }

  function startTimerInterval() {
    clearInterval(timerInterval);
    if (!timedMode) {
      return;
    }
    timerInterval = setInterval(() => {
      timeLeft -= 1;
      updateTimerDisplay();
      if (timeLeft <= 0) {
        clearInterval(timerInterval);
        showStatus('Time is up for this section. Moving to the next section now.');
        endSection();
      } else {
        saveSession();
      }
    }, 1000);
  }

  function toggleSessionMode() {
    if (!testScreen.classList.contains('active')) {
      return;
    }

    timedMode = !timedMode;
    timedModeToggle.checked = timedMode;

    if (timedMode && timeLeft <= 0) {
      timeLeft = sectionDurations[getCurrentSectionName()] || 600;
    }

    updateHeroStats();
    updateTimerDisplay();
    startTimerInterval();
    saveSession();
    showStatus(
      timedMode
        ? `Timed mode enabled for ${getCurrentSectionName()}.`
        : 'Practice mode enabled. The section timer is paused.'
    );
  }

  function cloneQuestionsBySection(source) {
    const cloned = {};
    Object.keys(source).forEach(sectionName => {
      cloned[sectionName] = source[sectionName].map(question => ({
        ...question,
        options: question.options.slice()
      }));
    });
    return cloned;
  }

  function shuffleArray(array) {
    for (let index = array.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      const current = array[index];
      array[index] = array[swapIndex];
      array[swapIndex] = current;
    }
    return array;
  }

  function applySessionQuestionOrder() {
    questionsBySection = cloneQuestionsBySection(baseQuestionsBySection);
    if (!shuffleMode) {
      return;
    }
    sectionOrder.forEach(sectionName => {
      shuffleArray(questionsBySection[sectionName]);
    });
  }

  function startAssessment() {
    timedMode = timedModeToggle.checked;
    shuffleMode = shuffleToggle.checked;
    answers = {};
    flaggedQuestions = {};
    clearStatus();
    applySessionQuestionOrder();
    updateHeroStats();
    currentSectionIndex = 0;
    currentQuestionIndex = 0;
    showScreen(testScreen);
    startSection(currentSectionIndex);
    saveSession();
  }

  function resumeAssessment() {
    const savedSession = loadSavedSession();
    if (!savedSession) {
      showStatus('No saved practice session is available.');
      return;
    }

    timedMode = savedSession.timedMode;
    shuffleMode = savedSession.shuffleMode;
    timedModeToggle.checked = timedMode;
    shuffleToggle.checked = shuffleMode;
    answers = savedSession.answers || {};
    flaggedQuestions = savedSession.flaggedQuestions || {};
    currentSectionIndex = savedSession.currentSectionIndex || 0;
    currentQuestionIndex = savedSession.currentQuestionIndex || 0;
    timeLeft = typeof savedSession.timeLeft === 'number' ? savedSession.timeLeft : 0;
    questionsBySection = savedSession.questionsBySection || cloneQuestionsBySection(baseQuestionsBySection);
    showScreen(testScreen);
    sectionTitleEl.textContent = `${getCurrentSectionName()} Section`;
    updateTimerDisplay();
    renderAssessment();
    startTimerInterval();
    showStatus('Resumed your saved practice session.');
  }

  function startSection(index) {
    currentSectionIndex = index;
    currentQuestionIndex = 0;
    const sectionName = getCurrentSectionName();
    timeLeft = sectionDurations[sectionName] || 600;
    sectionTitleEl.textContent = `${sectionName} Section`;

    updateTimerDisplay();
    renderAssessment();
    startTimerInterval();
  }

  function renderQuestion() {
    const questions = getCurrentQuestions();
    const currentQuestion = questions[currentQuestionIndex];
    const currentAnswer = answers[currentQuestion.id];
    const questionHtml = document.createElement('div');
    questionHtml.className = 'question-card';

    const meta = document.createElement('div');
    meta.className = 'question-meta';
    meta.textContent = `${getCurrentSectionName()} | Question ${currentQuestionIndex + 1}`;

    const h3 = document.createElement('h3');
    h3.textContent = currentQuestion.question;

    const helperText = document.createElement('p');
    helperText.className = 'question-helper';
    helperText.textContent = 'Choose the best answer. You can move backward, flag questions, use 1-4 to answer, and press the arrow keys to navigate.';

    const optionsList = document.createElement('ul');
    optionsList.className = 'options';

    currentQuestion.options.forEach((option, index) => {
      const li = document.createElement('li');
      const label = document.createElement('label');
      label.className = 'option-card';

      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'option';
      input.value = index;

      if (currentAnswer === index) {
        input.checked = true;
        label.classList.add('selected');
      }

      input.addEventListener('change', () => {
        answers[currentQuestion.id] = index;
        clearStatus();
        renderAssessment();
        saveSession();
      });

      const optionLabel = document.createElement('span');
      optionLabel.className = 'option-label';

      const optionBadge = document.createElement('span');
      optionBadge.className = 'option-badge';
      optionBadge.textContent = String.fromCharCode(65 + index);

      const optionText = document.createElement('span');
      optionText.className = 'option-text';
      optionText.textContent = option;

      optionLabel.appendChild(optionBadge);
      optionLabel.appendChild(optionText);
      label.appendChild(input);
      label.appendChild(optionLabel);
      li.appendChild(label);
      optionsList.appendChild(li);
    });

    questionHtml.appendChild(meta);
    questionHtml.appendChild(h3);
    questionHtml.appendChild(helperText);
    questionHtml.appendChild(optionsList);

    questionContainer.innerHTML = '';
    questionContainer.appendChild(questionHtml);

    nextBtn.textContent = currentQuestionIndex < questions.length - 1 ? 'Next Question' : 'Finish Section';
  }

  function renderAssessment() {
    renderQuestion();
    renderSectionPills();
    renderQuestionPalette();
    updateSectionStatus();
  }

  function handleNext() {
    const questions = getCurrentQuestions();
    const currentQuestion = questions[currentQuestionIndex];
    if (answers[currentQuestion.id] === undefined) {
      showStatus('This question is still unanswered. You can continue, jump back later, or mark it for review.');
    } else {
      clearStatus();
    }
    if (currentQuestionIndex < questions.length - 1) {
      currentQuestionIndex += 1;
      renderAssessment();
      saveSession();
    } else {
      clearInterval(timerInterval);
      endSection();
    }
  }

  function handlePrevious() {
    if (currentQuestionIndex > 0) {
      clearStatus();
      currentQuestionIndex -= 1;
      renderAssessment();
      saveSession();
    }
  }

  function toggleFlagForCurrentQuestion() {
    const currentQuestion = getCurrentQuestions()[currentQuestionIndex];
    flaggedQuestions[currentQuestion.id] = !isFlagged(currentQuestion.id);
    showStatus(
      flaggedQuestions[currentQuestion.id]
        ? 'Question marked for review.'
        : 'Question removed from review list.'
    );
    renderAssessment();
    saveSession();
  }

  function jumpToFirstUnanswered() {
    const questions = getCurrentQuestions();
    const unansweredIndex = questions.findIndex(question => answers[question.id] === undefined);
    if (unansweredIndex === -1) {
      showStatus('All questions in this section have an answer selected.');
      return;
    }
    currentQuestionIndex = unansweredIndex;
    showStatus(`Jumped to question ${unansweredIndex + 1}, the first unanswered item in this section.`);
    renderAssessment();
    saveSession();
  }

  function endSection() {
    clearStatus();
    const sectionName = sectionOrder[currentSectionIndex];
    const unansweredCount = (questionsBySection[sectionName] || []).filter(
      question => answers[question.id] === undefined
    ).length;
    currentSectionIndex += 1;
    if (currentSectionIndex < sectionOrder.length) {
      showStatus(
        unansweredCount > 0
          ? `${sectionName} ended with ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'}. Starting ${getCurrentSectionName()}.`
          : `Starting ${getCurrentSectionName()}.`
      );
      startSection(currentSectionIndex);
    } else {
      submitAnswers();
    }
  }

  function getPerformanceLabel(percentage) {
    if (percentage >= 85) {
      return 'Strong performance';
    }
    if (percentage >= 65) {
      return 'Solid progress';
    }
    if (percentage >= 45) {
      return 'Needs more targeted review';
    }
    return 'Early-stage practice';
  }

  function getPerformanceAccent(percentage) {
    if (percentage >= 85) {
      return 'Excellent';
    }
    if (percentage >= 65) {
      return 'On track';
    }
    if (percentage >= 45) {
      return 'Improving';
    }
    return 'Build fundamentals';
  }

  function renderInsights(sectionResults) {
    resultsInsightsEl.innerHTML = '';

    Object.keys(sectionResults).forEach(sectionName => {
      const result = sectionResults[sectionName];
      const percentage = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
      const card = document.createElement('div');
      card.className = 'insight-card';
      card.innerHTML = `
        <span class="meta-label">${sectionName}</span>
        <strong>${percentage}% correct</strong>
        <p>${getPerformanceLabel(percentage)}</p>
        <span class="insight-kicker">${getPerformanceAccent(percentage)}</span>
      `;
      resultsInsightsEl.appendChild(card);
    });
  }

  function renderNextStepPanel(overallPercentage, bestSection) {
    let headline = 'Keep the momentum going';
    let detail = 'Retake the assessment in timed mode and aim to improve your weakest section by one band.';

    if (overallPercentage >= 85) {
      headline = 'You are in strong shape';
      detail = `Push for consistency now. Keep ${bestSection || 'your strongest section'} sharp and work on speed under timed conditions.`;
    } else if (overallPercentage >= 65) {
      headline = 'You are close to a strong score band';
      detail = 'Focus on the missed questions below, then run another timed attempt to lock in accuracy.';
    } else if (overallPercentage >= 45) {
      headline = 'You have a clear path to improve';
      detail = 'Review missed questions section by section, then use practice mode to rebuild confidence before retesting.';
    }

    nextStepPanelEl.innerHTML = `
      <div class="next-step-card">
        <span class="meta-label">Recommended Next Move</span>
        <strong>${headline}</strong>
        <p>${detail}</p>
      </div>
    `;
  }

  function renderMissedQuestions(sectionName, container) {
    const questions = questionsBySection[sectionName] || [];
    const missed = questions.filter(question => answers[question.id] !== question.correct);

    if (missed.length === 0) {
      const perfect = document.createElement('p');
      perfect.className = 'review-note';
      perfect.textContent = 'No missed questions in this section.';
      container.appendChild(perfect);
      return;
    }

    const reviewList = document.createElement('div');
    reviewList.className = 'review-list';

    missed.forEach(question => {
      const chosen = answers[question.id];
      const item = document.createElement('div');
      item.className = 'review-item';
      item.innerHTML = `
        <strong>${question.question}</strong>
        <p>Your answer: ${chosen !== undefined ? question.options[chosen] : 'No answer selected'}</p>
        <p>Correct answer: ${question.options[question.correct]}</p>
      `;
      reviewList.appendChild(item);
    });

    container.appendChild(reviewList);
  }

  function displayResults(sectionResults) {
    resultsContainer.innerHTML = '';
    const sectionNames = Object.keys(sectionResults);

    if (sectionNames.length === 0) {
      resultsSummaryEl.innerHTML = '';
      resultsInsightsEl.innerHTML = '';
      nextStepPanelEl.innerHTML = '';
      resultsContainer.textContent = 'No results available.';
      return;
    }

    let totalQuestions = 0;
    let totalCorrect = 0;
    let bestSection = null;
    let bestPercentage = -1;

    sectionNames.forEach(sectionName => {
      const result = sectionResults[sectionName];
      const percentage = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
      totalQuestions += result.total;
      totalCorrect += result.correct;
      if (percentage > bestPercentage) {
        bestPercentage = percentage;
        bestSection = sectionName;
      }

      const sectionDiv = document.createElement('div');
      sectionDiv.className = 'result-section';

      const heading = document.createElement('h3');
      heading.textContent = sectionName;

      const summary = document.createElement('p');
      summary.textContent = `You answered ${result.correct} out of ${result.total} questions correctly.`;

      const barContainer = document.createElement('div');
      barContainer.className = 'bar-container';

      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.style.width = `${result.total > 0 ? (result.correct / result.total) * 100 : 0}%`;
      barContainer.appendChild(bar);

      sectionDiv.appendChild(heading);
      sectionDiv.appendChild(summary);
      sectionDiv.appendChild(barContainer);
      renderMissedQuestions(sectionName, sectionDiv);
      resultsContainer.appendChild(sectionDiv);
    });

    const overallPercentage = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
    resultsSummaryEl.innerHTML = `
      <strong>${overallPercentage}% overall</strong>
      <span>${getPerformanceLabel(overallPercentage)}. You answered ${totalCorrect} of ${totalQuestions} questions correctly, with ${getOverallAnsweredCount()} questions attempted.</span>
      <div class="summary-badges">
        <span class="summary-badge">Best section: ${bestSection || 'N/A'}</span>
        <span class="summary-badge">${getPerformanceAccent(overallPercentage)}</span>
      </div>
    `;
    scoreOrbitFillEl.style.setProperty('--score-progress', `${overallPercentage}%`);
    scoreOrbitValueEl.textContent = `${overallPercentage}%`;
    scoreOrbitLabelEl.textContent = bestSection ? `Best: ${bestSection}` : 'Overall';

    renderInsights(sectionResults);
    renderNextStepPanel(overallPercentage, bestSection);
  }

  function submitAnswers() {
    showScreen(resultsScreen);
    resultsSummaryEl.innerHTML = '';
    resultsInsightsEl.innerHTML = '';
    nextStepPanelEl.innerHTML = '';
    resultsContainer.innerHTML = '<p>Calculating your results...</p>';
    clearSavedSession();

    fetch('/api/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(answers)
    })
      .then(response => response.json())
      .then(data => {
        displayResults(data.sections || {});
      })
      .catch(err => {
        resultsContainer.innerHTML = `<p>There was an error calculating results: ${err}</p>`;
      });
  }

  function restartAssessment() {
    clearInterval(timerInterval);
    timerEl.classList.remove('warning');
    answers = {};
    flaggedQuestions = {};
    clearStatus();
    updateHeroStats();
    updateOverallProgress();
    clearSavedSession();
    questionsBySection = cloneQuestionsBySection(baseQuestionsBySection);
    showScreen(startScreen);
  }

  function backToHome() {
    restartAssessment();
  }

  const baseQuestionsBySection = {};

  function loadQuestions() {
    fetch('/api/questions')
      .then(response => response.json())
      .then(data => {
        Object.keys(baseQuestionsBySection).forEach(key => {
          delete baseQuestionsBySection[key];
        });
        data.forEach(question => {
          if (!baseQuestionsBySection[question.section]) {
            baseQuestionsBySection[question.section] = [];
          }
          baseQuestionsBySection[question.section].push(question);
        });
        sectionOrder = Object.keys(baseQuestionsBySection);
        questionsBySection = cloneQuestionsBySection(baseQuestionsBySection);
        updateHeroStats();
        updateOverallProgress();
        loadSavedSession();
      })
      .catch(err => {
        showStatus(`Failed to load questions: ${err}`);
      });
  }

  startBtn.addEventListener('click', () => {
    if (Object.keys(questionsBySection).length === 0) {
      alert('Questions are still loading. Please wait and try again.');
      return;
    }
    startAssessment();
  });

  resumeBtn.addEventListener('click', resumeAssessment);
  prevBtn.addEventListener('click', handlePrevious);
  nextBtn.addEventListener('click', handleNext);
  flagBtn.addEventListener('click', toggleFlagForCurrentQuestion);
  unansweredBtn.addEventListener('click', jumpToFirstUnanswered);
  homeBtn.addEventListener('click', backToHome);
  resultsHomeBtn.addEventListener('click', backToHome);
  restartBtn.addEventListener('click', restartAssessment);
  timedModeToggle.addEventListener('change', updateHeroStats);
  shuffleToggle.addEventListener('change', updateHeroStats);
  timerEl.addEventListener('click', toggleSessionMode);

  document.addEventListener('keydown', event => {
    if (!testScreen.classList.contains('active')) {
      return;
    }

    const key = event.key.toLowerCase();
    const currentQuestion = getCurrentQuestions()[currentQuestionIndex];
    if (!currentQuestion) {
      return;
    }

    if (['1', '2', '3', '4'].includes(key)) {
      answers[currentQuestion.id] = parseInt(key, 10) - 1;
      clearStatus();
      renderAssessment();
      saveSession();
      return;
    }

    if (key === 'arrowright') {
      handleNext();
      return;
    }

    if (key === 'arrowleft') {
      handlePrevious();
      return;
    }

    if (key === 'm') {
      toggleFlagForCurrentQuestion();
    }
  });

  loadQuestions();
})();
