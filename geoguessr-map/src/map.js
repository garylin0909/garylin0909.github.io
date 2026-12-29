const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEWBOX_WIDTH = 1000;
const VIEWBOX_HEIGHT = 520;
const MIN_ZOOM = 1;
const MAX_ZOOM = 14;
const DRAG_THRESHOLD_PX = 4;

const MICROSTATE_IDS = new Set([
  '702', // Singapore
  '492', // Monaco
  '020', // Andorra
  '336', // Vatican
  '674', // San Marino
  '470', // Malta
  '438', // Liechtenstein
  '442', // Luxembourg
  '048', // Bahrain
  '344', // Hong Kong
  '158', // Taiwan
]);

const CONTINENT_LON_LAT_BOUNDS = {
  asia: [
    [26, -10],
    [148, 72],
  ],
  europe: [
    [-12, 34],
    [45, 71],
  ],
  north_america: [
    [-168, 7],
    [-52, 74],
  ],
  south_america: [
    [-84, -56],
    [-34, 13],
  ],
  africa: [
    [-20, -36],
    [53, 38],
  ],
  oceania: [
    [110, -48],
    [179, 0],
  ],
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getCanonicalId(feature, idx) {
  if (feature.id != null) {
    return String(feature.id);
  }
  return `name:${feature.properties?.name || idx}`;
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function createWorldMap(containerEl, options = {}) {
  if (!containerEl) {
    throw new Error('createWorldMap requires a valid container element');
  }
  const d3 = window.d3;
  const topojson = window.topojson;
  if (!d3 || !topojson) {
    throw new Error('Vendored d3-geo and topojson-client must be loaded before map.js');
  }

  const topoUrl = options.topoUrl || './vendor/countries-50m.json';
  const res = await fetch(topoUrl);
  if (!res.ok) {
    throw new Error(`Failed to load topology: ${res.status} ${res.statusText}`);
  }
  const world = await res.json();
  const countriesGeo = topojson.feature(world, world.objects.countries);

  const projection = d3.geoNaturalEarth1().fitSize([VIEWBOX_WIDTH, VIEWBOX_HEIGHT], countriesGeo);
  const pathGen = d3.geoPath(projection);

  const svg = createSvgEl('svg', {
    class: 'world-map-svg',
    viewBox: `0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`,
    preserveAspectRatio: 'xMidYMid meet',
    role: 'img',
    'aria-label': 'GeoGuessr 互動式世界地圖',
  });

  const viewport = createSvgEl('g', { class: 'map-viewport' });
  const spherePath = createSvgEl('path', {
    class: 'map-sphere',
    d: pathGen({ type: 'Sphere' }) || '',
  });
  const graticulePath = createSvgEl('path', {
    class: 'map-graticule',
    d: pathGen(d3.geoGraticule10()) || '',
  });
  const countriesGroup = createSvgEl('g', { class: 'map-countries' });
  const calloutsGroup = createSvgEl('g', { class: 'map-callouts' });

  viewport.appendChild(spherePath);
  viewport.appendChild(graticulePath);
  viewport.appendChild(countriesGroup);
  viewport.appendChild(calloutsGroup);
  svg.appendChild(viewport);

  containerEl.innerHTML = '';
  containerEl.appendChild(svg);

  const pathById = new Map();
  const calloutById = new Map();
  const metaById = new Map();
  const calloutSeen = new Set();
  const pendingCallouts = [];

  countriesGeo.features.forEach((feature, idx) => {
    const canonicalId = getCanonicalId(feature, idx);
    const nameEn = feature.properties?.name || canonicalId;
    const d = pathGen(feature);
    if (!d) return;

    const rawBounds = pathGen.bounds(feature);
    const centroid = pathGen.centroid(feature);
    const [[rx0, ry0], [rx1, ry1]] = rawBounds;
    const bboxArea = Math.max(0, rx1 - rx0) * Math.max(0, ry1 - ry0);

    let bounds = rawBounds;
    if (
      rx1 - rx0 > 500 &&
      feature.geometry?.type === 'MultiPolygon' &&
      Array.isArray(feature.geometry.coordinates)
    ) {
      let bestPoly = null;
      let bestArea = -1;
      for (const coords of feature.geometry.coordinates) {
        const polyFeature = {
          type: 'Feature',
          properties: feature.properties,
          geometry: { type: 'Polygon', coordinates: coords },
        };
        const area = pathGen.area(polyFeature);
        if (area > bestArea) {
          bestArea = area;
          bestPoly = polyFeature;
        }
      }
      if (bestPoly) {
        bounds = pathGen.bounds(bestPoly);
      }
    }

    const existingMeta = metaById.get(canonicalId);
    if (!existingMeta || bboxArea > existingMeta.bboxArea) {
      metaById.set(canonicalId, {
        isoNumeric: canonicalId,
        nameEn,
        bounds,
        centroid,
        bboxArea,
      });
    }

    const pathEl = createSvgEl('path', {
      class: 'country-path tier-none',
      'data-iso': canonicalId,
      'data-name': nameEn,
      d,
      tabindex: '0',
      role: 'button',
      'aria-label': nameEn,
    });
    countriesGroup.appendChild(pathEl);
    const existingPaths = pathById.get(canonicalId);
    if (existingPaths) {
      existingPaths.push(pathEl);
    } else {
      pathById.set(canonicalId, [pathEl]);
    }

    const isMicrostate =
      canonicalId !== '010' &&
      (MICROSTATE_IDS.has(canonicalId) || bboxArea < 25);

    if (
      isMicrostate &&
      !calloutSeen.has(canonicalId) &&
      Number.isFinite(centroid[0]) &&
      Number.isFinite(centroid[1])
    ) {
      calloutSeen.add(canonicalId);
      pendingCallouts.push({
        canonicalId,
        nameEn,
        centroid,
        bboxArea,
      });
    }
  });

  pendingCallouts.sort((a, b) => {
    const aPri = MICROSTATE_IDS.has(a.canonicalId) ? 1 : 0;
    const bPri = MICROSTATE_IDS.has(b.canonicalId) ? 1 : 0;
    if (aPri !== bPri) return aPri - bPri;
    return b.bboxArea - a.bboxArea;
  });
  pendingCallouts.forEach(({ canonicalId, nameEn, centroid }) => {
    const calloutG = createSvgEl('g', {
      class: 'country-callout tier-none',
      'data-iso': canonicalId,
      'data-name': nameEn,
      transform: `translate(${centroid[0].toFixed(2)}, ${centroid[1].toFixed(2)})`,
      tabindex: '0',
      role: 'button',
      'aria-label': nameEn,
    });
    const hitCircle = createSvgEl('circle', {
      class: 'callout-hit',
      r: '3.8',
      cx: '0',
      cy: '0',
    });
    const dotCircle = createSvgEl('circle', {
      class: 'callout-dot',
      r: '2.6',
      cx: '0',
      cy: '0',
    });
    calloutG.appendChild(hitCircle);
    calloutG.appendChild(dotCircle);
    calloutsGroup.appendChild(calloutG);
    calloutById.set(canonicalId, calloutG);
  });

  let countryData = new Map();
  let selectedId = null;
  let state = { k: 1, x: 0, y: 0 };
  let animRaf = null;

  const tooltipEl = options.tooltipEl || document.getElementById('map-tooltip');
  const coarsePointerQuery = window.matchMedia('(pointer: coarse)');

  function clampTransform(k, x, y) {
    const clampedK = clamp(k, MIN_ZOOM, MAX_ZOOM);
    if (clampedK <= 1.001) {
      return { k: 1, x: 0, y: 0 };
    }
    const padX = 160;
    const padY = 100;
    const minX = VIEWBOX_WIDTH * (1 - clampedK) - padX;
    const maxX = padX;
    const minY = VIEWBOX_HEIGHT * (1 - clampedK) - padY;
    const maxY = padY;
    return {
      k: clampedK,
      x: clamp(x, minX, maxX),
      y: clamp(y, minY, maxY),
    };
  }

  function applyTransform(next) {
    state = clampTransform(next.k, next.x, next.y);
    viewport.setAttribute('transform', `translate(${state.x}, ${state.y}) scale(${state.k})`);
    svg.style.setProperty('--map-scale', state.k.toFixed(4));
  }

  function cancelAnimation() {
    if (animRaf !== null) {
      cancelAnimationFrame(animRaf);
      animRaf = null;
    }
  }

  function animateTo(target, duration = 420) {
    cancelAnimation();
    const clampedTarget = clampTransform(target.k, target.x, target.y);
    const start = { ...state };
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const t = clamp(elapsed / duration, 0, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      applyTransform({
        k: start.k + (clampedTarget.k - start.k) * ease,
        x: start.x + (clampedTarget.x - start.x) * ease,
        y: start.y + (clampedTarget.y - start.y) * ease,
      });
      if (t < 1) {
        animRaf = requestAnimationFrame(step);
      } else {
        animRaf = null;
      }
    }
    animRaf = requestAnimationFrame(step);
  }

  function clientToSvg(clientX, clientY) {
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const inv = pt.matrixTransform(ctm.inverse());
      return { x: inv.x, y: inv.y };
    }
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEWBOX_WIDTH, rect.height / VIEWBOX_HEIGHT) || 1;
    const offsetX = (rect.width - VIEWBOX_WIDTH * scale) / 2;
    const offsetY = (rect.height - VIEWBOX_HEIGHT * scale) / 2;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function clientDeltaToSvgDelta(dx, dy) {
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEWBOX_WIDTH, rect.height / VIEWBOX_HEIGHT) || 1;
    return { dx: dx / scale, dy: dy / scale };
  }

  function zoomAroundPoint(factor, svgPt) {
    cancelAnimation();
    const nextK = clamp(state.k * factor, MIN_ZOOM, MAX_ZOOM);
    const ratio = nextK / state.k;
    const nextX = svgPt.x - (svgPt.x - state.x) * ratio;
    const nextY = svgPt.y - (svgPt.y - state.y) * ratio;
    applyTransform({ k: nextK, x: nextX, y: nextY });
  }

  function hideTooltip() {
    if (tooltipEl) {
      tooltipEl.hidden = true;
    }
  }

  function showTooltip(isoNumeric, clientX, clientY) {
    if (!tooltipEl || coarsePointerQuery.matches) return;
    const entry = countryData.get(isoNumeric);
    const meta = metaById.get(isoNumeric);
    if (!entry && !meta) {
      hideTooltip();
      return;
    }

    const flag = entry?.flagEmoji || '🌐';
    const title = entry ? `${entry.nameZh} ${entry.nameEn}` : (meta?.nameEn || isoNumeric);
    const tierLabel = entry
      ? (entry.tier && entry.tier !== 'none' ? `Tier ${entry.tier}` : '無/有限')
      : '點擊查看';
    const clueLine = entry?.quickSummary?.[0] || entry?.coverageNoteZh || '點擊探索該國 GeoGuessr 街景特徵';

    tooltipEl.innerHTML = `
      <div class="tooltip-header">
        <span class="tooltip-flag">${escapeHtml(flag)}</span>
        <span class="tooltip-title">${escapeHtml(title)}</span>
        <span class="tooltip-tier">${escapeHtml(tierLabel)}</span>
      </div>
      <div class="tooltip-clue">${escapeHtml(clueLine)}</div>
    `;
    tooltipEl.hidden = false;

    const pad = 14;
    const rect = tooltipEl.getBoundingClientRect();
    let left = clientX + pad;
    let top = clientY + pad;
    if (left + rect.width > window.innerWidth - 10) {
      left = Math.max(10, clientX - rect.width - pad);
    }
    if (top + rect.height > window.innerHeight - 10) {
      top = Math.max(10, clientY - rect.height - pad);
    }
    tooltipEl.style.left = `${left}px`;
    tooltipEl.style.top = `${top}px`;
  }

  // Pointer pan & pinch-to-zoom
  const activePointers = new Map();
  let dragStart = null;
  let lastSingle = null;
  let lastPinch = null;
  let wasDragging = false;

  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    cancelAnimation();
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      wasDragging = false;
      dragStart = { x: e.clientX, y: e.clientY };
      lastSingle = { x: e.clientX, y: e.clientY };
      lastPinch = null;
    } else if (activePointers.size === 2) {
      wasDragging = true;
      const pts = [...activePointers.values()];
      lastPinch = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      lastSingle = null;
    }
  });

  svg.addEventListener('pointermove', (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1 && lastSingle && dragStart) {
        const totalDist = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
        if (totalDist > DRAG_THRESHOLD_PX) {
          wasDragging = true;
          svg.classList.add('is-dragging');
          hideTooltip();
        }
        if (wasDragging) {
          const dxPx = e.clientX - lastSingle.x;
          const dyPx = e.clientY - lastSingle.y;
          const { dx, dy } = clientDeltaToSvgDelta(dxPx, dyPx);
          applyTransform({
            k: state.k,
            x: state.x + dx,
            y: state.y + dy,
          });
        }
        lastSingle = { x: e.clientX, y: e.clientY };
      } else if (activePointers.size === 2 && lastPinch) {
        hideTooltip();
        const pts = [...activePointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const scaleFactor = dist / lastPinch.dist;
        const svgMid = clientToSvg(midX, midY);
        const { dx, dy } = clientDeltaToSvgDelta(midX - lastPinch.midX, midY - lastPinch.midY);

        const nextK = clamp(state.k * scaleFactor, MIN_ZOOM, MAX_ZOOM);
        const ratio = nextK / state.k;
        const nextX = svgMid.x - (svgMid.x - state.x) * ratio + dx;
        const nextY = svgMid.y - (svgMid.y - state.y) * ratio + dy;
        applyTransform({ k: nextK, x: nextX, y: nextY });

        lastPinch = { dist, midX, midY };
      }
      return;
    }

    // Hover tooltip on desktop
    if (e.pointerType !== 'touch') {
      const target = e.target.closest('[data-iso]');
      if (target) {
        showTooltip(target.getAttribute('data-iso'), e.clientX, e.clientY);
      } else {
        hideTooltip();
      }
    }
  });

  function handlePointerEnd(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      lastPinch = null;
    }
    if (activePointers.size === 1) {
      const [remaining] = activePointers.values();
      lastSingle = { x: remaining.x, y: remaining.y };
    } else if (activePointers.size === 0) {
      lastSingle = null;
      dragStart = null;
      svg.classList.remove('is-dragging');
      setTimeout(() => {
        wasDragging = false;
      }, 0);
    }
  }

  svg.addEventListener('pointerup', handlePointerEnd);
  svg.addEventListener('pointercancel', handlePointerEnd);
  svg.addEventListener('pointerleave', () => {
    hideTooltip();
  });

  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      hideTooltip();
      const svgPt = clientToSvg(e.clientX, e.clientY);
      const factor = Math.exp(-e.deltaY * 0.0018);
      zoomAroundPoint(factor, svgPt);
    },
    { passive: false }
  );

  function triggerSelect(isoNumeric) {
    if (!isoNumeric) return;
    const meta = metaById.get(isoNumeric) || { isoNumeric, nameEn: isoNumeric };
    if (typeof options.onCountrySelect === 'function') {
      options.onCountrySelect(isoNumeric, meta);
    } else {
      controller.selectCountry(isoNumeric);
    }
  }

  svg.addEventListener('click', (e) => {
    if (wasDragging) return;
    const target = e.target.closest('[data-iso]');
    if (!target) return;
    triggerSelect(target.getAttribute('data-iso'));
  });

  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const target = e.target.closest('[data-iso]');
    if (!target) return;
    e.preventDefault();
    triggerSelect(target.getAttribute('data-iso'));
  });

  function frameBounds(x0, y0, x1, y1, padding = 40, maxK = 9) {
    const bw = Math.max(8, x1 - x0);
    const bh = Math.max(8, y1 - y0);
    const scaleX = (VIEWBOX_WIDTH - padding * 2) / bw;
    const scaleY = (VIEWBOX_HEIGHT - padding * 2) / bh;
    const targetK = clamp(Math.min(scaleX, scaleY), MIN_ZOOM, maxK);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const targetX = VIEWBOX_WIDTH / 2 - cx * targetK;
    const targetY = VIEWBOX_HEIGHT / 2 - cy * targetK;
    animateTo({ k: targetK, x: targetX, y: targetY });
  }

  const controller = {
    setCountryData(countryMap) {
      if (countryMap instanceof Map) {
        countryData = countryMap;
      } else if (countryMap && typeof countryMap === 'object') {
        countryData = new Map(Object.entries(countryMap));
      } else {
        countryData = new Map();
      }

      const applyTier = (el, iso) => {
        const entry = countryData.get(iso);
        const tier = entry?.tier || 'none';
        el.classList.remove('tier-S', 'tier-A', 'tier-B', 'tier-none');
        el.classList.add(`tier-${tier}`);
        if (entry) {
          el.setAttribute('aria-label', `${entry.nameZh} (${entry.nameEn})`);
        }
      };

      pathById.forEach((els, iso) => {
        els.forEach((el) => applyTier(el, iso));
      });
      calloutById.forEach((el, iso) => applyTier(el, iso));
    },

    selectCountry(isoNumeric, { flyTo = false } = {}) {
      if (selectedId) {
        pathById.get(selectedId)?.forEach((el) => el.classList.remove('is-selected'));
        calloutById.get(selectedId)?.classList.remove('is-selected');
      }
      selectedId = isoNumeric ? String(isoNumeric) : null;
      if (!selectedId) return;

      const pathEls = pathById.get(selectedId);
      const calloutEl = calloutById.get(selectedId);
      if (pathEls) {
        pathEls.forEach((pathEl) => {
          pathEl.classList.add('is-selected');
          countriesGroup.appendChild(pathEl);
        });
      }
      if (calloutEl) {
        calloutEl.classList.add('is-selected');
        calloutsGroup.appendChild(calloutEl);
      }

      if (flyTo) {
        const meta = metaById.get(selectedId);
        if (meta && meta.bounds) {
          const [[x0, y0], [x1, y1]] = meta.bounds;
          frameBounds(x0, y0, x1, y1, 90, 8);
        }
      }
    },

    highlightCountries(isoNumericSet) {
      if (!isoNumericSet) {
        pathById.forEach((els) => els.forEach((el) => el.classList.remove('is-highlighted', 'is-dimmed')));
        calloutById.forEach((el) => el.classList.remove('is-highlighted', 'is-dimmed'));
        return;
      }
      const set = isoNumericSet instanceof Set ? isoNumericSet : new Set(isoNumericSet);
      const update = (el, iso) => {
        if (set.has(iso)) {
          el.classList.add('is-highlighted');
          el.classList.remove('is-dimmed');
        } else {
          el.classList.remove('is-highlighted');
          el.classList.add('is-dimmed');
        }
      };
      pathById.forEach((els, iso) => els.forEach((el) => update(el, iso)));
      calloutById.forEach((el, iso) => update(el, iso));
    },

    setLearnedCountries(isoNumericSet) {
      const set = isoNumericSet instanceof Set ? isoNumericSet : new Set(isoNumericSet || []);
      pathById.forEach((els, iso) => els.forEach((el) => el.classList.toggle('is-learned', set.has(iso))));
      calloutById.forEach((el, iso) => el.classList.toggle('is-learned', set.has(iso)));
    },

    flyToContinent(continentId) {
      if (!continentId || continentId === 'all') {
        animateTo({ k: 1, x: 0, y: 0 });
        return;
      }
      const lonLat = CONTINENT_LON_LAT_BOUNDS[continentId];
      if (!lonLat) return;
      const [sw, ne] = lonLat;
      const corners = [
        projection([sw[0], sw[1]]),
        projection([ne[0], sw[1]]),
        projection([sw[0], ne[1]]),
        projection([ne[0], ne[1]]),
      ].filter(Boolean);
      if (!corners.length) return;
      const xs = corners.map((c) => c[0]);
      const ys = corners.map((c) => c[1]);
      frameBounds(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 32, 6);
    },

    zoomIn() {
      const center = { x: VIEWBOX_WIDTH / 2, y: VIEWBOX_HEIGHT / 2 };
      const nextK = clamp(state.k * 1.5, MIN_ZOOM, MAX_ZOOM);
      const ratio = nextK / state.k;
      animateTo({
        k: nextK,
        x: center.x - (center.x - state.x) * ratio,
        y: center.y - (center.y - state.y) * ratio,
      }, 240);
    },

    zoomOut() {
      const center = { x: VIEWBOX_WIDTH / 2, y: VIEWBOX_HEIGHT / 2 };
      const nextK = clamp(state.k / 1.5, MIN_ZOOM, MAX_ZOOM);
      const ratio = nextK / state.k;
      animateTo({
        k: nextK,
        x: center.x - (center.x - state.x) * ratio,
        y: center.y - (center.y - state.y) * ratio,
      }, 240);
    },

    resetView() {
      animateTo({ k: 1, x: 0, y: 0 }, 340);
    },
  };

  return controller;
}
