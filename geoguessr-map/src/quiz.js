import { getClueSvg, hasClueSvg } from './svg-library.js';

const QUIZ_STORAGE_KEY = 'geoguessr_map_quiz_stats_v1';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function appendClueSvg(container, svgId, size) {
  const markup = getClueSvg(svgId, { size });
  const parser = new DOMParser();
  const doc = parser.parseFromString(markup, 'image/svg+xml');
  const svgEl = doc.documentElement;
  if (svgEl && svgEl.nodeName.toLowerCase() === 'svg') {
    container.appendChild(document.importNode(svgEl, true));
  }
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function loadStats() {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) return { total: 0, correct: 0, streak: 0, bestStreak: 0 };
    const parsed = JSON.parse(raw);
    return {
      total: Number(parsed.total) || 0,
      correct: Number(parsed.correct) || 0,
      streak: Number(parsed.streak) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
    };
  } catch {
    return { total: 0, correct: 0, streak: 0, bestStreak: 0 };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}

function redactCountryName(text, country) {
  if (!text) return '';
  let out = String(text);
  if (country.nameZh) {
    out = out.split(country.nameZh).join('「該國」');
  }
  if (country.nameEn) {
    const escaped = country.nameEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), 'the country');
  }
  return out;
}

export function createQuizModal({
  modalEl,
  countriesByIso,
  cluesMeta = [],
  onInspectCountry,
}) {
  const metaById = new Map(cluesMeta.map((m) => [m.id, m]));
  const richCountries = Array.from(countriesByIso.values()).filter((c) => c.tier && c.tier !== 'none');
  const tierSACountries = richCountries.filter(
    (c) => (c.tier === 'S' || c.tier === 'A') && Array.isArray(c.quickSummary) && c.quickSummary.length > 0,
  );

  // Build svgId -> Set<isoNumeric> index so distractors never share the same svgId
  const svgToCountries = new Map();
  const svgQuestionsPool = [];

  for (const country of richCountries) {
    const clues = Array.isArray(country.clues) ? country.clues : [];
    for (const clue of clues) {
      if (clue.svgId && hasClueSvg(clue.svgId)) {
        if (!svgToCountries.has(clue.svgId)) {
          svgToCountries.set(clue.svgId, new Set());
        }
        svgToCountries.get(clue.svgId).add(country.isoNumeric);
        svgQuestionsPool.push({ country, clue });
      }
    }
  }

  let stats = loadStats();
  let currentQuestion = null;
  let answered = false;

  function pickDistractors(targetCountry, excludedIsos, preferSameContinent = true) {
    const picked = [];
    const seen = new Set([targetCountry.isoNumeric, ...(excludedIsos || [])]);

    // 1. Prefer confusableWith neighbors
    const confusable = Array.isArray(targetCountry.confusableWith) ? targetCountry.confusableWith : [];
    for (const item of shuffle(confusable)) {
      if (picked.length >= 3) break;
      const cand = countriesByIso.get(item.isoNumeric);
      if (cand && !seen.has(cand.isoNumeric)) {
        seen.add(cand.isoNumeric);
        picked.push(cand);
      }
    }

    // 2. Same continent rich countries
    if (preferSameContinent && picked.length < 3) {
      const sameContinent = shuffle(
        richCountries.filter((c) => c.continent === targetCountry.continent && !seen.has(c.isoNumeric)),
      );
      for (const cand of sameContinent) {
        if (picked.length >= 3) break;
        seen.add(cand.isoNumeric);
        picked.push(cand);
      }
    }

    // 3. Any remaining rich countries
    if (picked.length < 3) {
      const others = shuffle(richCountries.filter((c) => !seen.has(c.isoNumeric)));
      for (const cand of others) {
        if (picked.length >= 3) break;
        seen.add(cand.isoNumeric);
        picked.push(cand);
      }
    }

    return picked;
  }

  function generateSvgQuestion() {
    if (svgQuestionsPool.length === 0) return null;
    const { country, clue } = svgQuestionsPool[Math.floor(Math.random() * svgQuestionsPool.length)];
    const sharingSet = svgToCountries.get(clue.svgId) || new Set();
    const distractors = pickDistractors(country, sharingSet, true);
    if (distractors.length < 3) return null;

    const catMeta = metaById.get(clue.category);
    const catHint = catMeta ? `${catMeta.icon} ${catMeta.nameZh} (${catMeta.nameEn})` : clue.category;

    return {
      type: 'svg',
      target: country,
      clue,
      catHint,
      choices: shuffle([country, ...distractors]),
      explanation: `${clue.titleZh}（${clue.titleEn || ''}）：${clue.descriptionZh}`,
    };
  }

  function generateEliminationQuestion() {
    if (tierSACountries.length < 4) return null;
    const country = tierSACountries[Math.floor(Math.random() * tierSACountries.length)];
    const distractors = pickDistractors(country, null, true);
    if (distractors.length < 3) return null;

    const drivingLabel = country.drivingSide === 'left' ? '靠左行駛 (LHT)' : '靠右行駛 (RHT)';
    const scriptsLabel = Array.isArray(country.scripts) && country.scripts.length > 0
      ? country.scripts.join('、')
      : '拉丁字母';
    const summaryHint = redactCountryName(country.quickSummary[0], country);

    return {
      type: 'elimination',
      target: country,
      clues: [
        `行駛方向：${drivingLabel}`,
        `主要文字：${scriptsLabel}`,
        `代表特徵：${summaryHint}`,
      ],
      choices: shuffle([country, ...distractors]),
      explanation: `${country.flagEmoji} ${country.nameZh} (${country.nameEn}) — ${country.quickSummary.join('；')}`,
    };
  }

  function nextQuestion() {
    answered = false;
    const useSvg = svgQuestionsPool.length > 0 && (tierSACountries.length < 4 || Math.random() < 0.65);
    currentQuestion = useSvg ? generateSvgQuestion() : generateEliminationQuestion();
    if (!currentQuestion) {
      currentQuestion = generateSvgQuestion() || generateEliminationQuestion();
    }
    render();
  }

  function render() {
    modalEl.replaceChildren();
    const panel = el('div', 'quiz-panel');
    panel.addEventListener('click', (e) => e.stopPropagation());

    // Header
    const header = el('div', 'quiz-header');
    header.appendChild(el('h2', 'quiz-title', '🎯 GeoGuessr 線索辨識測驗'));
    const closeBtn = el('button', 'drawer-close-btn', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '關閉測驗視窗');
    closeBtn.addEventListener('click', close);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    // Stats bar
    const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    const statsBar = el('div', 'quiz-stats');
    const makeStat = (label, value) => {
      const span = el('span', 'quiz-stat');
      span.appendChild(document.createTextNode(`${label} `));
      span.appendChild(el('strong', '', value));
      return span;
    };
    statsBar.appendChild(makeStat('戰績', `${stats.correct}/${stats.total}`));
    statsBar.appendChild(makeStat('準確率', `${accuracy}%`));
    statsBar.appendChild(makeStat('連勝', String(stats.streak)));
    statsBar.appendChild(makeStat('最佳', String(stats.bestStreak)));
    panel.appendChild(statsBar);

    if (!currentQuestion) {
      panel.appendChild(el('p', 'quiz-feedback-exp', '題庫載入中或尚無可用題目。'));
      modalEl.appendChild(panel);
      return;
    }

    // Prompt box
    const promptBox = el('div', 'quiz-prompt-box');
    if (currentQuestion.type === 'svg') {
      promptBox.appendChild(el('span', 'quiz-type-badge', `圖解辨識 · ${currentQuestion.catHint}`));
      promptBox.appendChild(el('p', 'quiz-question-text', '請問這個視覺線索最常見於哪個國家？'));
      const svgWrap = el('div', 'quiz-svg-wrap');
      appendClueSvg(svgWrap, currentQuestion.clue.svgId, 'lg');
      promptBox.appendChild(svgWrap);
    } else {
      promptBox.appendChild(el('span', 'quiz-type-badge', '線索推敲 · 3 線索消去法'));
      promptBox.appendChild(el('p', 'quiz-question-text', '根據以下 3 項線索，選出正確的國家：'));
      const ul = el('ul', 'quiz-clues-list');
      for (const line of currentQuestion.clues) {
        ul.appendChild(el('li', '', line));
      }
      promptBox.appendChild(ul);
    }
    panel.appendChild(promptBox);

    // Choices
    const choicesWrap = el('div', 'quiz-choices');
    const feedbackSlot = el('div');

    const choiceButtons = [];
    for (const option of currentQuestion.choices) {
      const btn = el('button', 'quiz-choice', `${option.flagEmoji || ''} ${option.nameZh} (${option.nameEn})`);
      btn.type = 'button';
      btn.dataset.iso = option.isoNumeric;
      btn.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        const isCorrect = option.isoNumeric === currentQuestion.target.isoNumeric;

        stats.total += 1;
        if (isCorrect) {
          stats.correct += 1;
          stats.streak += 1;
          stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
        } else {
          stats.streak = 0;
        }
        saveStats(stats);

        // Update stats bar live
        const newAcc = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
        statsBar.replaceChildren(
          makeStat('戰績', `${stats.correct}/${stats.total}`),
          makeStat('準確率', `${newAcc}%`),
          makeStat('連勝', String(stats.streak)),
          makeStat('最佳', String(stats.bestStreak)),
        );

        for (const b of choiceButtons) {
          b.disabled = true;
          if (b.dataset.iso === currentQuestion.target.isoNumeric) {
            b.classList.add('is-correct');
          } else if (b === btn && !isCorrect) {
            b.classList.add('is-wrong');
          }
        }

        // Render feedback
        feedbackSlot.replaceChildren();
        const fb = el('div', 'quiz-feedback');
        const status = el(
          'div',
          `quiz-feedback-status ${isCorrect ? 'is-correct' : 'is-wrong'}`,
          isCorrect
            ? `✓ 答對了！正確答案是 ${currentQuestion.target.flagEmoji} ${currentQuestion.target.nameZh}`
            : `✕ 答錯了，正確答案是 ${currentQuestion.target.flagEmoji} ${currentQuestion.target.nameZh}`,
        );
        fb.appendChild(status);
        fb.appendChild(el('p', 'quiz-feedback-exp', currentQuestion.explanation));

        const actions = el('div', 'quiz-feedback-actions');
        const inspectBtn = el('button', 'quiz-action-btn', '🔍 在圖鑑中查看該國');
        inspectBtn.type = 'button';
        inspectBtn.addEventListener('click', () => {
          const targetIso = currentQuestion.target.isoNumeric;
          close();
          onInspectCountry?.(targetIso);
        });

        const nextBtn = el('button', 'quiz-action-btn is-primary', '下一題 →');
        nextBtn.type = 'button';
        nextBtn.addEventListener('click', nextQuestion);

        actions.appendChild(inspectBtn);
        actions.appendChild(nextBtn);
        fb.appendChild(actions);
        feedbackSlot.appendChild(fb);
      });

      choiceButtons.push(btn);
      choicesWrap.appendChild(btn);
    }

    panel.appendChild(choicesWrap);
    panel.appendChild(feedbackSlot);
    modalEl.appendChild(panel);
  }

  function open() {
    stats = loadStats();
    modalEl.hidden = false;
    nextQuestion();
  }

  function close() {
    modalEl.hidden = true;
    modalEl.replaceChildren();
  }

  modalEl.addEventListener('click', close);

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !modalEl.hidden) {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    },
    true,
  );

  return {
    open,
    close,
    isOpen: () => !modalEl.hidden,
  };
}
