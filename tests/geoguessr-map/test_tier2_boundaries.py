"""Tier 2 E2E Tests: Boundary & Corner Cases."""

from __future__ import annotations

import re
import unittest

from harness import DESKTOP_VIEWPORT, MOBILE_VIEWPORT, E2ETestCase, load_selectors

sel = load_selectors()


class TestTier2Boundaries(E2ETestCase):
    """Boundary, microstate, fallback, responsive layout, and persistence tests."""

    def test_microstates_clickable_at_1x_zoom(self) -> None:
        self.open_map_app()
        microstates = [
            (sel.ISO_SINGAPORE, r"新加坡|Singapore"),
            (sel.ISO_MONACO, r"摩納哥|Monaco"),
            (sel.ISO_ANDORRA, r"安道爾|Andorra"),
            (sel.ISO_MALTA, r"馬爾他|馬耳他|Malta"),
            (sel.ISO_LUXEMBOURG, r"盧森堡|Luxembourg"),
        ]
        for iso, name_rx in microstates:
            sel.click_country(self.page, iso)
            drawer = sel.get_drawer(self.page)
            self.assertTrue(drawer.is_visible(), f"Microstate {iso} should be clickable at 1x zoom")
            self.assertRegex(drawer.inner_text(), re.compile(name_rx, re.I))
            sel.close_drawer_button(drawer).click()
            self.page.wait_for_timeout(120)
        self.assert_clean_session()

    def test_empty_and_gibberish_search_graceful_empty_state(self) -> None:
        self.open_map_app()
        search = sel.search_input(self.page)
        search.fill("zzzznonexistent999")
        self.page.wait_for_timeout(250)

        body_text = self.page.locator("body").inner_text()
        self.assertRegex(
            body_text,
            re.compile(r"查無|無結果|沒有符合|找不到|無符合|沒有結果|0\s*個|No results|Not found", re.I),
            "Gibberish search should show a graceful empty state",
        )

        # Clearing search restores normal state
        search.fill("")
        self.page.wait_for_timeout(200)
        self.assertGreaterEqual(sel.get_country_elements_count(self.page), 150)
        self.assert_clean_session()

    def test_non_street_view_fallback_countries_open_gracefully(self) -> None:
        self.open_map_app()
        for iso, name_rx in [
            (sel.ISO_NORTH_KOREA, r"北韓|朝鮮|North Korea"),
            (sel.ISO_MYANMAR, r"緬甸|Myanmar"),
        ]:
            sel.click_country(self.page, iso)
            drawer = sel.get_drawer(self.page)
            self.assertTrue(drawer.is_visible(), f"Fallback country {iso} should open drawer")
            text = drawer.inner_text()
            self.assertRegex(text, re.compile(name_rx, re.I))
            self.assertRegex(
                text,
                re.compile(r"無街景|未覆蓋|官方街景|覆蓋|No\s*Street\s*View|None|Limited", re.I),
                f"Fallback country {iso} should indicate Street View coverage status",
            )
            sel.close_drawer_button(drawer).click()
            self.page.wait_for_timeout(120)
        self.assert_clean_session()

    def test_mobile_vs_desktop_responsive_layout_and_no_overflow(self) -> None:
        # Desktop check
        self.open_map_app()
        desktop_overflow = self.page.evaluate(
            "() => document.documentElement.scrollWidth > window.innerWidth"
        )
        self.assertFalse(desktop_overflow, "Desktop viewport should have zero horizontal overflow")
        sel.click_country(self.page, sel.ISO_JAPAN)
        desktop_drawer_box = sel.get_drawer(self.page).bounding_box()
        self.assertIsNotNone(desktop_drawer_box)
        assert desktop_drawer_box is not None
        self.assertGreater(
            desktop_drawer_box["x"],
            DESKTOP_VIEWPORT["width"] * 0.35,
            "Desktop drawer should dock as a right-side panel",
        )

        # Mobile check
        mobile_page = self.new_page_with_viewport(MOBILE_VIEWPORT)
        self.open_map_app(page=mobile_page)
        mobile_overflow = mobile_page.evaluate(
            "() => document.documentElement.scrollWidth > window.innerWidth"
        )
        self.assertFalse(mobile_overflow, "Mobile viewport (390x844) should have zero horizontal overflow")
        sel.click_country(mobile_page, sel.ISO_JAPAN)
        mobile_drawer_box = sel.get_drawer(mobile_page).bounding_box()
        self.assertIsNotNone(mobile_drawer_box)
        assert mobile_drawer_box is not None
        self.assertGreater(
            mobile_drawer_box["y"],
            MOBILE_VIEWPORT["height"] * 0.15,
            "Mobile drawer should render as a bottom sheet",
        )
        self.assert_clean_session()

    def test_local_storage_persistence_across_reload(self) -> None:
        self.open_map_app()
        # Mark Japan as learned
        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        sel.drawer_learned_button(drawer).click()
        self.page.wait_for_timeout(200)
        self.assertRegex(sel.get_progress_text(self.page), r"1\s*/")

        # Reload page and verify persisted state
        self.page.reload(wait_until="networkidle")
        self.open_map_app()
        self.assertRegex(sel.get_progress_text(self.page), r"1\s*/")

        # Toggle off and verify clean update after reload
        sel.click_country(self.page, sel.ISO_JAPAN)
        drawer = sel.get_drawer(self.page)
        sel.drawer_learned_button(drawer).click()
        self.page.wait_for_timeout(200)
        self.assertRegex(sel.get_progress_text(self.page), r"0\s*/")

        self.page.reload(wait_until="networkidle")
        self.open_map_app()
        self.assertRegex(sel.get_progress_text(self.page), r"0\s*/")
        self.assert_clean_session()


if __name__ == "__main__":
    unittest.main()
