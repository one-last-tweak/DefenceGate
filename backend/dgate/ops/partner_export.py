"""Every organisation of a funding call's area with all its projects, and every winner of a defence contract, as a CSV.

    python -m dgate.ops.partner_export --call 116 --country FR --out partners-fr.csv
    python -m dgate.ops.partner_export --call EDF-EDIP-P-2027-LS-IRA-KEC > partners.csv

Internal, never served: the public feed keeps its limits (50 organisations, 3 projects each), so the whole base is not one request
away. The rows are `partners.partners_of`, the feed's own function, without those limits: the same area, order, merged rows and
exclusions (natural persons, organisations removed on request). After them come the companies without such a project that won a
contract of the supplier map's set (`award_set`: defence scope, the last three years, legal entities only), most defence contracts
first; an organisation in both is one row. What a company does is said by the EDF categories of its projects and the CPV titles of its
contracts, never by a notice's text. Read-only session with a statement timeout. On production, as `ops/pilot_report.py`, through
the worker image:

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
from ..award_set import FROM, KEY_HASH, scope, since
from ..classify import GOODS_DEFENCE_SQL
from ..config import settings
from ..funding import make_slug
from ..normalise import redact_emails
from ..partners import partners_of
from ..sources import edf_factsheets
from ..suppliers import shown
from ..tenders import cpv_titles

# contracts: procurements won, as the supplier map counts them; defence_contracts: those the notice itself makes defence (the defence
# directive or a military product code), so a barracks caterer has 0
COLUMNS = ["organisation_id", "name", "country", "projects", "coordinated", "topical", "first_year", "last_year", "page", "project_list",
           "edf_categories", "contracts", "defence_contracts", "contract_first_year", "contract_last_year", "buyer_countries", "supplies"]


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
            f"{site_url.rstrip('/')}/{o.get('section', 'organisations')}/{o['slug']}", "\n".join(project_line(p) for p in o["evidence"]),
            ", ".join(o.get("categories") or []), *won_cells(o.get("won")))])
    return out.getvalue()


def won_cells(w: dict[str, Any] | None) -> list[Any]:
    if not w:
        return [0, 0, None, None, "", ""]
    titles = cpv_titles([c for c, _ in w["supplies"]])
    return [w["contracts"], w["defence"], w["first"], w["last"], ", ".join(w["buyers"]),
            "\n".join(f"{c} {titles.get(c, 'title not known')} ({n})" for c, n in w["supplies"])]


def winners(conn, country: str | None) -> dict[int, dict[str, Any]]:
    """Every winner of the supplier map's set, most defence contracts first, with the main CPV code of each procurement counted."""
    cond, params = scope(), {"since": since(), "country": country}
    if country:
        cond += " AND org.country = %(country)s"
    rows = conn.execute(
        f"""WITH m AS (
              SELECT org.id, org.country, org.canonical_name, count(DISTINCT {KEY_HASH}) AS contracts,
                     count(DISTINCT {KEY_HASH}) FILTER (WHERE {GOODS_DEFENCE_SQL}) AS defence,
                     extract(year FROM min(COALESCE(o.published_at, o.notice_date)))::int AS first,
                     extract(year FROM max(COALESCE(o.published_at, o.notice_date)))::int AS last,
                     array_agg(DISTINCT o.country::text ORDER BY o.country::text) FILTER (WHERE o.country IS NOT NULL) AS buyers
                {FROM} WHERE {cond} GROUP BY org.id)
            SELECT m.*, {shown()} AS shown FROM m ORDER BY defence DESC, contracts DESC, canonical_name, id""", params).fetchall()
    found = {r["id"]: {**r, "supplies": []} for r in rows}
    for r in conn.execute(
            f"""SELECT org.id, a.cpv_main AS cpv, count(DISTINCT {KEY_HASH}) AS n {FROM}
                 WHERE {cond} AND a.cpv_main IS NOT NULL GROUP BY 1, 2 ORDER BY 1, 3 DESC, 2""", params).fetchall():
        found[r["id"]]["supplies"].append((r["cpv"], r["n"]))
    return found


def edf_categories(conn, org_ids: list[int]) -> dict[int, list[str]]:
    """The capability categories of each organisation's EDF projects (the factsheets of 2021 and 2022 name none)."""
    return {r["id"]: r["categories"] for r in conn.execute(
        """SELECT COALESCE(o.merged_into, o.id) AS id, array_agg(DISTINCT pr.category ORDER BY pr.category) AS categories
             FROM organisation o JOIN participation pa ON pa.organisation_id = o.id AND pa.active
             JOIN project pr ON pr.id = pa.project_id AND pr.category IS NOT NULL
            WHERE COALESCE(o.merged_into, o.id) = ANY(%s) AND pr.source_id = (SELECT id FROM source WHERE code = %s)
            GROUP BY 1""", (org_ids, edf_factsheets.SOURCE_CODE)).fetchall()}


def export(conn, ref: str, country: str | None = None) -> dict[str, Any]:
    call = conn.execute(
        """SELECT title, topic_code FROM call WHERE (id::text = %s OR upper(topic_code) = upper(%s)) AND NOT suppressed
            ORDER BY deadline_at DESC NULLS LAST, id DESC LIMIT 1""", (ref, ref)).fetchone()
    if not call:
        raise SystemExit(f"no call with the id or topic code {ref}")
    found = partners_of(conn, call["topic_code"], country=country, title=call["title"], limit=None, per_partner=None)
    won = winners(conn, country)
    partners = [{**p, "won": won.pop(int(p["organisationId"]), None)} for p in found["partners"]]
    for i, w in won.items():
        name = redact_emails((w["shown"] or w["canonical_name"]).strip())
        partners.append({"organisationId": str(i), "slug": make_slug(i, name), "section": "suppliers", "name": name, "country": w["country"],
                         "projects": 0, "coordinated": 0, "topical": 0, "firstYear": None, "lastYear": None, "evidence": [], "won": w})
    categories = edf_categories(conn, [int(p["organisationId"]) for p in partners])
    return {**found, "partners": [{**p, "categories": categories.get(int(p["organisationId"]))} for p in partners],
            "winnersOnly": len(won)}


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
    print(f"{len(found['partners']) - found['winnersOnly']} of {found['total']} organisations ({area}), "
          f"{found['winnersOnly']} more that won a contract", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
