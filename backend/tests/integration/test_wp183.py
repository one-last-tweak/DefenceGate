"""WP-183 against a real Postgres: the archives add the projects we do not hold and change nothing stored."""

from __future__ import annotations

import pytest

from dgate import networks
from dgate.ops import cordis_bulk
from tests.fakecordis import FakeCordis, dataset
from tests.integration import test_networks_cordis as base
from tests.unit.test_wp183 import org, package, project

pytestmark = pytest.mark.integration
env = base.env


def _stored(conn):
    return {t: conn.execute(f"SELECT * FROM {t} WHERE id = ANY(%s) ORDER BY id", (ids,)).fetchall()
            for t, ids in _stored.ids.items()}


def test_new_projects_are_added_and_nothing_stored_changes(conn, env, tmp_path):
    networks.run_cordis(sparql=FakeCordis(*dataset()).sparql())
    _stored.ids = {t: [r["id"] for r in conn.execute(f"SELECT id FROM {t}").fetchall()]
                   for t in ("project", "participation", "organisation")}
    before, counts = _stored(conn), base._counts(conn)
    paths = [package(tmp_path / "cordis-HORIZONprojects-csv.zip",
                     [project("101000001", "1001", title="Renamed", status="CLOSED"), project("101069359", "237915")],
                     [org("101000001", "111111111", "coordinator", "1"),
                      org("101069359", "111111111", "coordinator", "1000000", name="ACME RENAMED", country="BE"),
                      org("101069359", "999999999", "participant", "500000", name="NOVA OPTICS", country="IT")])]

    dry = cordis_bulk.load_new(conn, paths, out=lambda *_: None)
    assert dry["archive_new_projects"] == 1 and dry["archive_new_roles"] == 2 and dry["organisations_held_by_pic"] == 1
    assert base._counts(conn) == counts and _stored(conn) == before

    done = cordis_bulk.load_new(conn, paths, apply=True, out=lambda *_: None)
    assert (done["projects_new"], done["participations_new"], done["organisations_new"]) == (1, 2, 1)
    assert done["participations_deactivated"] == 0 and done["projects_changed"] == 0
    assert _stored(conn) == before                      # ACME keeps its name and country, project 1001 its title
    rows = conn.execute("""SELECT o.eu_pic, o.country, pa.role, pa.contribution::float AS eur FROM participation pa
                             JOIN organisation o ON o.id = pa.organisation_id JOIN project p ON p.id = pa.project_id
                            WHERE p.cordis_id = '237915' ORDER BY 1""").fetchall()
    assert [tuple(r.values()) for r in rows] == [("111111111", "FR", "coordinator", 1000000.0),
                                                ("999999999", "IT", "participant", 500000.0)]
    run = conn.execute("SELECT status FROM ingest_run ORDER BY id DESC LIMIT 1").fetchone()
    assert run["status"] == "success"

    again = cordis_bulk.load_new(conn, paths, apply=True, out=lambda *_: None)
    assert again["archive_new_projects"] == 0 and again["new"] == 0
