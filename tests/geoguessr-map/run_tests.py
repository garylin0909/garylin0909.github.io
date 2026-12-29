#!/usr/bin/env python3
"""Single-command CLI runner for GeoGuessr 世界圖鑑地圖 E2E tests."""

from __future__ import annotations

import sys
from pathlib import Path

TESTS_DIR = Path(__file__).resolve().parent
REPO_ROOT = TESTS_DIR.parents[1]

sys.path = [p for p in sys.path if Path(p or ".").resolve() != TESTS_DIR]
import selectors as _stdlib_selectors  # noqa: F401
sys.path.append(str(TESTS_DIR))

import argparse
import compileall
import unittest
import urllib.request

TIER_PATTERNS = {
    "1": "test_tier1_features.py",
    "2": "test_tier2_boundaries.py",
    "3": "test_tier3_combinations.py",
    "4": "test_tier4_workflows.py",
    "all": "test_tier*.py",
}


def count_tests_in_suite(suite: unittest.TestSuite) -> int:
    total = 0
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            total += count_tests_in_suite(item)
        else:
            total += 1
    return total


def run_self_check() -> int:
    """Verify syntax, imports, LiveRepoServer, Playwright+Chrome, and test discovery."""
    print("[self-check] 1. Compiling all Python files in tests/geoguessr-map/...")
    if not compileall.compile_dir(str(TESTS_DIR), quiet=1):
        print("[self-check] FAIL: compileall reported syntax errors")
        return 1

    print("[self-check] 2. Importing harness & selectors...")
    from playwright.sync_api import sync_playwright
    from harness import CHROME_BIN, LiveRepoServer, load_selectors

    _sel = load_selectors()
    assert hasattr(_sel, "get_world_map_svg")

    print("[self-check] 3. Starting LiveRepoServer on ephemeral port...")
    with LiveRepoServer(REPO_ROOT) as server:
        with urllib.request.urlopen(f"{server.base_url}/index.html", timeout=5) as resp:
            assert resp.status == 200, f"Expected 200 from index.html, got {resp.status}"
        print(f"[self-check]    LiveRepoServer OK at {server.base_url}")

        print("[self-check] 4. Launching Playwright + /usr/bin/google-chrome --no-sandbox...")
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=CHROME_BIN,
                headless=True,
                args=["--no-sandbox", "--disable-dev-shm-usage"],
            )
            page = browser.new_page()
            page.goto(f"{server.base_url}/index.html", wait_until="domcontentloaded", timeout=10000)
            title = page.title()
            browser.close()
        print(f"[self-check]    Chrome OK (root title: {title!r})")

    print("[self-check] 5. Discovering unittest cases per tier...")
    loader = unittest.TestLoader()
    total = 0
    for tier in ("1", "2", "3", "4"):
        suite = loader.discover(
            start_dir=str(TESTS_DIR),
            pattern=TIER_PATTERNS[tier],
            top_level_dir=str(TESTS_DIR),
        )
        n = count_tests_in_suite(suite)
        total += n
        print(f"[self-check]    Tier {tier}: {n} tests discovered")
    print(f"[self-check] PASS: {total} total tests discovered, infrastructure healthy.")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Run opaque-box E2E tests for geoguessr-map/."
    )
    parser.add_argument(
        "--tier",
        choices=["1", "2", "3", "4", "all"],
        default="all",
        help="Which test tier to run (default: all)",
    )
    parser.add_argument(
        "--self-check",
        action="store_true",
        help="Verify syntax, imports, LiveRepoServer, Chrome launch, and test discovery",
    )
    parser.add_argument(
        "-v",
        "--verbose",
        action="store_true",
        help="Verbose unittest output",
    )
    args = parser.parse_args(argv)

    if args.self_check:
        return run_self_check()

    loader = unittest.TestLoader()
    suite = loader.discover(
        start_dir=str(TESTS_DIR),
        pattern=TIER_PATTERNS[args.tier],
        top_level_dir=str(TESTS_DIR),
    )
    verbosity = 2 if args.verbose else 1
    runner = unittest.TextTestRunner(verbosity=verbosity)
    result = runner.run(suite)
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    raise SystemExit(main())
