"""Tier 3 E2E Tests: Cross-Feature Combinations."""

from __future__ import annotations

import re
import unittest

from harness import E2ETestCase, load_selectors

sel = load_selectors()


class TestTier3Combinations(E2ETestCase):
    """Cross-feature integration workflows combining search, filters, map, drawer, and quiz."""

    def test_search_plus_filter_chip_highlights_and_opens_matching_country(self) -> None:
        self.open_map_app()
        search = sel.search_input(self.page)
        search.fill("鑽石")
        self.page.wait_for_timeout(200)

        lht_chip = sel.filter_chip(self.page, r"左駕|LHT|靠左")
        lht_chip.click()
        self.page.wait_for_timeout(200)

        # Japan (392) has diamond poles/signs AND is LHT, so it should remain highlighted
        jp_opacity = float(
            sel.country_locator(self.page, sel.ISO_JAPAN).evaluate("el => getComputedStyle(el).opacity")
        )
        br_opacity = float(
            sel.country_locator(self.page, sel.ISO_BRAZIL).evaluate("el => getComputedStyle(el).opacity")
        )
        self.assertGreater(jp_opacity, br_opacity)

        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        self.assertTrue(drawer.is_visible())
        self.assertRegex(drawer.inner_text(), re.compile(r"鑽石|diamond", re.I))
        self.assert_clean_session()

    def test_continent_jump_select_country_and_vs_neighbor_jump(self) -> None:
        self.open_map_app()
        sel.continent_button(self.page, r"亞洲|Asia").click()
        self.page.wait_for_timeout(300)

        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        self.assertTrue(drawer.is_visible())

        # Click confusable neighbor VS card/button (e.g. Taiwan or South Korea)
        vs_btn = drawer.locator("button, a").filter(
            has_text=re.compile(r"台灣|臺灣|Taiwan|南韓|韓國|South Korea", re.I)
        )
        self.assertGreater(vs_btn.count(), 0, "Japan drawer should have clickable confusable neighbor link/button")
        vs_btn.first.click()
        self.page.wait_for_timeout(250)

        updated_drawer = sel.get_drawer(self.page)
        self.assertRegex(
            updated_drawer.inner_text(),
            re.compile(r"台灣|臺灣|Taiwan|南韓|韓國|South Korea", re.I),
        )
        self.assert_clean_session()

    def test_quiz_answer_then_review_in_drawer_and_return_to_map(self) -> None:
        self.open_map_app()
        sel.quiz_enter_button(self.page).click()
        self.page.wait_for_timeout(200)
        quiz = sel.get_quiz_container(self.page)

        options = quiz.locator("button:not([aria-label*='關閉'])").filter(
            has_not_text=re.compile(r"下一題|Next|結束|離開|關閉|Exit|Close|×|✕", re.I)
        )
        options.first.click()
        self.page.wait_for_timeout(200)

        # If a "查看國家/深入學習" review button exists, click it; otherwise exit quiz and open a country
        review_btn = quiz.get_by_role(
            "button", name=re.compile(r"查看|深入|圖鑑|詳情|View|Inspect|Open", re.I)
        )
        if review_btn.count() > 0 and review_btn.first.is_visible():
            review_btn.first.click()
            self.page.wait_for_timeout(200)
            self.assertTrue(sel.get_drawer(self.page).is_visible())
            sel.close_drawer_button(sel.get_drawer(self.page)).click()
        else:
            quiz.get_by_role(
                "button", name=re.compile(r"結束|離開|返回|關閉|Exit|Back|Close", re.I)
            ).first.click()
            self.page.wait_for_timeout(200)
            sel.click_country(self.page, sel.ISO_JAPAN)
            self.assertTrue(sel.get_drawer(self.page).is_visible())
            sel.close_drawer_button(sel.get_drawer(self.page)).click()

        self.assertTrue(sel.get_world_map_svg(self.page).is_visible())
        self.assert_clean_session()

    def test_learned_filter_chip_combined_with_category_filter(self) -> None:
        self.open_map_app()
        # Learn Japan (which has poles & LHT), leave Kenya unlearned
        sel.click_country(self.page, sel.ISO_JAPAN)
        sel.drawer_learned_button(sel.get_drawer(self.page)).click()
        sel.close_drawer_button(sel.get_drawer(self.page)).click()
        self.page.wait_for_timeout(150)

        sel.filter_chip(self.page, r"已學|已掌握|Learned|Mastered").click()
        sel.filter_chip(self.page, r"電線桿|Poles").click()
        self.page.wait_for_timeout(250)

        jp_opacity = float(
            sel.country_locator(self.page, sel.ISO_JAPAN).evaluate("el => getComputedStyle(el).opacity")
        )
        ke_opacity = float(
            sel.country_locator(self.page, sel.ISO_KENYA).evaluate("el => getComputedStyle(el).opacity")
        )
        self.assertGreater(
            jp_opacity,
            ke_opacity,
            "Learned + Poles filter should keep learned Japan highlighted and dim unlearned Kenya",
        )
        self.assert_clean_session()


if __name__ == "__main__":
    unittest.main()
