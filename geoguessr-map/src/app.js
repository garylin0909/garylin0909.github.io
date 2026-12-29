import { createWorldMap } from './map.js';
import { createCountryDrawer } from './drawer.js';
import { createQuizModal } from './quiz.js';

const LEARNED_STORAGE_KEY = 'geoguessr_map_learned_v1';

const TIER_RANK = { S: 0, A: 1, B: 2, none: 3 };

function loadLearnedSet() {
  try {
    const raw = localStorage.getItem(LEARNED_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.map((id) => String(id)));
  } catch {
    return new Set();
  }
}

function saveLearnedSet(set) {
  try {
    localStorage.setItem(LEARNED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage errors
  }
}

function buildSearchIndex(countriesByIso) {
  const index = new Map();
  for (const [iso, c] of countriesByIso.entries()) {
    const parts = [
      c.nameZh,
      c.nameEn,
      c.isoAlpha2,
      c.isoNumeric,
      c.regionZh,
      ...(Array.isArray(c.scripts) ? c.scripts : []),
      ...(Array.isArray(c.quickSummary) ? c.quickSummary : []),
    ];
    if (Array.isArray(c.clues)) {
      for (const clue of c.clues) {
        parts.push(clue.titleZh, clue.titleEn, clue.descriptionZh);
        if (Array.isArray(clue.tags)) {
          parts.push(...clue.tags);
        }
      }
    }
    index.set(iso, parts.filter(Boolean).join(' ').toLowerCase());
  }
  return index;
}

function findMatchSnippet(country, query) {
  if (!query) return country.regionZh || '';
  const clues = Array.isArray(country.clues) ? country.clues : [];
  for (const clue of clues) {
    const hay = [
      clue.titleZh,
      clue.titleEn,
      clue.descriptionZh,
      ...(Array.isArray(clue.tags) ? clue.tags : []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (hay.includes(query)) {
      return clue.titleZh;
    }
  }
  if (Array.isArray(country.quickSummary)) {
    for (const qs of country.quickSummary) {
      if (qs.toLowerCase().includes(query)) {
        return qs;
      }
    }
  }
  return `${country.regionZh || ''} · ${country.drivingSide === 'left' ? '靠左 LHT' : '靠右 RHT'}`;
}

async function init() {
  const [countriesRes, metaRes] = await Promise.all([
    fetch('./data/countries.json'),
    fetch('./data/clues-meta.json'),
  ]);
  if (!countriesRes.ok || !metaRes.ok) {
    throw new Error('Failed to load GeoGuessr map datasets');
  }

  const [countriesJson, cluesMeta] = await Promise.all([
    countriesRes.json(),
    metaRes.json(),
  ]);

  const countriesByIso = new Map(Object.entries(countriesJson));
  const sortedMeta = [...cluesMeta].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  const coreTotal = Array.from(countriesByIso.values()).filter((c) => c.tier && c.tier !== 'none').length;

  const searchIndex = buildSearchIndex(countriesByIso);
  const learnedSet = loadLearnedSet();

  const learnedCounterEl = document.getElementById('learned-counter');
  const searchWrapEl = document.querySelector('.search-wrap');
  const searchInputEl = document.getElementById('search-input');
  const searchResultsEl = document.getElementById('search-results');
  const filterChipsEl = document.getElementById('filter-chips');
  const drawerEl = document.getElementById('country-drawer');
  const lightboxEl = document.getElementById('svg-lightbox');
  const quizModalEl = document.getElementById('quiz-modal');
  const quizBtnEl = document.getElementById('quiz-btn');

  let activeFilter = 'all';
  let searchQuery = '';

  function updateLearnedCounter() {
    if (!learnedCounterEl) return;
    let learnedCore = 0;
    for (const iso of learnedSet) {
      const c = countriesByIso.get(iso);
      if (c && c.tier && c.tier !== 'none') learnedCore += 1;
    }
    learnedCounterEl.textContent = `已掌握 ${learnedCore} / ${coreTotal} 核心國`;
  }

  let drawer;
  const map = await createWorldMap(document.getElementById('map-container'), {
    tooltipEl: document.getElementById('map-tooltip'),
    onCountrySelect(isoNumeric) {
      selectAndOpen(isoNumeric, { flyTo: false });
    },
  });

  map.setCountryData(countriesByIso);
  map.setLearnedCountries(learnedSet);
  updateLearnedCounter();

  function selectAndOpen(isoNumeric, { flyTo = false } = {}) {
    const iso = String(isoNumeric);
    map.selectCountry(iso, { flyTo });
    drawer.open(iso);
  }

  drawer = createCountryDrawer({
    drawerEl,
    lightboxEl,
    cluesMeta: sortedMeta,
    countriesByIso,
    isLearned: (iso) => learnedSet.has(String(iso)),
    onToggleLearned(iso) {
      const key = String(iso);
      if (learnedSet.has(key)) {
        learnedSet.delete(key);
      } else {
        learnedSet.add(key);
      }
      saveLearnedSet(learnedSet);
      updateLearnedCounter();
      map.setLearnedCountries(learnedSet);
      if (activeFilter === 'learned') {
        applyFiltersAndSearch();
      }
    },
    onSelectCountry(iso) {
      selectAndOpen(iso, { flyTo: true });
    },
  });

  const quiz = createQuizModal({
    modalEl: quizModalEl,
    countriesByIso,
    cluesMeta: sortedMeta,
    onInspectCountry(iso) {
      selectAndOpen(iso, { flyTo: true });
    },
  });

  if (quizBtnEl) {
    quizBtnEl.addEventListener('click', () => quiz.open());
  }

  // Zoom controls
  document.getElementById('zoom-in')?.addEventListener('click', () => map.zoomIn());
  document.getElementById('zoom-out')?.addEventListener('click', () => map.zoomOut());
  document.getElementById('zoom-reset')?.addEventListener('click', () => map.resetView());

  // Continent pills
  const pills = document.querySelectorAll('.continent-pill');
  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      pills.forEach((p) => p.classList.remove('is-active'));
      pill.classList.add('is-active');
      map.flyToContinent(pill.dataset.continent);
    });
  });

  // Filter logic
  function matchesFilter(country, filterId) {
    if (filterId === 'all') return true;
    if (filterId === 'tier_s') return country.tier === 'S';
    if (filterId === 'lht') return country.drivingSide === 'left';
    if (filterId === 'learned') return learnedSet.has(country.isoNumeric);
    return Array.isArray(country.clues) && country.clues.some((c) => c.category === filterId);
  }

  function renderSearchDropdown(matches, query) {
    if (!searchResultsEl) return;
    if (!query) {
      searchResultsEl.hidden = true;
      searchResultsEl.replaceChildren();
      return;
    }

    searchResultsEl.replaceChildren();
    if (matches.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'search-empty';
      empty.textContent = `找不到符合「${searchInputEl.value.trim()}」的國家或線索`;
      searchResultsEl.appendChild(empty);
      searchResultsEl.hidden = false;
      return;
    }

    const sorted = [...matches].sort((a, b) => {
      const ra = TIER_RANK[a.tier] ?? 3;
      const rb = TIER_RANK[b.tier] ?? 3;
      if (ra !== rb) return ra - rb;
      const aExact = a.nameZh.toLowerCase().includes(query) || a.nameEn.toLowerCase().includes(query);
      const bExact = b.nameZh.toLowerCase().includes(query) || b.nameEn.toLowerCase().includes(query);
      if (aExact !== bExact) return aExact ? -1 : 1;
      return a.nameZh.localeCompare(b.nameZh, 'zh-Hant');
    });

    for (const country of sorted.slice(0, 20)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-result-item';
      btn.setAttribute('role', 'option');

      const flag = document.createElement('span');
      flag.className = 'search-result-flag';
      flag.textContent = country.flagEmoji || '🌐';

      const main = document.createElement('div');
      main.className = 'search-result-main';

      const title = document.createElement('div');
      title.className = 'search-result-title';
      title.textContent = `${country.nameZh} (${country.nameEn})`;

      const sub = document.createElement('div');
      sub.className = 'search-result-sub';
      sub.textContent = findMatchSnippet(country, query);

      main.appendChild(title);
      main.appendChild(sub);
      btn.appendChild(flag);
      btn.appendChild(main);

      if (country.tier && country.tier !== 'none') {
        const tierBadge = document.createElement('span');
        tierBadge.className = 'search-result-tier';
        tierBadge.textContent = country.tier;
        btn.appendChild(tierBadge);
      }

      btn.addEventListener('click', () => {
        selectAndOpen(country.isoNumeric, { flyTo: true });
        searchResultsEl.hidden = true;
      });

      searchResultsEl.appendChild(btn);
    }
    searchResultsEl.hidden = false;
  }

  function applyFiltersAndSearch() {
    const q = searchQuery.trim().toLowerCase();
    if (activeFilter === 'all' && !q) {
      map.highlightCountries(null);
      renderSearchDropdown([], '');
      return;
    }

    const matchingSet = new Set();
    const matchedCountries = [];

    for (const [iso, country] of countriesByIso.entries()) {
      if (!matchesFilter(country, activeFilter)) continue;
      if (q) {
        const hay = searchIndex.get(iso) || '';
        if (!hay.includes(q)) continue;
      }
      matchingSet.add(iso);
      matchedCountries.push(country);
    }

    map.highlightCountries(matchingSet);
    renderSearchDropdown(matchedCountries, q);
  }

  // Render filter chips
  if (filterChipsEl) {
    const quickFilters = [
      { id: 'all', label: '全部' },
      { id: 'tier_s', label: '⭐ S 級必考' },
      { id: 'lht', label: '⬅️ 靠左行駛' },
      { id: 'learned', label: '✓ 已掌握' },
    ];
    const catFilters = sortedMeta.map((m) => ({
      id: m.id,
      label: `${m.icon} ${m.nameZh}`,
    }));

    const allChips = [...quickFilters, ...catFilters];
    for (const chip of allChips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip';
      btn.dataset.filter = chip.id;
      btn.textContent = chip.label;
      btn.classList.toggle('is-active', chip.id === activeFilter);
      btn.setAttribute('aria-pressed', String(chip.id === activeFilter));
      btn.addEventListener('click', () => {
        activeFilter = chip.id;
        filterChipsEl.querySelectorAll('.filter-chip').forEach((el) => {
          const isCurrent = el.dataset.filter === activeFilter;
          el.classList.toggle('is-active', isCurrent);
          el.setAttribute('aria-pressed', String(isCurrent));
        });
        applyFiltersAndSearch();
      });
      filterChipsEl.appendChild(btn);
    }
  }

  // Search input events
  if (searchInputEl) {
    searchInputEl.addEventListener('input', () => {
      searchQuery = searchInputEl.value;
      applyFiltersAndSearch();
    });

    searchInputEl.addEventListener('focus', () => {
      if (searchQuery.trim()) {
        applyFiltersAndSearch();
      }
    });

    searchInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (searchResultsEl && !searchResultsEl.hidden) {
          searchResultsEl.hidden = true;
          e.stopPropagation();
        }
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (searchResultsEl && !searchResultsEl.hidden && searchWrapEl && !searchWrapEl.contains(e.target)) {
      searchResultsEl.hidden = true;
    }
  });

  // Global keyboard shortcut: / or Ctrl/Cmd+K focuses search
  document.addEventListener('keydown', (e) => {
    const target = e.target;
    const isTyping =
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

    if ((e.key === '/' && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      searchInputEl?.focus();
      searchInputEl?.select();
    }
  });
}

init().catch((err) => {
  console.error('Failed to initialize GeoGuessr World Map:', err);
});
