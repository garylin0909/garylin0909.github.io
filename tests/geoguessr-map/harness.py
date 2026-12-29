"""Test harness for opaque-box Playwright E2E tests against the static repo."""

from __future__ import annotations

import sys
from pathlib import Path

_THIS_DIR = Path(__file__).resolve().parent
if "selectors" not in sys.modules:
    _orig_sys_path = list(sys.path)
    sys.path = [p for p in sys.path if Path(p or ".").resolve() != _THIS_DIR]
    import selectors as _stdlib_selectors  # noqa: F401
    sys.path = _orig_sys_path

import functools
import http.server
import importlib.util
import threading
import unittest
from types import ModuleType
from typing import Any
from urllib.parse import urlparse

from playwright.sync_api import Browser, BrowserContext, Page, Playwright, sync_playwright

REPO_ROOT = Path(__file__).resolve().parents[2]
CHROME_BIN = "/usr/bin/google-chrome"

DESKTOP_VIEWPORT = {"width": 1280, "height": 800}
MOBILE_VIEWPORT = {"width": 390, "height": 844}


def load_selectors() -> ModuleType:
    """Load sibling selectors.py without colliding with Python's stdlib selectors module."""
    mod_name = "geoguessr_map_selectors"
    if mod_name in globals():
        return globals()[mod_name]  # type: ignore[return-value]
    spec = importlib.util.spec_from_file_location(mod_name, Path(__file__).with_name("selectors.py"))
    if spec is None or spec.loader is None:
        raise ImportError("Could not load selectors.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    """Static file handler that suppresses noisy stdout request logs."""

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


class LiveRepoServer:
    """Ephemeral localhost HTTP server serving the repository root."""

    def __init__(self, directory: Path = REPO_ROOT) -> None:
        self.directory = Path(directory)
        self._server: http.server.ThreadingHTTPServer | None = None
        self._thread: threading.Thread | None = None

    @property
    def port(self) -> int:
        if self._server is None:
            raise RuntimeError("LiveRepoServer is not started")
        return int(self._server.server_address[1])

    @property
    def base_url(self) -> str:
        return f"http://127.0.0.1:{self.port}"

    def start(self) -> "LiveRepoServer":
        if self._server is not None:
            return self
        handler = functools.partial(_QuietHandler, directory=str(self.directory))
        self._server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self._server.daemon_threads = True
        self._thread = threading.Thread(
            target=self._server.serve_forever,
            kwargs={"poll_interval": 0.1},
            daemon=True,
        )
        self._thread.start()
        return self

    def stop(self) -> None:
        if self._server is not None:
            self._server.shutdown()
            self._server.server_close()
            self._server = None
        if self._thread is not None:
            self._thread.join(timeout=3.0)
            self._thread = None

    def __enter__(self) -> "LiveRepoServer":
        return self.start()

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.stop()


class E2ETestCase(unittest.TestCase):
    """Base unittest.TestCase managing Playwright, Chrome, and network/error guards."""

    server: LiveRepoServer
    _playwright: Playwright
    browser: Browser
    viewport: dict[str, int] = DESKTOP_VIEWPORT

    @classmethod
    def setUpClass(cls) -> None:
        super().setUpClass()
        cls.server = LiveRepoServer(REPO_ROOT).start()
        cls._playwright = sync_playwright().start()
        cls.browser = cls._playwright.chromium.launch(
            executable_path=CHROME_BIN,
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"],
        )

    @classmethod
    def tearDownClass(cls) -> None:
        try:
            if getattr(cls, "browser", None) is not None:
                cls.browser.close()
        finally:
            if getattr(cls, "_playwright", None) is not None:
                cls._playwright.stop()
            if getattr(cls, "server", None) is not None:
                cls.server.stop()
            super().tearDownClass()

    def setUp(self) -> None:
        super().setUp()
        self.console_errors: list[str] = []
        self.page_errors: list[str] = []
        self.http_errors: list[str] = []
        self.external_requests: list[str] = []

        self.context: BrowserContext = self.browser.new_context(viewport=self.viewport)
        self.page: Page = self._attach_listeners(self.context.new_page())

    def tearDown(self) -> None:
        try:
            if getattr(self, "context", None) is not None:
                self.context.close()
        finally:
            super().tearDown()

    def _attach_listeners(self, page: Page) -> Page:
        def on_console(msg: Any) -> None:
            if msg.type == "error":
                self.console_errors.append(msg.text)

        def on_pageerror(err: Any) -> None:
            self.page_errors.append(str(err))

        def on_response(resp: Any) -> None:
            if resp.status >= 400:
                self.http_errors.append(f"{resp.status} {resp.url}")

        def on_request(req: Any) -> None:
            parsed = urlparse(req.url)
            if parsed.scheme in ("http", "https") and parsed.hostname not in ("127.0.0.1", "localhost"):
                self.external_requests.append(req.url)

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("response", on_response)
        page.on("request", on_request)
        return page

    def new_page_with_viewport(self, viewport: dict[str, int]) -> Page:
        """Create an additional tracked page with a specific viewport."""
        ctx = self.browser.new_context(viewport=viewport)
        self.addCleanup(ctx.close)
        return self._attach_listeners(ctx.new_page())

    def open_url(self, path: str = "/geoguessr-map/", page: Page | None = None) -> Page:
        target = page or self.page
        url = f"{self.server.base_url}{path}"
        target.goto(url, wait_until="networkidle", timeout=20000)
        return target

    def open_map_app(self, page: Page | None = None) -> Page:
        target = self.open_url("/geoguessr-map/", page=page)
        target.wait_for_function(
            """() => {
                const svgs = Array.from(document.querySelectorAll('svg'));
                return svgs.some(svg => svg.querySelectorAll('path').length >= 100);
            }""",
            timeout=20000,
        )
        return target

    def assert_clean_session(self) -> None:
        """Verify zero console errors, zero uncaught page errors, zero >=400 responses, and zero external requests."""
        self.assertEqual(self.console_errors, [], f"Console errors detected: {self.console_errors}")
        self.assertEqual(self.page_errors, [], f"Uncaught page errors detected: {self.page_errors}")
        self.assertEqual(self.http_errors, [], f"HTTP >=400 responses detected: {self.http_errors}")
        self.assertEqual(
            self.external_requests,
            [],
            f"External network requests detected (must be 100% offline/local): {self.external_requests}",
        )
