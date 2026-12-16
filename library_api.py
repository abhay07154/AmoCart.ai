"""Local browser-owned selections. Only opaque token digests reach the database."""

import hashlib
import re
import secrets
import time

from flask import Blueprint, g, jsonify, request

from discovery import Discovery
from origin import same_origin
from shopping import install_search
from storage import Store
from workspace_api import install_workspace

DDL = """
CREATE TABLE IF NOT EXISTS selections (
    owner TEXT NOT NULL,
    shelf TEXT NOT NULL CHECK(shelf IN ('saved','bag')),
    item TEXT NOT NULL,
    created INTEGER NOT NULL,
    PRIMARY KEY(owner,shelf,item)
);
CREATE TABLE IF NOT EXISTS workspaces (owner TEXT PRIMARY KEY, payload TEXT NOT NULL, updated BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS workspace_age ON workspaces(updated);
CREATE TABLE IF NOT EXISTS snapshots (version TEXT PRIMARY KEY, payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS quota (period TEXT PRIMARY KEY, used INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS accounts (handle TEXT PRIMARY KEY, password_hash TEXT NOT NULL, owner TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, owner TEXT NOT NULL, expires BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS selections_age ON selections(created);
"""
TTL = 30 * 86400


def install(app, source, synthetic):
    studio = {k for k, v in source.items() if not v.get("archive")}
    db = app.extensions["amocart_store"] = Store(app, DDL)
    api = Blueprint("discovery", __name__, url_prefix="/api/v1")

    @api.before_request
    def begin():
        g.start = time.perf_counter()
        g.trace = secrets.token_hex(8)
        token = request.cookies.get("amo_local", "")
        if not re.fullmatch(r"[\w-]{43}", token, re.ASCII):
            if request.method != "GET":
                return {"error": "Reload to start a new collection."}, 403
            token = g.issue = secrets.token_urlsafe(32)
        g.owner = g.digest = hashlib.sha256(token.encode()).hexdigest()

        if request.method != "GET" and not same_origin(request):
            return {"error": "Invalid origin."}, 403
        if request.cookies.get("amo_account") and request.endpoint not in (
            "discovery.offers",
            "discovery.sources",
            "discovery.identify",
        ):
            with db.transaction() as run:
                row = run(
                    "SELECT accounts.owner,handle FROM sessions JOIN accounts ON sessions.owner=accounts.owner WHERE digest=? AND expires>?",
                    (g.digest, int(time.time())),
                ).fetchone()
            if row:
                g.owner, g.handle = row
            else:
                g.issue = secrets.token_urlsafe(32)
                g.owner = g.digest = hashlib.sha256(g.issue.encode()).hexdigest()
                if request.method != "GET":
                    return {"error": "Session expired. Reload before saving."}, 409
        g.generation = hashlib.sha256((g.digest + g.owner).encode()).hexdigest()[:32]
        expected = request.headers.get("X-Workspace")
        if expected is not None and expected != g.generation:
            return {"error": "Session changed. Reload before saving."}, 409

    @api.after_request
    def finish(response):
        if hasattr(g, "issue"):
            response.set_cookie(
                "amo_local",
                g.issue,
                max_age=TTL,
                httponly=True,
                secure=request.is_secure,
                samesite="Strict",
                path="/api/v1",
            )
            response.set_cookie(
                "amo_account",
                "1",
                max_age=TTL if hasattr(g, "handle") else 0,
                httponly=True,
                secure=request.is_secure,
                samesite="Strict",
                path="/api/v1",
            )
        response.headers["Cache-Control"] = "private, no-store"
        response.headers["X-Request-ID"] = g.trace
        response.headers["Server-Timing"] = (
            f"app;dur={(time.perf_counter() - g.start) * 1000:.2f}"
        )
        return response

    listings = install_search(app, api, db)
    merged = source.copy()
    for item in listings:
        if item["paise"] is not None:
            merged[item["id"]] = {
                "name": item["name"],
                "recorded_sale_price_paise": item["paise"],
                "category": source.get(item["id"], {}).get("category", item["store"]),
                "archive": True,
            }
    index = Discovery(merged, synthetic)
    for key in studio & index.items.keys():
        index.items[key]["studio"] = True
    for item in listings:
        if item["id"] in index.items:
            index.items[item["id"]].update(
                url=item["url"],
                image=item["image"],
                source=item["store"]
                + " · Historical · "
                + (item["date"] or "Date unknown"),
            )
    install_workspace(api, db, index.items, studio, TTL)
    from identity import install_identity

    install_identity(api, db, TTL)

    def snapshot(conn):
        data = {"bag": [], "saved": []}
        for shelf, key in conn(
            "SELECT shelf,item FROM selections WHERE owner=? AND created>? ORDER BY created DESC",
            (g.owner, int(time.time()) - TTL),
        ):
            if key in index.items:
                data[shelf].append(index.items[key])
        return data

    class CollectionFull(Exception):
        pass

    @api.errorhandler(CollectionFull)
    def full(_):
        return {"error": "Collection full. Remove an item first."}, 409

    @api.route("/library", methods=["GET", "PUT"])
    def library():
        with db.transaction(g.owner if request.method == "PUT" else None) as conn:
            if request.method == "PUT":
                data = request.get_json(silent=True)
                if not isinstance(data, dict) or set(data) != {"ids", "active", "list"}:
                    return {"error": "Invalid request."}, 400
                ids, shelf = data["ids"], data["list"]
                if (
                    shelf not in ("bag", "saved")
                    or type(data["active"]) is not bool
                    or not isinstance(ids, list)
                    or not 1 <= len(ids) <= 18
                    or not all(isinstance(k, str) and k in index.items for k in ids)
                    or len(set(ids)) != len(ids)
                ):
                    return {"error": "Invalid selection."}, 400

                now = int(time.time())
                conn("DELETE FROM selections WHERE created<=?", (now - TTL,))
                for key in ids:
                    if data["active"]:
                        conn(
                            "INSERT INTO selections VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
                            (g.owner, shelf, key, now),
                        )
                    else:
                        conn(
                            "DELETE FROM selections WHERE owner=? AND shelf=? AND item=?",
                            (g.owner, shelf, key),
                        )
                count = conn(
                    "SELECT count(*) FROM selections WHERE owner=?", (g.owner,)
                ).fetchone()
                if count and count[0] > 200:
                    raise CollectionFull()
            return jsonify(snapshot(conn))

    @api.get("/references")
    def references():
        return jsonify(
            [item for item in index.items.values() if item["art"] is not None]
        )

    @api.get("/discover")
    def discover():
        q = request.args.get("q", "").strip()
        order = request.args.get("sort", "best")
        kind = request.args.get("kind", "")
        try:
            ceiling = int(request.args.get("limit", "100000000"))
            offset = int(request.args.get("offset", "0"))
            if (
                len(q) > 120
                or len(kind) > 100
                or order not in ("low", "high", "best")
                or not (0 <= ceiling <= 10**8 and 0 <= offset <= 1000000)
            ):
                raise ValueError
            with db.transaction() as conn:
                saved = {p["id"] for p in snapshot(conn)["saved"]}
            result = index.rank(q, saved, ceiling * 100, kind, order, offset)
        except ValueError:
            return {"error": "Choose a valid query and price limit."}, 400
        result["kinds"] = sorted({p["kind"] for p in index.items.values()})
        return result

    app.register_blueprint(api)
    return index
