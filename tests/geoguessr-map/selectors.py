"""Resilient opaque-box locators for GeoGuessr 世界圖鑑地圖 (geoguessr-map/).

All locators rely on ARIA roles, semantic landmarks, bilingual Zh/En visible text,
documented `data-iso` / `aria-label` attributes, and SVG geometry—never brittle
internal CSS class names or private JS symbols.
"""

from __future__ import annotations

import re
from typing import Any

from playwright.sync_api import Locator, Page

# Common ISO 3166-1 numeric codes used across tests (matching world-atlas@2 countries-50m.json)
ISO_JAPAN = "392"
ISO_TAIWAN = "158"
ISO_USA = "840"
ISO_UK = "826"
ISO_KENYA = "404"
ISO_BRAZIL = "076"
ISO_AUSTRALIA = "036"
ISO_SINGAPORE = "702"
ISO_MONACO = "492"
ISO_ANDORRA = "020"
ISO_MALTA = "470"
ISO_LUXEMBOURG = "442"
ISO_NORTH_KOREA = "408"
ISO_MYANMAR = "104"

# Bilingual country name patterns
COUNTRY_NAME_PATTERNS: dict[str, re.Pattern[str]] = {
    ISO_JAPAN: re.compile(r"日本|Japan", re.I),
    ISO_TAIWAN: re.compile(r"台灣|臺灣|Taiwan", re.I),
    ISO_USA: re.compile(r"美國|United States|USA", re.I),
    ISO_UK: re.compile(r"英國|United Kingdom|Britain", re.I),
    ISO_KENYA: re.compile(r"肯亞|肯尼亞|Kenya", re.I),
    ISO_BRAZIL: re.compile(r"巴西|Brazil", re.I),
    ISO_AUSTRALIA: re.compile(r"澳洲|澳大利亞|Australia", re.I),
    ISO_SINGAPORE: re.compile(r"新加坡|Singapore", re.I),
    ISO_MONACO: re.compile(r"摩納哥|Monaco", re.I),
    ISO_ANDORRA: re.compile(r"安道爾|Andorra", re.I),
    ISO_MALTA: re.compile(r"馬爾他|馬耳他|Malta", re.I),
    ISO_LUXEMBOURG: re.compile(r"盧森堡|Luxembourg", re.I),
    ISO_NORTH_KOREA: re.compile(r"北韓|朝鮮|North Korea", re.I),
    ISO_MYANMAR: re.compile(r"緬甸|Myanmar", re.I),
}


def root_geoguessr_card(page: Page) -> Locator:
    """Locate the GeoGuessr link card on the root landing page."""
    by_href = page.locator("a[href*='geoguessr-map']")
    if by_href.count() > 0:
        return by_href.first
    return page.get_by_role("link", name=re.compile(r"GeoGuessr|世界圖鑑|圖鑑地圖", re.I)).first


def back_home_link(page: Page) -> Locator:
    """Locate the '← 首頁' back link in geoguessr-map/."""
    return page.get_by_role("link", name=re.compile(r"首頁|Home", re.I)).first


def get_world_map_svg(page: Page) -> Locator:
    """Locate the primary world map <svg> containing >= 100 country paths."""
    idx = page.evaluate(
        """() => {
            const svgs = Array.from(document.querySelectorAll('svg'));
            let bestIdx = -1;
            let bestCount = 0;
            svgs.forEach((svg, i) => {
                const count = svg.querySelectorAll('path').length;
                if (count > bestCount) {
                    bestCount = count;
                    bestIdx = i;
                }
            });
            return bestIdx;
        }"""
    )
    if idx < 0:
        raise AssertionError("Could not locate world map <svg> on page")
    return page.locator("svg").nth(idx)


def get_country_elements_count(page: Page) -> int:
    """Count distinct interactive country geometries in the world map SVG."""
    return int(
        page.evaluate(
            """() => {
                const svgs = Array.from(document.querySelectorAll('svg'));
                const mapSvg = svgs.sort((a, b) =>
                    b.querySelectorAll('path').length - a.querySelectorAll('path').length
                )[0];
                if (!mapSvg) return 0;
                const withIso = mapSvg.querySelectorAll('[data-iso], [data-iso-numeric]');
                if (withIso.length > 0) {
                    const unique = new Set(
                        Array.from(withIso).map(el =>
                            el.getAttribute('data-iso') || el.getAttribute('data-iso-numeric')
                        )
                    );
                    return unique.size;
                }
                const withLabel = mapSvg.querySelectorAll('[aria-label]');
                if (withLabel.length > 0) {
                    const unique = new Set(
                        Array.from(withLabel).map(el => el.getAttribute('aria-label'))
                    );
                    return unique.size;
                }
                return mapSvg.querySelectorAll('path').length;
            }"""
        )
    )


def country_locator(page: Page, iso_numeric: str, name_pattern: re.Pattern[str] | None = None) -> Locator:
    """Locate an interactive country element in the map SVG by ISO numeric code or aria-label."""
    map_svg = get_world_map_svg(page)
    by_iso = map_svg.locator(f"[data-iso='{iso_numeric}'], [data-iso-numeric='{iso_numeric}']")
    if by_iso.count() > 0:
        # Prefer clickable microstate callout / larger visible target if multiple elements share data-iso
        best_idx = 0
        best_area = -1.0
        for i in range(by_iso.count()):
            box = by_iso.nth(i).bounding_box()
            if box:
                area = box["width"] * box["height"]
                if area > best_area:
                    best_area = area
                    best_idx = i
        return by_iso.nth(best_idx)

    pattern = name_pattern or COUNTRY_NAME_PATTERNS.get(iso_numeric)
    if pattern is not None:
        by_label = map_svg.locator("[aria-label]")
        matched_indices = page.evaluate(
            """([regexStr, flags]) => {
                const re = new RegExp(regexStr, flags);
                const svgs = Array.from(document.querySelectorAll('svg'));
                const mapSvg = svgs.sort((a, b) =>
                    b.querySelectorAll('path').length - a.querySelectorAll('path').length
                )[0];
                if (!mapSvg) return [];
                const els = Array.from(mapSvg.querySelectorAll('[aria-label]'));
                const indices = [];
                els.forEach((el, idx) => {
                    if (re.test(el.getAttribute('aria-label') || '')) {
                        indices.push(idx);
                    }
                });
                return indices;
            }""",
            [pattern.pattern, "i" if pattern.flags & re.I else ""],
        )
        if matched_indices:
            best_idx = matched_indices[0]
            best_area = -1.0
            for idx in matched_indices:
                box = by_label.nth(idx).bounding_box()
                if box:
                    area = box["width"] * box["height"]
                    if area > best_area:
                        best_area = area
                        best_idx = idx
            return by_label.nth(best_idx)

    raise AssertionError(f"Could not locate country element for ISO '{iso_numeric}'")


def click_country(page: Page, iso_numeric: str, name_pattern: re.Pattern[str] | None = None) -> None:
    """Click a country on the SVG map, verifying the click target hits the intended country."""
    map_svg = get_world_map_svg(page)
    callout = map_svg.locator(f".country-callout[data-iso='{iso_numeric}']")
    if callout.count() > 0:
        cbox = callout.first.bounding_box()
        if cbox and cbox["width"] > 0 and cbox["height"] > 0:
            cx = cbox["x"] + cbox["width"] / 2.0
            cy = cbox["y"] + cbox["height"] / 2.0
            hits = page.evaluate(
                """([x, y, iso]) => {
                    const hit = document.elementFromPoint(x, y);
                    return Boolean(hit && hit.closest(`[data-iso="${iso}"]`));
                }""",
                [cx, cy, iso_numeric],
            )
            if hits:
                page.mouse.click(cx, cy)
                return

    loc = country_locator(page, iso_numeric, name_pattern=name_pattern)
    point = loc.evaluate(
        """(el) => {
            const rect = el.getBoundingClientRect();
            if (!rect || rect.width <= 0 || rect.height <= 0) return null;
            const iso = el.getAttribute('data-iso') || el.getAttribute('data-iso-numeric');
            const matchesTarget = (hit) => {
                if (!hit) return false;
                if (hit === el || el.contains(hit)) return true;
                if (iso && hit.closest && hit.closest(`[data-iso="${iso}"], [data-iso-numeric="${iso}"]`)) return true;
                return false;
            };
            const inViewport = (x, y) =>
                x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight;

            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            if (inViewport(cx, cy) && matchesTarget(document.elementFromPoint(cx, cy))) {
                return { x: cx, y: cy };
            }

            // Sample interior grid points (handles antimeridian-spanning or crescent/island paths)
            const stepsX = 16;
            const stepsY = 12;
            for (let iy = 1; iy < stepsY; iy++) {
                const y = rect.top + (rect.height * iy) / stepsY;
                for (let ix = 1; ix < stepsX; ix++) {
                    const x = rect.left + (rect.width * ix) / stepsX;
                    if (inViewport(x, y) && matchesTarget(document.elementFromPoint(x, y))) {
                        return { x, y };
                    }
                }
            }
            return null;
        }"""
    )
    if point is not None:
        page.mouse.click(point["x"], point["y"])
    else:
        loc.dispatch_event("click")


def hover_country(page: Page, iso_numeric: str, name_pattern: re.Pattern[str] | None = None) -> None:
    """Hover over a country on the SVG map."""
    loc = country_locator(page, iso_numeric, name_pattern=name_pattern)
    box = loc.bounding_box()
    if box is not None and box["width"] > 0 and box["height"] > 0:
        page.mouse.move(box["x"] + box["width"] / 2.0, box["y"] + box["height"] / 2.0)
    else:
        loc.hover(timeout=3000)


def get_map_transform_state(page: Page, probe_iso: str = ISO_USA) -> dict[str, Any]:
    """Capture opaque-box map geometry/transform state (viewBox, inner <g> transform, probe bbox)."""
    pattern = COUNTRY_NAME_PATTERNS.get(probe_iso)
    regex_str = pattern.pattern if pattern is not None else ""
    regex_flags = "i" if (pattern is not None and pattern.flags & re.I) else ""
    state = page.evaluate(
        """([iso, regexStr, regexFlags]) => {
            const svgs = Array.from(document.querySelectorAll('svg'));
            const mapSvg = svgs.sort((a, b) =>
                b.querySelectorAll('path').length - a.querySelectorAll('path').length
            )[0];
            if (!mapSvg) return null;
            const transforms = Array.from(mapSvg.querySelectorAll('g[transform]'))
                .map(g => g.getAttribute('transform') || '');
            const pickLargest = (els) => {
                let best = null;
                let bestArea = -1;
                for (const el of els) {
                    const r = el.getBoundingClientRect();
                    const area = r.width * r.height;
                    if (area > bestArea) {
                        bestArea = area;
                        best = el;
                    }
                }
                return best;
            };
            let candidates = Array.from(
                mapSvg.querySelectorAll(`[data-iso='${iso}'], [data-iso-numeric='${iso}']`)
            );
            if (candidates.length === 0 && regexStr) {
                const re = new RegExp(regexStr, regexFlags);
                candidates = Array.from(mapSvg.querySelectorAll('[aria-label]')).filter(
                    el => re.test(el.getAttribute('aria-label') || '')
                );
            }
            const probe = pickLargest(candidates);
            const rect = probe ? probe.getBoundingClientRect() : null;
            return {
                viewBox: mapSvg.getAttribute('viewBox') || '',
                transforms,
                probeRect: rect ? { x: rect.x, y: rect.y, w: rect.width, h: rect.height } : null,
            };
        }""",
        [probe_iso, regex_str, regex_flags],
    )
    if state is None:
        raise AssertionError("Map SVG not found when reading transform state")
    return state


def zoom_in_button(page: Page) -> Locator:
    return page.get_by_role("button", name=re.compile(r"放大|Zoom\s*in|^\+$", re.I)).first


def zoom_out_button(page: Page) -> Locator:
    return page.get_by_role("button", name=re.compile(r"縮小|Zoom\s*out|^[−\-]$", re.I)).first


def reset_view_button(page: Page) -> Locator:
    return page.get_by_role("button", name=re.compile(r"重設|重置|Reset|全覽|世界視角", re.I)).first


def continent_button(page: Page, pattern: str | re.Pattern[str]) -> Locator:
    rx = re.compile(pattern, re.I) if isinstance(pattern, str) else pattern
    return page.get_by_role("button", name=rx).first


def search_input(page: Page) -> Locator:
    sb = page.get_by_role("searchbox")
    if sb.count() > 0:
        return sb.first
    return page.locator("input[type='search'], input[placeholder*='搜尋'], input[placeholder*='Search' i]").first


def filter_chip(page: Page, pattern: str | re.Pattern[str]) -> Locator:
    rx = re.compile(pattern, re.I) if isinstance(pattern, str) else pattern
    btn = page.get_by_role("button", name=rx)
    if btn.count() > 0:
        return btn.first
    cb = page.get_by_role("checkbox", name=rx)
    if cb.count() > 0:
        return cb.first
    return page.locator("label, button").filter(has_text=rx).first


def get_drawer(page: Page) -> Locator:
    """Locate the visible Country Detail Drawer (aside/complementary or dialog)."""
    candidates = page.locator("aside, [role='complementary'], [role='dialog']")
    for i in range(candidates.count()):
        cand = candidates.nth(i)
        if cand.is_visible():
            box = cand.bounding_box()
            if box and box["width"] >= 200 and box["height"] >= 150:
                return cand
    return candidates.first


def close_drawer_button(drawer: Locator) -> Locator:
    return drawer.get_by_role("button", name=re.compile(r"關閉|Close|×|✕", re.I)).first


def drawer_category_tabs(drawer: Locator) -> Locator:
    return drawer.get_by_role("tab")


def drawer_learned_button(drawer: Locator) -> Locator:
    return drawer.get_by_role(
        "button",
        name=re.compile(r"已學會|標記為已學|已掌握|取消已學|Learned|Master", re.I),
    ).first


def drawer_clue_svgs(drawer: Locator) -> Locator:
    """Return clue diagram <svg> elements inside the drawer (excluding tiny UI icons)."""
    candidates = drawer.locator("svg:not([aria-hidden='true'])").filter(
        has=drawer.page.locator("rect, path, circle, polygon, line, polyline")
    )
    matching: list[Locator] = []
    count = candidates.count()
    for i in range(count):
        cand = candidates.nth(i)
        is_clue_svg = cand.evaluate(
            """(el) => {
                if (el.getAttribute('aria-hidden') === 'true') return false;
                if (el.closest('[aria-hidden="true"]')) return false;
                if (el.closest('[role="tab"]')) return false;
                const rect = el.getBoundingClientRect();
                if (rect.width < 32 || rect.height < 32) return false;
                if (el.closest('button') && (rect.width < 48 || rect.height < 48)) return false;
                if (el.closest('header') && (rect.width < 48 || rect.height < 48)) return false;
                return true;
            }"""
        )
        if is_clue_svg:
            matching.append(cand)

    if not matching:
        return drawer.locator("svg[data-nonexistent-clue-svg]")

    combined = matching[0]
    for item in matching[1:]:
        combined = combined.or_(item)
    return combined


def get_lightbox_dialog(page: Page) -> Locator:
    """Locate the enlarged SVG lightbox modal dialog."""
    dialogs = page.get_by_role("dialog")
    # If both drawer and lightbox use role="dialog", the lightbox is typically the last visible one
    visible_dialogs = []
    for i in range(dialogs.count()):
        d = dialogs.nth(i)
        if d.is_visible():
            visible_dialogs.append(d)
    if visible_dialogs:
        return visible_dialogs[-1]
    return dialogs.last


def quiz_enter_button(page: Page) -> Locator:
    return page.get_by_role("button", name=re.compile(r"測驗|挑戰|Quiz|Spot", re.I)).first


def get_quiz_container(page: Page) -> Locator:
    """Locate the visible quiz overlay/panel."""
    dialogs = page.get_by_role("dialog")
    for i in range(dialogs.count()):
        d = dialogs.nth(i)
        if d.is_visible():
            text = d.inner_text()
            if re.search(r"測驗|題|Quiz|Score|得分|連勝|Streak", text, re.I):
                return d
    # Fallback to any visible section/region containing quiz controls
    regions = page.locator("section, [role='region'], main > div")
    for i in range(regions.count()):
        r = regions.nth(i)
        if r.is_visible():
            text = r.inner_text()
            if re.search(r"結束|離開|返回|Exit|Back|下一題|Next|測驗|Quiz", text, re.I):
                return r
    return dialogs.first


def get_progress_text(page: Page) -> str:
    """Read the visible learning progress counter text (e.g., '1 / 60')."""
    text = page.evaluate(
        """() => {
            const header = document.querySelector('header, nav, [role="banner"]') || document.body;
            return header.innerText;
        }"""
    )
    return str(text)
