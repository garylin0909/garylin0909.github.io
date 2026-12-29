import { getClueSvg, hasClueSvg } from './svg-library.js';

const COVERAGE_LABELS = {
  full: '官方全覆蓋',
  limited: '有限覆蓋',
  trekker: '僅 Trekker',
  none: '無官方街景',
};

const TIER_LABELS = {
  S: 'S 級必考',
  A: 'A 級常見',
  B: 'B 級進階',
};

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

export function createCountryDrawer({
  drawerEl,
  lightboxEl,
  cluesMeta = [],
  countriesByIso,
  isLearned,
  onToggleLearned,
  onSelectCountry,
}) {
  const appShell = document.querySelector('.app-shell');
  const metaById = new Map(cluesMeta.map((m) => [m.id, m]));
  let currentIso = null;
  let activeCategory = 'all';

  function closeLightbox() {
    if (!lightboxEl || lightboxEl.hidden) return;
    lightboxEl.hidden = true;
    lightboxEl.replaceChildren();
  }

  function openLightbox(clue) {
    if (!lightboxEl || !clue?.svgId) return;
    lightboxEl.replaceChildren();

    const panel = el('div', 'lightbox-panel');
    panel.addEventListener('click', (e) => e.stopPropagation());

    const header = el('div', 'lightbox-header');
    const titleWrap = el('div');
    titleWrap.appendChild(el('h3', 'lightbox-title', clue.titleZh || '線索圖解'));
    if (clue.titleEn) {
      titleWrap.appendChild(el('p', 'lightbox-subtitle', clue.titleEn));
    }

    const closeBtn = el('button', 'drawer-close-btn', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '關閉圖解放大視窗');
    closeBtn.addEventListener('click', closeLightbox);

    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    const canvas = el('div', 'lightbox-canvas');
    appendClueSvg(canvas, clue.svgId, 'lg');

    panel.appendChild(header);
    panel.appendChild(canvas);

    if (clue.descriptionZh) {
      panel.appendChild(el('p', 'lightbox-desc', clue.descriptionZh));
    }

    lightboxEl.appendChild(panel);
    lightboxEl.hidden = false;
    closeBtn.focus();
  }

  if (lightboxEl) {
    lightboxEl.addEventListener('click', closeLightbox);
  }

  function renderClueCard(clue) {
    const card = el('article', 'clue-card');

    if (clue.svgId && hasClueSvg(clue.svgId)) {
      const svgBtn = el('button', 'clue-svg-btn');
      svgBtn.type = 'button';
      svgBtn.setAttribute('aria-label', `放大檢視圖解：${clue.titleZh || ''}`);
      appendClueSvg(svgBtn, clue.svgId, 'md');
      svgBtn.appendChild(el('span', 'clue-svg-zoom-hint', '🔍 點擊放大'));
      svgBtn.addEventListener('click', () => openLightbox(clue));
      card.appendChild(svgBtn);
    }

    const body = el('div', 'clue-card-body');
    const metaRow = el('div', 'clue-card-meta');

    const catMeta = metaById.get(clue.category);
    const catLabel = catMeta ? `${catMeta.icon} ${catMeta.nameZh}` : clue.category;
    const catPill = el('span', 'clue-cat-pill', catLabel);
    if (catMeta?.color) {
      catPill.style.borderColor = `${catMeta.color}66`;
    }
    metaRow.appendChild(catPill);

    const imp = Math.max(1, Math.min(3, Number(clue.importance) || 1));
    const stars = el('span', 'clue-stars', '★'.repeat(imp) + '☆'.repeat(3 - imp));
    stars.setAttribute('aria-label', `重要度 ${imp} / 3`);
    metaRow.appendChild(stars);

    body.appendChild(metaRow);
    body.appendChild(el('h4', 'clue-title-zh', clue.titleZh || ''));
    if (clue.titleEn) {
      body.appendChild(el('p', 'clue-title-en', clue.titleEn));
    }
    if (clue.descriptionZh) {
      body.appendChild(el('p', 'clue-desc', clue.descriptionZh));
    }

    if (Array.isArray(clue.tags) && clue.tags.length > 0) {
      const tagsWrap = el('div', 'clue-tags');
      for (const tag of clue.tags) {
        tagsWrap.appendChild(el('span', 'clue-tag', `#${tag}`));
      }
      body.appendChild(tagsWrap);
    }

    card.appendChild(body);
    return card;
  }

  function renderDrawer(country) {
    drawerEl.replaceChildren();

    // Header
    const header = el('div', 'drawer-header');
    const titleRow = el('div', 'drawer-title-row');

    titleRow.appendChild(el('span', 'drawer-flag', country.flagEmoji || '🌐'));

    const titleGroup = el('div', 'drawer-title-group');
    titleGroup.appendChild(el('h2', 'drawer-name-zh', country.nameZh || country.isoNumeric));
    titleGroup.appendChild(
      el('p', 'drawer-name-en', `${country.nameEn || ''} · ${country.isoAlpha2 || country.isoNumeric}`),
    );
    titleRow.appendChild(titleGroup);

    const closeBtn = el('button', 'drawer-close-btn', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '關閉國家詳情');
    closeBtn.addEventListener('click', close);
    titleRow.appendChild(closeBtn);

    header.appendChild(titleRow);

    // Badges
    const badges = el('div', 'drawer-badges');
    if (country.regionZh) {
      badges.appendChild(el('span', 'badge', country.regionZh));
    }

    const isLeft = country.drivingSide === 'left';
    const drivingBadge = el(
      'span',
      `badge ${isLeft ? 'badge-driving-left' : 'badge-driving-right'}`,
      isLeft ? '⬅️ 靠左行駛 LHT' : '➡️ 靠右行駛 RHT',
    );
    badges.appendChild(drivingBadge);

    const covLabel = COVERAGE_LABELS[country.coverage] || country.coverage || '未知';
    badges.appendChild(el('span', 'badge', covLabel));

    if (country.tier && country.tier !== 'none' && TIER_LABELS[country.tier]) {
      badges.appendChild(el('span', `badge badge-tier-${country.tier}`, TIER_LABELS[country.tier]));
    }
    header.appendChild(badges);

    // Learned toggle button
    const actionsRow = el('div', 'drawer-actions-row');
    const learnedBtn = el('button', 'learned-btn');
    learnedBtn.type = 'button';

    const syncLearnedBtn = () => {
      const learned = Boolean(isLearned?.(country.isoNumeric));
      learnedBtn.classList.toggle('is-learned', learned);
      learnedBtn.setAttribute('aria-pressed', String(learned));
      learnedBtn.textContent = learned ? '已掌握 ✓' : '標記為已掌握';
    };
    syncLearnedBtn();

    learnedBtn.addEventListener('click', () => {
      onToggleLearned?.(country.isoNumeric);
      syncLearnedBtn();
    });

    actionsRow.appendChild(learnedBtn);
    header.appendChild(actionsRow);
    drawerEl.appendChild(header);

    // Body
    const body = el('div', 'drawer-body');

    if (country.coverageNoteZh) {
      body.appendChild(el('div', 'drawer-coverage-note', `📍 街景覆蓋：${country.coverageNoteZh}`));
    }

    if (Array.isArray(country.scripts) && country.scripts.length > 0) {
      const scriptsEl = el('div', 'drawer-scripts');
      const strong = el('strong', '', '主要文字系統：');
      scriptsEl.appendChild(strong);
      scriptsEl.appendChild(document.createTextNode(country.scripts.join('、')));
      body.appendChild(scriptsEl);
    }

    // Quick Summary
    if (Array.isArray(country.quickSummary) && country.quickSummary.length > 0) {
      const qs = el('section', 'quick-summary');
      qs.appendChild(el('h3', 'quick-summary-title', '⚡ 30 秒快速辨識'));
      const ul = el('ul', 'quick-summary-list');
      for (const item of country.quickSummary) {
        ul.appendChild(el('li', '', item));
      }
      qs.appendChild(ul);
      body.appendChild(qs);
    }

    // Clues or Fallback
    const clues = Array.isArray(country.clues) ? country.clues : [];
    if (clues.length > 0) {
      body.appendChild(el('h3', 'drawer-section-title', `🔍 關鍵辨識線索 (${clues.length})`));

      const countsByCat = new Map();
      for (const c of clues) {
        countsByCat.set(c.category, (countsByCat.get(c.category) || 0) + 1);
      }

      const presentCats = Array.from(countsByCat.keys()).sort((a, b) => {
        const oa = metaById.get(a)?.order ?? 99;
        const ob = metaById.get(b)?.order ?? 99;
        return oa - ob;
      });

      const tabsEl = el('div', 'drawer-tabs');
      tabsEl.setAttribute('role', 'tablist');
      tabsEl.setAttribute('aria-label', '線索分類篩選');

      const listEl = el('div', 'clue-list');

      const renderClueList = () => {
        listEl.replaceChildren();
        const filtered =
          activeCategory === 'all' ? clues : clues.filter((c) => c.category === activeCategory);
        for (const clue of filtered) {
          listEl.appendChild(renderClueCard(clue));
        }
      };

      const makeTab = (id, label) => {
        const btn = el('button', 'drawer-tab', label);
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.classList.toggle('is-active', activeCategory === id);
        btn.setAttribute('aria-selected', String(activeCategory === id));
        btn.addEventListener('click', () => {
          activeCategory = id;
          tabsEl.querySelectorAll('.drawer-tab').forEach((t) => {
            t.classList.remove('is-active');
            t.setAttribute('aria-selected', 'false');
          });
          btn.classList.add('is-active');
          btn.setAttribute('aria-selected', 'true');
          renderClueList();
        });
        return btn;
      };

      tabsEl.appendChild(makeTab('all', `全部 (${clues.length})`));
      for (const catId of presentCats) {
        const meta = metaById.get(catId);
        const label = meta ? `${meta.icon} ${meta.nameZh} (${countsByCat.get(catId)})` : `${catId} (${countsByCat.get(catId)})`;
        tabsEl.appendChild(makeTab(catId, label));
      }

      body.appendChild(tabsEl);
      renderClueList();
      body.appendChild(listEl);
    } else {
      const fallback = el(
        'div',
        'drawer-fallback-note',
        '此國家／地區目前沒有官方 Google 街景或僅有極少數 Trekker 路線，在標準 GeoGuessr 題庫中極少出現。建議優先參考上方的行駛方向與主要文字系統作為排除依據。',
      );
      body.appendChild(fallback);
    }

    // Confusable With
    if (Array.isArray(country.confusableWith) && country.confusableWith.length > 0) {
      body.appendChild(el('h3', 'drawer-section-title', '🆚 易混淆鄰國比較'));
      const compList = el('div', 'confusable-list');

      for (const item of country.confusableWith) {
        const card = el('div', 'confusable-card');
        const head = el('div', 'confusable-head');
        const target = countriesByIso?.get(item.isoNumeric);
        const flag = target?.flagEmoji || '🏳️';
        const title = el('span', 'confusable-title', `${flag} VS ${item.countryNameZh} (${item.isoAlpha2})`);
        head.appendChild(title);

        if (item.isoNumeric && countriesByIso?.has(item.isoNumeric)) {
          const jumpBtn = el('button', 'confusable-jump-btn', `比較 ${item.countryNameZh} →`);
          jumpBtn.type = 'button';
          jumpBtn.addEventListener('click', () => {
            onSelectCountry?.(item.isoNumeric);
          });
          head.appendChild(jumpBtn);
        }

        card.appendChild(head);
        card.appendChild(el('p', 'confusable-diff', item.differenceZh || ''));
        compList.appendChild(card);
      }
      body.appendChild(compList);
    }

    drawerEl.appendChild(body);
  }

  function open(isoNumeric) {
    const iso = String(isoNumeric);
    const country = countriesByIso?.get(iso);
    if (!country) return;
    currentIso = iso;
    activeCategory = 'all';
    renderDrawer(country);
    drawerEl.hidden = false;
    appShell?.classList.add('has-drawer');
  }

  function close() {
    closeLightbox();
    currentIso = null;
    drawerEl.hidden = true;
    drawerEl.replaceChildren();
    appShell?.classList.remove('has-drawer');
  }

  function refresh() {
    if (!currentIso || drawerEl.hidden) return;
    const country = countriesByIso?.get(currentIso);
    if (country) renderDrawer(country);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const quizModal = document.getElementById('quiz-modal');
    if (quizModal && !quizModal.hidden) return;
    if (lightboxEl && !lightboxEl.hidden) {
      e.preventDefault();
      closeLightbox();
      return;
    }
    if (!drawerEl.hidden) {
      e.preventDefault();
      close();
    }
  });

  return {
    open,
    close,
    refresh,
    getCurrentIso: () => currentIso,
    isOpen: () => !drawerEl.hidden,
    isLightboxOpen: () => Boolean(lightboxEl && !lightboxEl.hidden),
  };
}
