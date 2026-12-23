"""WP-185: the projects of the two programmes before the European Defence Fund, EDIDP (calls of 2019 and 2020) and PADR
(calls of 2017 to 2019), from the project factsheets of the European Commission.

    python -m dgate.ops.load_predecessors            # what would be stored; writes nothing
    python -m dgate.ops.load_predecessors --yes      # store it

Both programmes are closed and their factsheets do not change, so there is no crawler and no schedule: the facts were
read once (23 December 2026) from the PDFs into `dgate/data/eu-defence-predecessors.json`. That file holds what the
factsheet states about the project and its consortium, and nothing of its technical description. A name the factsheet
abbreviates or misspells is written out in `name`, and `printed` keeps the factsheet's own words. The rows go through
the same code as an EDF factsheet. Idempotent.
"""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any

from .. import db, networks
from ..config import settings
from ..rawstore import BundleWriter, build_store
from ..sources import edf_factsheets as edf

DATA = Path(__file__).resolve().parent.parent / "data" / "eu-defence-predecessors.json"


def read() -> list[dict[str, Any]]:
    return json.loads(DATA.read_text(encoding="utf-8"))


def load(conn, projects: list[dict[str, Any]], c: Counter) -> None:
    src_id = db.source_id(conn, edf.SOURCE_CODE)
    for p in projects:
        info = edf.FileInfo(p["year"], p["acronym"], p.get("ga_number"), None, None, None, False, False)
        # the loader keeps an acronym only if the text prints it: here the acronym is the factsheet's own
        text = edf.FactsheetText("", 0, p["acronym"], p["acronym"])
        facts = {**p, "participants": [
            {"name": m["name"], "country_iso": m["country"], "role": "coordinator" if m.get("coordinator") else "participant"}
            for m in p["members"]]}
        networks.load_edf_factsheet(conn, src_id, info, p["url"], text, facts, c, programme=p["programme"])


def run(*, apply: bool = False) -> Counter:
    c: Counter = Counter()
    projects = read()
    with db.connect(settings().dsn) as conn:
        load(conn, projects, c)
        if not apply:
            conn.rollback()
            return c
        src_id = db.source_id(conn, edf.SOURCE_CODE)
        with BundleWriter(build_store(), edf.SOURCE_CODE) as writer:
            known = networks._known_hashes(conn, src_id)
            for p in projects:
                networks._land(conn, writer, src_id, edf.SOURCE_CODE, known, p, f"{p['programme']}:{p['year']}:{p['acronym']}")
            writer.drain()
        conn.commit()
        networks.refresh_organisation_network(conn)
        conn.commit()
    return c


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--yes", action="store_true", help="store the projects (default: report only)")
    a = ap.parse_args()
    print(("stored: " if a.yes else "would store: ") + str(dict(run(apply=a.yes))))


if __name__ == "__main__":
    main()
