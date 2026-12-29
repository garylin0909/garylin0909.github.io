"""Tier 4 E2E Tests: Real-World Application Scenarios & End-to-End Workflows."""

from __future__ import annotations

import re
import unittest

from harness import E2ETestCase, load_selectors

sel = load_selectors()


class TestTier4Workflows(E2ETestCase):
    """Realistic multi-step user journeys from landing page to mastery and quiz."""

    def test_workflow1_novice_discovers_diamond_poles_and_inspects_lightbox(self) -> None:
        self.open_map_app()
        search = sel.search_input(self.page)
        search.fill("鑽石")
        self.page.wait_for_timeout(200)

        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        self.assertTrue(drawer.is_visible())
        self.assertRegex(drawer.inner_text(), re.compile(r"鑽石|diamond", re.I))

        clue_svgs = sel.drawer_clue_svgs(drawer)
        self.assertGreater(clue_svgs.count(), 0)
        clue_svgs.first.click()
        self.page.wait_for_timeout(200)

        lightbox = sel.get_lightbox_dialog(self.page)
        self.assertTrue(lightbox.is_visible())
        self.page.keyboard.press("Escape")
        self.page.wait_for_timeout(150)
        self.assertFalse(lightbox.is_visible(), "Pressing Escape should close the SVG lightbox")
        self.assert_clean_session()

    def test_workflow2_compare_taiwan_vs_japan_confusable_neighbors(self) -> None:
        self.open_map_app()
        sel.click_country(self.page, sel.ISO_TAIWAN)
        tw_drawer = sel.get_drawer(self.page)
        tw_text = tw_drawer.inner_text()
        self.assertRegex(tw_text, re.compile(r"台灣|臺灣|Taiwan", re.I))
        self.assertRegex(tw_text, re.compile(r"右駕|RHT|Right", re.I))

        # Jump to Japan via confusable neighbor VS card
        vs_jp = tw_drawer.locator("button, a").filter(has_text=re.compile(r"日本|Japan", re.I))
        self.assertGreater(vs_jp.count(), 0, "Taiwan drawer should link to confusable neighbor Japan")
        vs_jp.first.click()
        self.page.wait_for_timeout(250)

        jp_drawer = sel.get_drawer(self.page)
        jp_text = jp_drawer.inner_text()
        self.assertRegex(jp_text, re.compile(r"日本|Japan", re.I))
        self.assertRegex(jp_text, re.compile(r"左駕|LHT|Left", re.I))
        self.assert_clean_session()

    def test_workflow3_master_multiple_countries_and_verify_persistence(self) -> None:
        self.open_map_app()
        for iso in (sel.ISO_JAPAN, sel.ISO_TAIWAN, sel.ISO_KENYA):
            sel.click_country(self.page, iso)
            drawer = sel.get_drawer(self.page)
            sel.drawer_learned_button(drawer).click()
            self.page.wait_for_timeout(120)
            sel.close_drawer_button(drawer).click()
            self.page.wait_for_timeout(120)

        self.assertRegex(sel.get_progress_text(self.page), r"3\s*/")

        # Filter by learned
        sel.filter_chip(self.page, r"已學|已掌握|Learned|Mastered").click()
        self.page.wait_for_timeout(200)
        jp_opacity = float(
            sel.country_locator(self.page, sel.ISO_JAPAN).evaluate("el => getComputedStyle(el).opacity")
        )
        br_opacity = float(
            sel.country_locator(self.page, sel.ISO_BRAZIL).evaluate("el => getComputedStyle(el).opacity")
        )
        self.assertGreater(jp_opacity, br_opacity)

        # Reload and confirm 3 / N mastery persists
        self.page.reload(wait_until="networkidle")
        self.open_map_app()
        self.assertRegex(sel.get_progress_text(self.page), r"3\s*/")
        self.assert_clean_session()

    def test_workflow4_complete_multi_question_quiz_round_and_persist_stats(self) -> None:
        self.open_map_app()
        sel.quiz_enter_button(self.page).click()
        self.page.wait_for_timeout(200)
        quiz = sel.get_quiz_container(self.page)

        for q_idx in range(3):
            options = quiz.locator("button:not([aria-label*='關閉'])").filter(
                has_not_text=re.compile(r"下一題|Next|結束|離開|關閉|Exit|Close|×|✕", re.I)
            )
            options.first.click()
            self.page.wait_for_timeout(150)
            if q_idx < 2:
                quiz.get_by_role("button", name=re.compile(r"下一題|Next", re.I)).first.click()
                self.page.wait_for_timeout(200)

        quiz.get_by_role(
            "button", name=re.compile(r"結束|離開|返回|關閉|Exit|Back|Close", re.I)
        ).first.click()
        self.page.wait_for_timeout(200)

        pre_reload_storage = self.page.evaluate(
            """() => {
                const out = {};
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    out[k] = localStorage.getItem(k);
                }
                return out;
            }"""
        )
        self.assertTrue(
            any(re.search(r"[1-9]\d*", str(v)) for v in pre_reload_storage.values()),
            f"Expected non-zero quiz stats persisted in localStorage, got {pre_reload_storage}",
        )

        # Reload and re-enter quiz to verify stats persisted in localStorage and UI
        self.page.reload(wait_until="networkidle")
        self.open_map_app()
        post_reload_storage = self.page.evaluate(
            """() => {
                const out = {};
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    out[k] = localStorage.getItem(k);
                }
                return out;
            }"""
        )
        self.assertEqual(
            pre_reload_storage,
            post_reload_storage,
            "Quiz localStorage state should persist intact across page reload",
        )

        sel.quiz_enter_button(self.page).click()
        self.page.wait_for_timeout(200)
        persisted_quiz_text = sel.get_quiz_container(self.page).inner_text()
        self.assertRegex(
            persisted_quiz_text,
            re.compile(
                r"(?:累計|已答|總題數|Total|Answered|得分|分數|Score|最高|Best|連勝|Streak)\s*[:：]?\s*[1-9]\d*|戰績\s*\d+\s*/\s*[1-9]\d*|[1-9]\d*\s*%",
                re.I,
            ),
            "Quiz UI should display non-zero persisted stats after page reload (not just static '0%'/'正確率' labels)",
        )
        self.assert_clean_session()

    def test_workflow5_full_site_journey_root_to_map_and_back(self) -> None:
        self.open_url("/")
        sel.root_geoguessr_card(self.page).click()
        self.page.wait_for_url(re.compile(r"/geoguessr-map/"), timeout=10000)
        self.open_map_app()

        sel.click_country(self.page, sel.ISO_USA)
        drawer = sel.get_drawer(self.page)
        self.assertTrue(drawer.is_visible())
        self.assertRegex(drawer.inner_text(), re.compile(r"美國|United States", re.I))
        sel.close_drawer_button(drawer).click()

        sel.back_home_link(self.page).click()
        self.page.wait_for_load_state("networkidle", timeout=10000)
        self.assertTrue(sel.root_geoguessr_card(self.page).is_visible())
        self.assert_clean_session()


if __name__ == "__main__":
    unittest.main()
