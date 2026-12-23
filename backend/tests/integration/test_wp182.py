"""WP-182 against a real Postgres: a winner that states the number of a merged row is the company it was merged into (Thales
Deutschland and Leonardo, 25 Nov to 23 Dec 2026: the number was inserted again and every TED award run failed)."""

from __future__ import annotations

from collections import Counter

import pytest

from dgate import awards, db, funding
from dgate.sources import BROWSER_CHECK
from tests.integration.test_wp95 import env, notice, org  # noqa: F401  (fixtures)
from tests.integration.test_wp119 import _run

pytestmark = pytest.mark.integration


def test_the_number_of_a_merged_row_leads_to_the_live_company(conn, env):  # noqa: F811
    live = org(conn, "thales deutschland", "DE", national_reg_no="812331104")
    merged = org(conn, "thales deutschland", "DE", national_reg_no="122269850")
    conn.execute("UPDATE organisation SET merged_into = %s, merge_method = 'company_number' WHERE id = %s", (live, merged))
    opp = notice(conn, "ted", "800001-2026", country="DE")
    conn.commit()
    read = awards.Read(winners=[awards.Winner(name="Thales Deutschland GmbH", country="DE", identifier="122269850")],
                       winners_seen=1)
    awards.store_notice(conn, db.source_id(conn, "ted"), {"id": opp, "cpv_codes": []}, read, None, Counter())
    conn.commit()
    assert [r["organisation_id"] for r in conn.execute("SELECT organisation_id FROM award").fetchall()] == [live]
    assert conn.execute("SELECT count(*) AS n FROM organisation WHERE country = 'DE'").fetchone()["n"] == 2


def test_a_long_refusal_keeps_its_first_day(conn):
    first = _run(conn, status="failed", fetched=0, error="no call links; the page changed shape", hours_ago=24 * 60)
    _run(conn, status="failed", fetched=0, error=f"fr_aid: {BROWSER_CHECK}", hours_ago=1)
    assert funding.run_signals(conn)["pl_ezam"]["refusedSince"] == first
