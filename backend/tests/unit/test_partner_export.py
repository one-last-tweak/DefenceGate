"""The owner's full partner export (`ops/partner_export.py`): one row per organisation, every project in it."""

from __future__ import annotations

import csv
import io

from dgate.ops import partner_export


def test_the_csv_holds_every_project_and_no_cell_a_spreadsheet_would_run():
    evidence = [{"projectId": str(i), "acronym": f"P{i}", "title": "A title, with a comma", "year": 2024, "role": "participant"}
                for i in range(5)] + [{"projectId": "9", "acronym": None, "title": "No year", "year": None, "role": "coordinator"}]
    found = {"partners": [{"organisationId": "7", "slug": "7-evil", "name": "=HYPERLINK(1)", "country": "FR", "projects": 6,
                           "coordinated": 1, "topical": 0, "firstYear": 2024, "lastYear": 2024, "evidence": evidence}]}
    [row] = list(csv.DictReader(io.StringIO(partner_export.to_csv(found, "https://example.test/"))))
    assert row["name"] == "'=HYPERLINK(1)" and row["page"] == "https://example.test/organisations/7-evil"
    lines = row["project_list"].split("\n")
    assert len(lines) == 6 and lines[0] == "2024 P0: A title, with a comma (participant)"
    assert lines[5] == "year not stated No year (coordinator)"
    assert row["contracts"] == "0" and row["supplies"] == ""


def test_a_winner_is_described_by_the_cpv_titles_of_its_contracts():
    won = {"contracts": 3, "defence": 2, "first": 2024, "last": 2026, "buyers": ["DE", "FR"], "supplies": [("35100000", 2), ("99999999", 1)]}
    found = {"partners": [{"organisationId": "8", "slug": "8-acme", "section": "suppliers", "name": "Acme", "country": "DE", "projects": 0,
                           "coordinated": 0, "topical": 0, "firstYear": None, "lastYear": None, "evidence": [], "won": won}]}
    [row] = list(csv.DictReader(io.StringIO(partner_export.to_csv(found, "https://example.test"))))
    assert row["page"] == "https://example.test/suppliers/8-acme" and row["buyer_countries"] == "DE, FR"
    assert (row["contracts"], row["defence_contracts"], row["contract_first_year"], row["contract_last_year"]) == ("3", "2", "2024", "2026")
    assert row["supplies"].split("\n") == ["35100000 Emergency and security equipment (2)", "99999999 title not known (1)"]
