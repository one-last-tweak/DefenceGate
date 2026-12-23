"""WP-185: the EDIDP and PADR projects are stored like EDF ones, once, and counted as defence projects."""

from __future__ import annotations

from collections import Counter

import pytest

from dgate import networks
from dgate.ops import load_predecessors as lp
from dgate.sources.edf_factsheets import COUNTRIES


def test_the_data_file_is_whole():
    projects = lp.read()
    assert len({(p["year"], p["acronym"].casefold()) for p in projects}) == len(projects) == 60
    assert Counter(p["programme"] for p in projects) == {"EDIDP": 42, "PADR": 18}
    for p in projects:
        assert p["year"] in ((2019, 2020) if p["programme"] == "EDIDP" else (2017, 2018, 2019)), p["acronym"]
        assert p["title"] and p["url"].startswith("https://") and p["eu_contribution"] > 100_000, p["acronym"]
        assert p["total_cost"] is None or p["total_cost"] >= p["eu_contribution"], p["acronym"]
        assert len(p["members"]) >= 3 and all(m["name"] and m["country"] in COUNTRIES.values() for m in p["members"]), p["acronym"]
        assert sum(bool(m.get("coordinator")) for m in p["members"]) == (p["programme"] == "EDIDP"), p["acronym"]


@pytest.mark.integration
def test_a_project_is_stored_once_with_its_programme(conn):
    p = {"programme": "PADR", "year": 2018, "acronym": "TESTPADR", "title": "A test", "url": "https://example.eu/a.pdf",
         "duration_months": 24, "total_cost": None, "eu_contribution": 1500000.0,
         "members": [{"name": "WP185 ALPHA SAS", "country": "FR", "coordinator": True},
                     {"name": "WP185 BETA GMBH", "country": "DE"}]}
    first, again = Counter(), Counter()
    lp.load(conn, [p], first)
    lp.load(conn, [p], again)
    networks.refresh_organisation_network(conn)
    assert (first["projects_new"], first["participations_new"], first["organisations_new"]) == (1, 2, 2)
    assert not again["new"] and not again["changed"]
    row = conn.execute("""SELECT pr.code, p.call_year, p.acronym, p.eu_contribution, p.factsheet_url FROM project p
                            JOIN programme pr ON pr.id = p.programme_id WHERE p.acronym = 'TESTPADR'""").fetchall()
    assert [tuple(r.values()) for r in row] == [("PADR", 2018, "TESTPADR", 1500000, "https://example.eu/a.pdf")]
    roles = conn.execute("""SELECT o.display_name, pa.role, n.defence_projects FROM participation pa
                              JOIN organisation o ON o.id = pa.organisation_id
                              JOIN organisation_network n ON n.organisation_id = o.id
                             WHERE o.display_name LIKE 'WP185%' ORDER BY 1""").fetchall()
    assert [tuple(r.values()) for r in roles] == [("WP185 ALPHA SAS", "coordinator", 1), ("WP185 BETA GMBH", "participant", 1)]
