"""The owner's full partner export lists what the feed cuts: every organisation, every project. The feed itself stays cut."""

from __future__ import annotations

import csv
import io

import pytest

from dgate.ops import partner_export
from tests.integration import test_wp32 as wp32

pytestmark = pytest.mark.integration

_fresh_cache = wp32._fresh_cache
client = wp32.client


def test_the_export_has_every_organisation_and_project_and_the_feed_keeps_its_limits(client, conn, dsn, tmp_path):
    projects = [wp32.project(conn, f"p{i}", category="AIR", year=2022, topic="EDF-2022-DA-AIR-X", acronym=f"P{i}") for i in range(5)]
    for i in range(60):
        wp32.join(conn, projects[0], wp32.org(conn, f"French {i:02} SA", "FR"))
    big = wp32.org(conn, "Big GmbH", "DE")
    for p in projects:
        wp32.join(conn, p, big)
    wp32.join(conn, projects[0], wp32.org(conn, "Removed SA", "FR", suppressed=True))
    conn.commit()
    cid, slug = wp32.call(conn, "edf1", "EDF-2026-DA-AIR-SPS")
    conn.commit()

    feed = wp32.partners(client, slug, limit=50)
    assert len(feed["partners"]) == 50 and max(len(p["evidence"]) for p in feed["partners"]) == 3

    def run(*args):
        out = tmp_path / "out.csv"
        assert partner_export.main(["--out", str(out), *args]) == 0
        return list(csv.DictReader(io.StringIO(out.read_bytes().decode("utf-8-sig"))))

    rows = run("--call", str(cid))
    assert len(rows) == 61 == feed["total"] and not any(r["name"] == "Removed SA" for r in rows)
    assert rows[0]["name"] == "Big GmbH" and rows[0]["projects"] == "5" and len(rows[0]["project_list"].split("\n")) == 5
    assert len(run("--call", "edf-2026-da-air-sps", "--country", "fr")) == 60      # by topic code, one country
    with pytest.raises(SystemExit):
        run("--call", "999999")
