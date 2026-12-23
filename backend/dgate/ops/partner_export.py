"""Every organisation of a funding call's area with all its projects, as a CSV: the full list behind /v1/funding/{slug}/partners.

    python -m dgate.ops.partner_export --call 116 --country FR --out partners-fr.csv
    python -m dgate.ops.partner_export --call EDF-EDIP-P-2027-LS-IRA-KEC > partners.csv

Internal, never served: the public feed keeps its limits (50 organisations, 3 projects each), so the whole base is not one request
away. The rows are `partners.partners_of`, the feed's own function, without those limits: the same area, order, merged rows and
exclusions (natural persons, organisations removed on request). Read-only session with a statement timeout. On production, as
`ops/pilot_report.py`, through the worker image:

    docker compose -f infra/docker-compose.yml --env-file infra/.env run --rm --no-deps -T worker \
        python -m dgate.ops.partner_export --call 116 > partners.csv
"""

from __future__ import annotations

import argparse
import csv
import io
import sys
from pathlib import Path
from typing import Any

from .. import db
from ..config import settings
from ..partners import partners_of

COLUMNS = ["organisation_id", "name", "country", "projects", "coordinated", "topical", "first_year", "last_year", "page", "project_list"]


def cell(value: Any) -> Any:
    """Names and titles come from outside: a spreadsheet must not read one as a formula."""
    return "'" + value if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r") else value


def project_line(p: dict[str, Any]) -> str:
    name = ": ".join(x for x in (p["acronym"], p["title"]) if x)
    return f"{p['year'] or 'year not stated'} {name} ({p['role']})"


def to_csv(found: dict[str, Any], site_url: str) -> str:
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(COLUMNS)
    for o in found["partners"]:
        w.writerow([cell(v) for v in (
            o["organisationId"], o["name"], o["country"], o["projects"], o["coordinated"], o["topical"], o["firstYear"], o["lastYear"],
            f"{site_url.rstrip('/')}/organisations/{o['slug']}", "\n".join(project_line(p) for p in o["evidence"]))])
    return out.getvalue()


def export(conn, ref: str, country: str | None = None) -> dict[str, Any]:
    call = conn.execute(
        """SELECT title, topic_code FROM call WHERE (id::text = %s OR upper(topic_code) = upper(%s)) AND NOT suppressed
            ORDER BY deadline_at DESC NULLS LAST, id DESC LIMIT 1""", (ref, ref)).fetchone()
    if not call:
        raise SystemExit(f"no call with the id or topic code {ref}")
    return partners_of(conn, call["topic_code"], country=country, title=call["title"], limit=None, per_partner=None)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="python -m dgate.ops.partner_export", description=__doc__.split("\n\n")[0])
    ap.add_argument("--call", required=True, help="the call's id or topic code")
    ap.add_argument("--country", type=str.upper, default=None, help="ISO-2: only this country's organisations")
    ap.add_argument("--out", type=Path, default=None)
    a = ap.parse_args(argv)
    with db.connect(settings().dsn) as conn:
        conn.execute("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY")
        conn.execute("SET statement_timeout = '30s'")
        try:
            found = export(conn, a.call, a.country)
        finally:
            conn.rollback()
    doc = to_csv(found, settings().site_url).encode("utf-8-sig")     # the mark makes Excel read it as UTF-8
    if a.out:
        a.out.write_bytes(doc)
    else:
        sys.stdout.buffer.write(doc)
    area = (found["area"] or {}).get("label") or "no comparable area"
    print(f"{len(found['partners'])} of {found['total']} organisations ({area})", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
