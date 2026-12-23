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
