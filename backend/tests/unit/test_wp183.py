"""WP-183: the projects of the CORDIS archives that we do not hold, in the shape the loader reads."""

from __future__ import annotations

import csv
import io
import zipfile
from collections import Counter

from dgate.ops import cordis_bulk
from dgate.sources import cordis

PROJECT = ("id", "acronym", "status", "title", "startDate", "endDate", "totalCost", "ecMaxContribution", "topics",
           "frameworkProgramme", "masterCall", "subCall", "objective", "rcn")
ORG = ("projectID", "organisationID", "vatNumber", "name", "street", "country", "contactForm", "contentUpdateDate",
       "rcn", "role", "ecContribution")


def _write(z, name, columns, rows):
    buf = io.StringIO()
    w = csv.DictWriter(buf, columns, delimiter=";", restval="", quoting=csv.QUOTE_ALL)
    w.writeheader()
    w.writerows(rows)
    z.writestr(name, "﻿" + buf.getvalue())


def project(ga, rcn, **kw):
    return {"id": ga, "rcn": rcn, "acronym": "SOLDAC", "status": "SIGNED", "title": "Solar air capture",
            "startDate": "2022-09-01", "endDate": "2025-08-31", "totalCost": "2073781,25",
            "ecMaxContribution": "2073781,25", "topics": "HORIZON-CL5-2021-D2-01-11", "frameworkProgramme": "HORIZON",
            "masterCall": "HORIZON-CL5-2021-D2-01", "objective": "secret; words", **kw}


def org(ga, pic, role, ec, **kw):
    return {"projectID": ga, "organisationID": pic, "role": role, "ecContribution": ec, "name": f"ORG {pic}",
            "country": "FR", "street": "1 RUE X", "contactForm": "https://x.test/form", "rcn": "77",
            "contentUpdateDate": "2026-01-01", **kw}


def package(path, projects, orgs):
    with zipfile.ZipFile(path, "w") as z:
        _write(z, "project.csv", PROJECT, projects)
        _write(z, "organization.csv", ORG, orgs)
    return path


def test_a_new_project_reads_as_the_service_gave_it(tmp_path):
    p = package(tmp_path / "cordis-HORIZONprojects-csv.zip", [project("101069359", "237915")],
                [org("101069359", "912743326", "coordinator", "299250,5", country="UK")])
    a = cordis_bulk.Archive([p], set(), set(), Counter())
    rec = cordis.project_record(next(a.pages("projects"))["rows"][0])
    # the row production holds for this project, read from the service in October
    assert (rec.rcn, rec.ga_number, rec.total_cost, rec.eu_contribution, rec.duration_months) == (
        "237915", "101069359", 2073781.25, 2073781.25, 36)
    assert (rec.topic_code, rec.call_code, rec.programme) == (
        "HORIZON_HORIZON-CL5-2021-D2-01-11", "HORIZON-CL5-2021-D2-01", "HORIZON")
    role = cordis.role_record(next(a.pages("roles"))["rows"][0])
    assert (role.project_rcn, role.org_key, role.role, role.contribution) == (
        "237915", "912743326", "coordinator", 299250.5)
    assert cordis.org_record(next(a.pages("organisations"))["rows"][0]).country == "GB"


def test_only_unknown_projects_and_no_address_or_contact(tmp_path):
    p = package(tmp_path / "cordis-h2020projects-csv.zip",
                [project("101000001", "1001"), project("101000002", "1002"), project("101000003", "1003"),
                 project("shifted", "x")],
                [org("101000001", "111111111", "coordinator", "1"), org("101000002", "222222222", "coordinator", "1"),
                 org("101000003", "333333333", "coordinator", "1", name="OLD NAME", contentUpdateDate="2024-01-01"),
                 org("101000003", "333333333", "thirdParty", "0", name="NEW NAME"),
                 org("101000003", "", "participant", "5", rcn="88"),
                 org("101000003", "444444444", "23893.85", "1")])
    c = Counter()
    a = cordis_bulk.Archive([p], {"1001"}, {"101000002"}, c)       # one known by record, one by grant number
    assert [r["rcn"] for r in a.rows["projects"]] == ["1003"]
    assert {o["key"]: o["name"] for o in a.rows["organisations"]} == {"333333333": "NEW NAME", "r88": "ORG"}
    assert a.count("roles") == 3 and c["archive_roles_unreadable"] == 1 and c["archive_projects_unreadable"] == 1
    assert "RUE" not in str(a.rows) and "x.test" not in str(a.rows) and "secret" not in str(a.rows)


def test_a_stray_quote_in_the_objective_does_not_lose_the_project():
    row = {"id": "101039436", "objective": "biases", "contentUpdateDate": "performance", "rcn": 'objectives.""',
           "grantDoi": "2025-09-01 23:01:29", "keywords": "238042", None: ["false", "HORIZON.1.1"]}
    assert cordis_bulk._record_number(row) == "238042"
    assert cordis_bulk._record_number({"id": "1", "rcn": "x"}) == ""
