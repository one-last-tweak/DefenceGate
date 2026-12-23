"""WP-182: the French agency's site answers with a browser check instead of its pages: said as a refusal, not as a changed page."""

from __future__ import annotations

import httpx
import pytest

from dgate.funding import run_reason
from dgate.sources import BROWSER_CHECK, aid


def test_a_browser_check_in_place_of_the_page_is_a_refusal():
    page = "<html><head></head><body>This website requires JS enabled and cookies</body></html>"
    with httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(200, text=page))) as client:
        with pytest.raises(RuntimeError) as exc:
            aid.list_pages(client)
    assert BROWSER_CHECK in str(exc.value)
    kind, text = run_reason("failed", 0, 20, str(exc.value))
    assert kind == "refused" and "browsers" in text


def test_a_page_without_calls_is_still_a_changed_page():
    with httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(200, text="<main>rien</main>"))) as client:
        with pytest.raises(RuntimeError, match="changed shape"):
            aid.list_pages(client)
