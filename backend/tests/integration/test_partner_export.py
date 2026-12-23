"""The owner's full partner export lists what the feed cuts: every organisation, every project. The feed itself stays cut."""

from __future__ import annotations

import csv
import io

import pytest

from dgate.ops import partner_export
from tests.integration import test_supplier_map as supplier_map
from tests.integration import test_wp32 as wp32

pytestmark = pytest.mark.integration

_fresh_cache = wp32._fresh_cache
client = wp32.client
env = supplier_map.env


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


def test_the_winners_of_contracts_follow_and_a_company_in_both_is_one_row(conn, env, tmp_path):
    supplier_map.run(supplier_map.scenario(conn))       # Rheinmetall 2 contracts, Nammo 2 (one medical), Indra 1, and a natural person
    supplier_map.put_notice(conn, "5-2026", cpv=("55300000",), legal=False, title="Catering")
    caterer = wp32.org(conn, "Barracks Catering GmbH", "DE")
    conn.execute("""INSERT INTO award (opportunity_id, organisation_id, supplier_country, name_as_stated, winners_in_notice, cpv_main,
                                       resolution_method, resolution_confidence)
                    SELECT id, %s, 'DE', 'Barracks Catering GmbH', 1, '55300000', 'exact', 1 FROM opportunity WHERE native_id = '5-2026'""",
                 (caterer,))
    conn.execute("UPDATE opportunity SET sig_cpv_military = FALSE, sig_buyer = TRUE WHERE native_id = '5-2026'")
    project = wp32.project(conn, "p1", category="AIR", year=2024, topic="EDF-2024-DA-AIR-X", acronym="P1")
    indra = conn.execute("SELECT id FROM organisation WHERE canonical_name = 'indra sistemas'").fetchone()["id"]
    wp32.join(conn, project, indra)
    cid, _ = wp32.call(conn, "edf1", "EDF-2026-DA-AIR-SPS")
    conn.commit()

    def run(*args):
        out = tmp_path / "out.csv"
        assert partner_export.main(["--call", str(cid), "--out", str(out), *args]) == 0
        return list(csv.DictReader(io.StringIO(out.read_bytes().decode("utf-8-sig"))))

    rows = run()
    assert [(r["organisation_id"] == str(indra), r["country"], r["projects"], r["contracts"], r["defence_contracts"]) for r in rows] == [
        (True, "ES", "1", "1", "1"), (False, "NO", "0", "2", "2"), (False, "DE", "0", "2", "2"), (False, "DE", "0", "1", "0")]
    assert rows[0]["edf_categories"] == "AIR" and "/organisations/" in rows[0]["page"] and "/suppliers/" in rows[1]["page"]
    assert "35400000 Military vehicles and associated parts (2)" in rows[2]["supplies"] and rows[2]["buyer_countries"] == "DE"
    assert not any("ne\u010das" in "".join(r.values()).lower() for r in rows)
    assert len(run("--country", "DE")) == 2
