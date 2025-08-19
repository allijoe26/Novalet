/*
 * Study Buddy Quiz Application
 *
 * This script handles loading quiz sets from a JSON file, rendering
 * questions and multiple choice answers, tracking a user's score and
 * maintaining a local scoreboard. It also implements a light/dark
 * theme toggle that persists across visits using localStorage.
 */

document.addEventListener('DOMContentLoaded', () => {
  const body = document.body;
  const themeToggleBtn = document.getElementById('theme-toggle');
  const setsContainer = document.getElementById('sets-container');
  const setsSection = document.getElementById('sets-section');
  const quizContainer = document.getElementById('quiz-container');
  const questionEl = document.getElementById('question');
  const choicesEl = document.getElementById('choices');
  const nextBtn = document.getElementById('next-btn');
  const progressBar = document.getElementById('progress-bar');
  const resultsSection = document.getElementById('results');
  const scoreDisplay = document.getElementById('score-display');
  const initialsInput = document.getElementById('initials-input');
  const saveScoreBtn = document.getElementById('save-score-btn');
  const scoreList = document.getElementById('score-list');
  const returnHomeBtn = document.getElementById('return-home-btn');

  let sets = [];
  let currentSet = null;
  let currentQuestionIndex = 0;
  let score = 0;

  /**
   * Apply the saved theme preference on load and configure the toggle
   * button's icon accordingly. The theme is stored under the key
   * ``theme`` in localStorage. Acceptable values are 'light' or
   * 'dark'. If no preference has been saved we respect the user's
   * system preferences via ``matchMedia``.
   */
  function applySavedTheme() {
    const savedTheme = localStorage.getItem('theme');
    let themeToApply = savedTheme;
    if (!themeToApply) {
      // If there's no explicit setting, check the system preference
      themeToApply = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    if (themeToApply === 'dark') {
      body.classList.add('dark');
      themeToggleBtn.textContent = '☀️';
    } else {
      body.classList.remove('dark');
      themeToggleBtn.textContent = '🌙';
    }
  }

  /**
   * Toggle between light and dark themes. This function updates the
   * body class and stores the new preference in localStorage. It
   * also switches the icon displayed on the toggle button to
   * illustrate the available option (moon for dark mode, sun for
   * light mode).
   */
  function toggleTheme() {
    if (body.classList.contains('dark')) {
      body.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      themeToggleBtn.textContent = '🌙';
    } else {
      body.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      themeToggleBtn.textContent = '☀️';
    }
  }

  themeToggleBtn.addEventListener('click', toggleTheme);
  applySavedTheme();

  /**
   * Load the sets from the ``sets.json`` file. This file must reside
   * in the same directory as ``index.html``. Once the sets have
   * loaded, render them as clickable cards.
   */
  // Try to load sets from the external JSON file. If this fails (for
  // example when the site is opened via the file:// protocol), we
  // gracefully fall back to the embedded JSON stored in a script tag.
  fetch('sets.json')
    .then(response => {
      if (!response.ok) {
        throw new Error('Failed to load sets data');
      }
      return response.json();
    })
    .then(data => {
      sets = data;
      renderSetCards();
    })
    .catch(err => {
      console.warn('Could not fetch sets.json, falling back to embedded data:', err);
      // Look for an element with ID 'embedded-sets'
      const embedded = document.getElementById('embedded-sets');
      if (embedded) {
        try {
          const json = JSON.parse(embedded.textContent.trim());
          sets = json;
          renderSetCards();
        } catch (e) {
          console.error('Failed to parse embedded sets JSON:', e);
          setsContainer.innerHTML = '<p>No sets available.</p>';
        }
      } else {
        setsContainer.innerHTML = '<p>No sets available.</p>';
      }
    });

  /**
   * Render each set as a card within the set listing section. Each
   * card displays the title, optional description and the number of
   * questions. Clicking a card initiates the quiz for that set.
   */
  function renderSetCards() {
    setsContainer.innerHTML = '';
    if (!sets || sets.length === 0) {
      setsContainer.innerHTML = '<p>No sets available.</p>';
      return;
    }
    sets.forEach(set => {
      const card = document.createElement('div');
      card.className = 'set-card';
      const description = set.description ? `<p>${set.description}</p>` : '';
      card.innerHTML = `
        <h2>${set.title}</h2>
        ${description}
        <p>${set.questions.length} question${set.questions.length !== 1 ? 's' : ''}</p>
      `;
      card.addEventListener('click', () => startQuiz(set));
      setsContainer.appendChild(card);
    });
  }

  /**
   * Start the quiz for the selected set. This resets state and
   * displays the quiz container. It hides the set listing and
   * results sections.
   */
  function startQuiz(set) {
    currentSet = set;
    currentQuestionIndex = 0;
    score = 0;
    // Hide the sets listing and results, show the quiz
    setsSection.style.display = 'none';
    quizContainer.style.display = 'block';
    resultsSection.style.display = 'none';
    // Start the first question
    loadQuestion();
  }

  /**
   * Load the current question and its choices. This function
   * resets the progress bar and disables the next button until
   * the user selects an answer. The progress bar shows the
   * proportion of questions completed.
   */
  function loadQuestion() {
    const q = currentSet.questions[currentQuestionIndex];
    questionEl.textContent = q.prompt;
    // Clear previous choices
    choicesEl.innerHTML = '';
    // Create a button for each choice
    q.choices.forEach((choice, index) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = choice;
      btn.addEventListener('click', () => selectAnswer(btn, index));
      choicesEl.appendChild(btn);
    });
    // Update progress bar (0–100%). If there are 5 questions and we are on index 0, bar is 0%; on index 1: 20%, etc.
    const percentComplete = (currentQuestionIndex / currentSet.questions.length) * 100;
    progressBar.style.width = `${percentComplete}%`;
    // Hide next button until answer selected
    nextBtn.style.visibility = 'hidden';
    nextBtn.disabled = true;
  }

  /**
   * Handle an answer selection. Determine if the chosen answer is
   * correct, highlight accordingly and update the score. Disable
   * further selections until the next question is loaded.
   */
  function selectAnswer(button, selectedIndex) {
    // Prevent multiple answers
    const allButtons = choicesEl.querySelectorAll('.choice-btn');
    // Disable all choice buttons to prevent multiple selections
    allButtons.forEach(btn => (btn.disabled = true));

    const question = currentSet.questions[currentQuestionIndex];
    if (selectedIndex === question.answerIndex) {
      button.classList.add('correct');
      score++;
    } else {
      button.classList.add('wrong');
      // highlight the correct answer
      const correctBtn = allButtons[question.answerIndex];
      if (correctBtn) correctBtn.classList.add('correct');
    }
    // Show the next button
    nextBtn.style.visibility = 'visible';
    nextBtn.disabled = false;
  }

  /**
   * Advance to the next question or finish the quiz if at the end.
   */
  nextBtn.addEventListener('click', () => {
    currentQuestionIndex++;
    if (currentQuestionIndex < currentSet.questions.length) {
      loadQuestion();
    } else {
      showResults();
    }
  });

  /**
   * Display the results screen. This hides the quiz container,
   * calculates the final score, and populates the scoreboard for the
   * current set. It also resets the progress bar to full.
   */
  function showResults() {
    quizContainer.style.display = 'none';
    resultsSection.style.display = 'block';
    // Ensure progress bar shows 100% completion
    progressBar.style.width = '100%';
    scoreDisplay.textContent = `You scored ${score} out of ${currentSet.questions.length}!`;
    loadScoreboard();
  }

  /**
   * Load the scoreboard for the current set from localStorage and
   * render it as an ordered list. Scores are sorted from highest to
   * lowest. Only the top 10 scores are displayed. Each entry shows
   * the name/initials and the raw score.
   */
  function loadScoreboard() {
    const scoreboardKey = `scoreboard_${currentSet.id}`;
    const stored = JSON.parse(localStorage.getItem(scoreboardKey)) || [];
    // Sort descending by score
    stored.sort((a, b) => b.score - a.score);
    // Clear list
    scoreList.innerHTML = '';
    stored.slice(0, 10).forEach(entry => {
      const li = document.createElement('li');
      const nameSpan = document.createElement('span');
      nameSpan.textContent = entry.name;
      const scoreSpan = document.createElement('span');
      scoreSpan.textContent = `${entry.score}/${currentSet.questions.length}`;
      li.appendChild(nameSpan);
      li.appendChild(scoreSpan);
      scoreList.appendChild(li);
    });
  }

  /**
   * Save the user's score to the scoreboard. The name or initials
   * entered are trimmed; if empty, a default of 'Anonymous' is used.
   * After saving, the scoreboard is reloaded to reflect the
   * newly-added entry.
   */
  saveScoreBtn.addEventListener('click', () => {
    if (!currentSet) return;
    const name = initialsInput.value.trim() || 'Anonymous';
    const scoreboardKey = `scoreboard_${currentSet.id}`;
    const stored = JSON.parse(localStorage.getItem(scoreboardKey)) || [];
    stored.push({ name, score });
    localStorage.setItem(scoreboardKey, JSON.stringify(stored));
    initialsInput.value = '';
    loadScoreboard();
  });

  /**
   * Return to the sets listing. This resets the view and hides
   * both the quiz container and results sections, showing the
   * available sets again.
   */
  returnHomeBtn.addEventListener('click', () => {
    resultsSection.style.display = 'none';
    quizContainer.style.display = 'none';
    setsSection.style.display = 'block';
    // Reset progress bar
    progressBar.style.width = '0';
  });
});