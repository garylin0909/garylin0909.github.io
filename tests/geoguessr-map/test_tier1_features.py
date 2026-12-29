"""Tier 1 E2E Tests: Feature Coverage (>= 5 tests per major feature area)."""

from __future__ import annotations

import re
import unittest

from harness import E2ETestCase, load_selectors

sel = load_selectors()


class TestAreaARootAndOfflineIntegrity(E2ETestCase):
    """Area A: Root Site Integration & Offline Asset Integrity."""

    def test_root_landing_page_has_geoguessr_card(self) -> None:
        self.open_url("/")
        card = sel.root_geoguessr_card(self.page)
        self.assertTrue(card.is_visible(), "GeoGuessr card should be visible on root index.html")
        text = card.inner_text()
        self.assertRegex(text, re.compile(r"GeoGuessr|世界圖鑑|地圖", re.I))
        self.assert_clean_session()

    def test_navigate_from_root_to_geoguessr_map(self) -> None:
        self.open_url("/")
        sel.root_geoguessr_card(self.page).click()
        self.page.wait_for_url(re.compile(r"/geoguessr-map/"), timeout=10000)
        self.page.wait_for_function(
            """() => {
                const svgs = Array.from(document.querySelectorAll('svg'));
                return svgs.some(svg => svg.querySelectorAll('path').length >= 100);
            }""",
            timeout=20000,
        )
        map_svg = sel.get_world_map_svg(self.page)
        self.assertTrue(map_svg.is_visible())
        self.assertGreaterEqual(sel.get_country_elements_count(self.page), 150)
        self.assert_clean_session()

    def test_back_to_home_link_returns_to_root(self) -> None:
        self.open_map_app()
        home_link = sel.back_home_link(self.page)
        self.assertTrue(home_link.is_visible(), "← 首頁 back link should be visible")
        home_link.click()
        self.page.wait_for_load_state("networkidle", timeout=10000)
        self.assertFalse(self.page.url.rstrip("/").endswith("geoguessr-map"))
        self.assertTrue(sel.root_geoguessr_card(self.page).is_visible())
        self.assert_clean_session()

    def test_zero_console_and_page_errors_on_load(self) -> None:
        self.open_map_app()
        self.assertEqual(self.console_errors, [])
        self.assertEqual(self.page_errors, [])

    def test_zero_external_requests_and_all_local_200s(self) -> None:
        self.open_map_app()
        self.assert_clean_session()


class TestAreaBInteractiveWorldMap(E2ETestCase):
    """Area B: Interactive SVG World Map, Pan/Zoom & Tooltips."""

    def test_world_map_renders_over_150_country_geometries(self) -> None:
        self.open_map_app()
        count = sel.get_country_elements_count(self.page)
        self.assertGreaterEqual(count, 150, f"Expected >= 150 country geometries, got {count}")
        box = sel.get_world_map_svg(self.page).bounding_box()
        self.assertIsNotNone(box)
        assert box is not None
        self.assertGreater(box["width"], 400)
        self.assertGreater(box["height"], 200)
        self.assert_clean_session()

    def test_tier_visual_differentiation(self) -> None:
        self.open_map_app()
        jp_fill = sel.country_locator(self.page, sel.ISO_JAPAN).evaluate(
            "el => getComputedStyle(el).fill"
        )
        kp_fill = sel.country_locator(self.page, sel.ISO_NORTH_KOREA).evaluate(
            "el => getComputedStyle(el).fill"
        )
        self.assertNotEqual(
            jp_fill,
            kp_fill,
            "S-tier country (Japan) and non-coverage country (North Korea) should have distinct visual fill",
        )
        self.assert_clean_session()

    def test_zoom_in_out_reset_buttons_change_map_scale(self) -> None:
        self.open_map_app()
        initial = sel.get_map_transform_state(self.page, sel.ISO_USA)

        sel.zoom_in_button(self.page).click()
        self.page.wait_for_timeout(250)
        zoomed_in = sel.get_map_transform_state(self.page, sel.ISO_USA)
        self.assertNotEqual(initial, zoomed_in, "Zoom In button should change map transform/scale")

        sel.zoom_out_button(self.page).click()
        self.page.wait_for_timeout(250)
        zoomed_out = sel.get_map_transform_state(self.page, sel.ISO_USA)
        self.assertNotEqual(zoomed_in, zoomed_out, "Zoom Out button should change map transform/scale")

        sel.zoom_in_button(self.page).click()
        self.page.wait_for_timeout(200)
        sel.reset_view_button(self.page).click()
        self.page.wait_for_timeout(300)
        reset_state = sel.get_map_transform_state(self.page, sel.ISO_USA)
        self.assertIsNotNone(initial["probeRect"], "Initial USA probeRect should not be None")
        self.assertIsNotNone(reset_state["probeRect"], "Reset USA probeRect should not be None")
        self.assertAlmostEqual(
            initial["probeRect"]["w"],
            reset_state["probeRect"]["w"],
            delta=3.0,
            msg="Reset view should restore initial map scale",
        )
        self.assert_clean_session()

    def test_mouse_wheel_zoom_and_pointer_drag_pan(self) -> None:
        self.open_map_app()
        map_box = sel.get_world_map_svg(self.page).bounding_box()
        assert map_box is not None
        cx = map_box["x"] + map_box["width"] / 2.0
        cy = map_box["y"] + map_box["height"] / 2.0

        before_wheel = sel.get_map_transform_state(self.page, sel.ISO_USA)
        self.page.mouse.move(cx, cy)
        self.page.mouse.wheel(0, -300)
        self.page.wait_for_timeout(250)
        after_wheel = sel.get_map_transform_state(self.page, sel.ISO_USA)
        self.assertNotEqual(before_wheel, after_wheel, "Mouse wheel should zoom the map")

        # Drag pan
        self.page.mouse.move(cx, cy)
        self.page.mouse.down()
        self.page.mouse.move(cx + 120, cy + 60, steps=8)
        self.page.mouse.up()
        self.page.wait_for_timeout(250)
        after_drag = sel.get_map_transform_state(self.page, sel.ISO_USA)
        self.assertNotEqual(after_wheel, after_drag, "Pointer drag should pan the map")
        self.assert_clean_session()

    def test_continent_jump_buttons_reframe_map(self) -> None:
        self.open_map_app()
        initial = sel.get_map_transform_state(self.page, sel.ISO_JAPAN)

        sel.continent_button(self.page, r"歐洲|Europe").click()
        self.page.wait_for_timeout(350)
        europe_state = sel.get_map_transform_state(self.page, sel.ISO_JAPAN)
        self.assertNotEqual(initial, europe_state, "Europe button should reframe the map")

        sel.continent_button(self.page, r"亞洲|Asia").click()
        self.page.wait_for_timeout(350)
        asia_state = sel.get_map_transform_state(self.page, sel.ISO_JAPAN)
        self.assertNotEqual(europe_state, asia_state, "Asia button should reframe the map")
        self.assert_clean_session()

    def test_desktop_hover_tooltip_displays_country_info(self) -> None:
        self.open_map_app()
        sel.hover_country(self.page, sel.ISO_JAPAN)
        self.page.wait_for_timeout(200)
        tooltip = self.page.locator("[role='tooltip'], [data-tooltip], .map-tooltip, .tooltip").filter(
            has_text=re.compile(r"日本|Japan", re.I)
        )
        if tooltip.count() > 0:
            self.assertTrue(tooltip.first.is_visible())
        else:
            # Fallback: only match a visible floating overlay element (fixed/absolute or pointer-events: none),
            # never #app or full-page wrapper containers.
            floating_text = self.page.evaluate(
                """() => {
                    const els = Array.from(document.querySelectorAll('div, aside, span'));
                    for (const el of els) {
                        if (el.id === 'app' || el.tagName === 'MAIN') continue;
                        const style = getComputedStyle(el);
                        if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) {
                            continue;
                        }
                        const isFloating = (
                            style.position === 'fixed' ||
                            style.position === 'absolute' ||
                            style.pointerEvents === 'none'
                        );
                        if (!isFloating) continue;
                        const rect = el.getBoundingClientRect();
                        if (rect.width <= 0 || rect.height <= 0 || rect.width >= 500 || rect.height >= 350) {
                            continue;
                        }
                        const text = (el.innerText || '').trim();
                        if (/(日本|Japan)/i.test(text) && /(S|Full|完整|電線桿|左駕|LHT)/i.test(text)) {
                            return text;
                        }
                    }
                    return null;
                }"""
            )
            self.assertIsNotNone(
                floating_text,
                "Hovering Japan should show a floating tooltip element with country info",
            )
        self.assert_clean_session()


class TestAreaCCountryDataAndInlineSVGs(E2ETestCase):
    """Area C: Country Data, 9-Category Taxonomy & Inline SVG Library."""

    def test_nine_clue_categories_represented(self) -> None:
        self.open_map_app()
        body_text = self.page.locator("body").inner_text()
        # Check that category chips / controls cover the taxonomy concepts
        expected_patterns = [
            r"電線桿|Poles",
            r"路標|標誌|Signs",
            r"防撞柱|護柱|Bollards",
            r"標線|Markings",
            r"車牌|Plates",
            r"車身|Google\s*車|Car",
        ]
        matched = sum(1 for pat in expected_patterns if re.search(pat, body_text, re.I))
        self.assertGreaterEqual(matched, 4, "Category taxonomy chips should be visible in the UI")

        # Also open a rich country (Japan) and verify category tabs exist
        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        self.assertTrue(drawer.is_visible())
        tabs = sel.drawer_category_tabs(drawer)
        self.assertGreaterEqual(tabs.count(), 3, "Drawer should display category tabs")
        self.assert_clean_session()

    def test_core_countries_have_rich_multi_clue_entries(self) -> None:
        self.open_map_app()
        core_checks = [
            (sel.ISO_JAPAN, r"日本|Japan", r"鑽石|diamond|電線桿|左駕"),
            (sel.ISO_TAIWAN, r"台灣|臺灣|Taiwan", r"黃黑|電線桿|右駕|中文字"),
            (sel.ISO_KENYA, r"肯亞|肯尼亞|Kenya", r"呼吸管|snorkel|左駕"),
            (sel.ISO_BRAZIL, r"巴西|Brazil", r"葡萄牙|紅土|電線桿|右駕"),
        ]
        for iso, name_rx, clue_rx in core_checks:
            sel.click_country(self.page, iso)
            drawer = sel.get_drawer(self.page)
            self.assertTrue(drawer.is_visible(), f"Drawer should open for {iso}")
            text = drawer.inner_text()
            self.assertRegex(text, re.compile(name_rx, re.I))
            self.assertRegex(text, re.compile(clue_rx, re.I))
            sel.close_drawer_button(drawer).click()
            self.page.wait_for_timeout(150)
        self.assert_clean_session()

    def test_inline_svg_clue_diagrams_render_with_zero_broken_images(self) -> None:
        self.open_map_app()
        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        svgs = sel.drawer_clue_svgs(drawer)
        self.assertGreaterEqual(svgs.count(), 1, "Japan drawer should render inline <svg> clue diagrams")
        first_box = svgs.first.bounding_box()
        self.assertIsNotNone(first_box)
        assert first_box is not None
        self.assertGreater(first_box["width"], 20)
        self.assertGreater(first_box["height"], 20)

        broken_imgs = self.page.evaluate(
            """() => Array.from(document.querySelectorAll('img'))
                .filter(img => !img.complete || img.naturalWidth === 0)
                .map(img => img.src)"""
        )
        self.assertEqual(broken_imgs, [], f"Broken <img> elements found: {broken_imgs}")
        self.assert_clean_session()

    def test_svg_lightbox_opens_and_closes(self) -> None:
        self.open_map_app()
        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        clue_svgs = sel.drawer_clue_svgs(drawer)
        self.assertGreater(clue_svgs.count(), 0)
        clue_svgs.first.click()
        self.page.wait_for_timeout(200)

        lightbox = sel.get_lightbox_dialog(self.page)
        self.assertTrue(lightbox.is_visible(), "Clicking clue SVG should open lightbox dialog")
        enlarged_svg = lightbox.locator("svg").first
        box = enlarged_svg.bounding_box()
        self.assertIsNotNone(box)
        assert box is not None
        self.assertGreater(box["width"], 80)

        # Close via Escape
        self.page.keyboard.press("Escape")
        self.page.wait_for_timeout(200)
        self.assertFalse(lightbox.is_visible(), "Pressing Escape should close the SVG lightbox")
        self.assert_clean_session()

    def test_confusable_neighbor_vs_cards_present(self) -> None:
        self.open_map_app()
        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        text = drawer.inner_text()
        self.assertRegex(
            text,
            re.compile(r"容易混淆|易混淆|對比|VS|台灣|Taiwan|南韓|Korea", re.I),
            "Japan drawer should include confusable neighbor VS comparison",
        )
        self.assert_clean_session()


class TestAreaDDrawerSearchFiltersAndProgress(E2ETestCase):
    """Area D: Drawer, Bilingual Search, Multi-Filters & Progress."""

    def test_clicking_country_opens_drawer_with_summary_and_badges(self) -> None:
        self.open_map_app()
        sel.click_country(self.page, sel.ISO_UK)
        drawer = sel.get_drawer(self.page)
        self.assertTrue(drawer.is_visible())
        text = drawer.inner_text()
        self.assertRegex(text, re.compile(r"英國|United Kingdom", re.I))
        self.assertRegex(text, re.compile(r"左駕|LHT|Left", re.I))
        self.assertRegex(text, re.compile(r"S|A|完整|Full", re.I))
        self.assert_clean_session()

    def test_drawer_category_tabs_filter_clue_cards(self) -> None:
        self.open_map_app()
        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        tabs = sel.drawer_category_tabs(drawer)
        self.assertGreaterEqual(tabs.count(), 2)

        all_text = drawer.inner_text()
        # Click a specific non-first category tab
        tabs.nth(1).click()
        self.page.wait_for_timeout(150)
        filtered_text = drawer.inner_text()
        self.assertNotEqual(all_text, filtered_text, "Switching category tab should filter clue cards")
        self.assert_clean_session()

    def test_bilingual_search_matches_zh_en_and_clue_keywords(self) -> None:
        self.open_map_app()
        search = sel.search_input(self.page)
        self.assertTrue(search.is_visible())

        cases = [
            ("日本", sel.ISO_JAPAN, r"日本|Japan", sel.ISO_BRAZIL),
            ("Japan", sel.ISO_JAPAN, r"日本|Japan", sel.ISO_BRAZIL),
            ("鑽石", sel.ISO_JAPAN, r"日本|Japan", sel.ISO_BRAZIL),
            ("diamond", sel.ISO_JAPAN, r"日本|Japan", sel.ISO_BRAZIL),
            ("snorkel", sel.ISO_KENYA, r"肯亞|肯尼亞|Kenya", sel.ISO_JAPAN),
        ]
        for query, expected_iso, expected_name_rx, contrast_iso in cases:
            search.fill(query)
            self.page.wait_for_timeout(200)
            self.assertEqual(search.input_value(), query)

            # Check either visible search results list OR map country highlighting
            results_loc = self.page.locator(
                "[role='listbox'], [role='option'], .search-results, .search-dropdown"
            )
            results_matched = False
            for i in range(results_loc.count()):
                item = results_loc.nth(i)
                if item.is_visible() and re.search(expected_name_rx, item.inner_text(), re.I):
                    results_matched = True
                    break

            expected_opacity = float(
                sel.country_locator(self.page, expected_iso).evaluate("el => getComputedStyle(el).opacity")
            )
            contrast_opacity = float(
                sel.country_locator(self.page, contrast_iso).evaluate("el => getComputedStyle(el).opacity")
            )
            map_highlighted = expected_opacity > contrast_opacity

            self.assertTrue(
                results_matched or map_highlighted,
                f"Search query {query!r} should match {expected_iso} in visible results or highlight it on the map "
                f"(expected_opacity={expected_opacity}, contrast_opacity={contrast_opacity})",
            )

        search.fill("")
        self.assert_clean_session()

    def test_filter_chips_highlight_matching_and_dim_non_matching(self) -> None:
        self.open_map_app()
        jp_el = sel.country_locator(self.page, sel.ISO_JAPAN)
        br_el = sel.country_locator(self.page, sel.ISO_BRAZIL)

        before_br_opacity = float(br_el.evaluate("el => getComputedStyle(el).opacity"))
        # LHT filter: Japan is left-hand traffic, Brazil is right-hand traffic
        lht_chip = sel.filter_chip(self.page, r"左駕|LHT|靠左")
        lht_chip.click()
        self.page.wait_for_timeout(250)

        after_jp_opacity = float(jp_el.evaluate("el => getComputedStyle(el).opacity"))
        after_br_opacity = float(br_el.evaluate("el => getComputedStyle(el).opacity"))
        self.assertGreater(
            after_jp_opacity,
            after_br_opacity,
            f"LHT filter should keep Japan highlighted ({after_jp_opacity}) and dim Brazil ({after_br_opacity}, was {before_br_opacity})",
        )
        self.assert_clean_session()

    def test_mark_as_learned_updates_progress_counter(self) -> None:
        self.open_map_app()
        before_progress = sel.get_progress_text(self.page)

        sel.click_country(self.page, sel.ISO_TAIWAN)
        drawer = sel.get_drawer(self.page)
        learned_btn = sel.drawer_learned_button(drawer)
        learned_btn.click()
        self.page.wait_for_timeout(200)

        after_progress = sel.get_progress_text(self.page)
        self.assertNotEqual(
            before_progress,
            after_progress,
            "Marking a country as learned should update the progress counter",
        )
        self.assertRegex(after_progress, r"1\s*/")
        self.assert_clean_session()

    def test_drawer_closes_via_button_and_escape(self) -> None:
        self.open_map_app()
        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        self.assertTrue(drawer.is_visible())

        sel.close_drawer_button(drawer).click()
        self.page.wait_for_timeout(200)
        self.assertFalse(drawer.is_visible(), "Drawer should close via close button")

        sel.click_country(self.page, sel.ISO_USA)
        drawer = sel.get_drawer(self.page)
        self.assertTrue(drawer.is_visible())
        self.page.keyboard.press("Escape")
        self.page.wait_for_timeout(200)
        self.assertFalse(drawer.is_visible(), "Drawer should close via Escape key")
        self.assert_clean_session()


class TestAreaESpotTheClueQuizMode(E2ETestCase):
    """Area E: Spot-the-Clue Quiz Mode."""

    def test_enter_quiz_mode_renders_prompt_and_clue(self) -> None:
        self.open_map_app()
        sel.quiz_enter_button(self.page).click()
        self.page.wait_for_timeout(250)

        quiz = sel.get_quiz_container(self.page)
        self.assertTrue(quiz.is_visible(), "Quiz container should be visible")
        options = quiz.locator("button:not([aria-label*='關閉'])").filter(
            has_not_text=re.compile(r"下一題|Next|結束|離開|關閉|Exit|Close|×|✕", re.I)
        )
        self.assertGreaterEqual(options.count(), 3, "Quiz should present multiple country answer choices")
        self.assert_clean_session()

    def test_selecting_answer_shows_immediate_feedback(self) -> None:
        self.open_map_app()
        sel.quiz_enter_button(self.page).click()
        self.page.wait_for_timeout(200)
        quiz = sel.get_quiz_container(self.page)
        options = quiz.locator("button:not([aria-label*='關閉'])").filter(
            has_not_text=re.compile(r"下一題|Next|結束|離開|關閉|Exit|Close|×|✕", re.I)
        )
        options.first.click()
        self.page.wait_for_timeout(200)

        text = quiz.inner_text()
        self.assertRegex(
            text,
            re.compile(r"正確|答對|答錯|正解|解析|Correct|Wrong|Answer", re.I),
            "Selecting a quiz answer should show immediate feedback/explanation",
        )
        self.assert_clean_session()

    def test_answering_updates_score_or_streak(self) -> None:
        self.open_map_app()
        sel.quiz_enter_button(self.page).click()
        self.page.wait_for_timeout(200)
        quiz = sel.get_quiz_container(self.page)
        before_numbers = re.findall(r"\d+", quiz.inner_text())
        before_storage = self.page.evaluate("() => JSON.stringify(localStorage)")

        options = quiz.locator("button:not([aria-label*='關閉'])").filter(
            has_not_text=re.compile(r"下一題|Next|結束|離開|關閉|Exit|Close|×|✕", re.I)
        )
        options.first.click()
        self.page.wait_for_timeout(200)
        after_numbers = re.findall(r"\d+", quiz.inner_text())
        after_storage = self.page.evaluate("() => JSON.stringify(localStorage)")
        self.assertTrue(
            before_numbers != after_numbers or before_storage != after_storage,
            "Answering should update a visible quiz score/streak/progress counter or localStorage quiz state",
        )
        self.assert_clean_session()

    def test_advancing_to_next_question_works(self) -> None:
        self.open_map_app()
        sel.quiz_enter_button(self.page).click()
        self.page.wait_for_timeout(200)
        quiz = sel.get_quiz_container(self.page)

        options = quiz.locator("button:not([aria-label*='關閉'])").filter(
            has_not_text=re.compile(r"下一題|Next|結束|離開|關閉|Exit|Close|×|✕", re.I)
        )
        options.first.click()
        self.page.wait_for_timeout(150)

        next_btn = quiz.get_by_role("button", name=re.compile(r"下一題|Next", re.I)).first
        self.assertTrue(next_btn.is_visible())
        next_btn.click()
        self.page.wait_for_timeout(200)
        self.assertTrue(quiz.is_visible())
        self.assert_clean_session()

    def test_exiting_quiz_returns_cleanly_to_map(self) -> None:
        self.open_map_app()
        sel.quiz_enter_button(self.page).click()
        self.page.wait_for_timeout(200)
        quiz = sel.get_quiz_container(self.page)

        exit_btn = quiz.get_by_role(
            "button", name=re.compile(r"結束|離開|返回|關閉|Exit|Back|Close", re.I)
        ).first
        exit_btn.click()
        self.page.wait_for_timeout(200)

        self.assertTrue(sel.get_world_map_svg(self.page).is_visible())
        self.assert_clean_session()


if __name__ == "__main__":
    unittest.main()
