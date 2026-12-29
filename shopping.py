"""Text-only retrieval. Untrusted merchant data never becomes HTML or a server fetch."""

import json
import os
import time
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from functools import lru_cache
from http.client import HTTPException
from threading import Lock
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

from flask import g, request

from product_catalog import STORES, Merchant, listings, load_merchants, read_json, safe, tokens
from scripts.import_catalog import price_in_paise

POOL = ThreadPoolExecutor(max_workers=4, thread_name_prefix="offers")


def limiter(cap):
    counters = OrderedDict()
    lock = Lock()

    def allow(key):
        period = int(time.monotonic() // 60)
        with lock:
            k = period, key
            counters[k] = counters.get(k, 0) + 1
            if len(counters) > 2048:
                counters.popitem(last=False)
            return counters[k] <= cap

    return allow


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def normalize(payload):
    seen = set()
    out = []
    for item in payload.get("shopping_results", [])[:40]:
        if not isinstance(item, dict):
            continue
        url = item.get("product_link")
        name, store = item.get("title"), item.get("source")
        if (
            not safe(url, ["www.google.com"])
            or urlsplit(url).path != "/search"
            or not isinstance(name, str)
            or not isinstance(store, str)
        ):
            continue
        if (store, name) in seen or not str(item.get("price", "")).startswith("₹"):
            continue
        seen.add((store, name))
        image = item.get("thumbnail")
        out.append(
            {
                "store": store[:60],
                "name": name[:240],
                "url": url,
                "image": image if safe(image, ["serpapi.com"]) else "",
                "paise": price_in_paise(str(item.get("extracted_price"))),
                "date": datetime.now(UTC).isoformat(timespec="minutes"),
                "shopping": True,
            }
        )
    return out[:12]


def reserve(db, period):

    with db.transaction("monthly-budget") as run:
        if not run(
            "INSERT INTO quota VALUES(?,1) ON CONFLICT(period) DO UPDATE SET used=quota.used+1 WHERE quota.used<100",
            (period,),
        ).rowcount:
            return False
    return True


def provider(db, key, q):
    if not reserve(db, datetime.now(UTC).strftime("%Y-%m")):
        return [], "Monthly limit reached."
    params = urlencode(
        {"engine": "google_shopping", "q": q, "gl": "in", "hl": "en", "api_key": key}
    )
    try:
        with build_opener(NoRedirect()).open(
            "https://serpapi.com/search.json?" + params, timeout=5
        ) as res:
            rows = normalize(json.loads(res.read(2_000_000)))
            return rows, "" if rows else "No usable INR listings."
    except (HTTPException, OSError, ValueError, TypeError, AttributeError, KeyError):
        return [], "Shopping service unavailable or quota exhausted."


def demo_offers(app, q):
    """Labelled demo products, used only when no retailer data is loaded."""
    found = app.extensions["amocart_index"].rank(q, set(), 10**10, "", "best", 0)
    return [
        {
            "id": p["id"],
            "store": "AmoCart demo",
            "name": p["name"],
            "paise": p["price"],
            "date": "Demo price",
            "url": "/?" + urlencode({"q": p["name"]}),
            "image": p.get("image", ""),
        }
        for p in found["items"][:8]
    ]


def install_search(app, api, db):
    file = os.getenv("AMOCART_OFFERS")
    if file == "database":
        with db.transaction() as run:
            snapshot = run(
                "SELECT payload FROM snapshots WHERE version=?", ("in-v1",)
            ).fetchone()
        rows = json.loads(snapshot[0]) if snapshot else []
    else:
        rows = read_json(file) if file else []

    merchants = load_merchants(rows)
    # The public prototype never calls a provider, even if a key is set by mistake.
    providers = os.getenv("AMOCART_FREE_ONLY") == "1" and not app.config.get("HOSTED")
    key = os.getenv("AMOCART_SERPAPI_FREE_KEY") if providers else None
    allow = limiter(45)
    live_allow = limiter(4)
    gemini = os.getenv("AMOCART_GEMINI_FREE_KEY") if providers else None

    @api.post("/identify")
    def identify():
        from catalog_app import JPEG_PREFIX, clean_frame
        from crop_ai import MODEL, second_opinion

        if not gemini:
            return {"error": "Cloud recognition disabled."}, 503
        data = request.get_json(silent=True)
        if (
            not isinstance(data, dict)
            or set(data) != {"crop", "consent"}
            or data["consent"] is not True
        ):
            return {"error": "Explicit crop consent required."}, 400
        frame = clean_frame(data["crop"])
        if not frame:
            return {"error": "Invalid crop."}, 400
        if not live_allow(request.remote_addr) or not reserve(
            db, datetime.now(UTC).strftime("vision-%Y-%m")
        ):
            return {"error": "Cloud limit reached. Use local search."}, 429
        label = second_opinion(gemini, frame[len(JPEG_PREFIX) :], NoRedirect())
        app.logger.info(
            json.dumps(
                {
                    "event": "vision",
                    "trace": g.trace,
                    "model": MODEL,
                    "free_tier_budget_inr": 0,
                    "matched": bool(label),
                    "ms": round(1000 * (time.perf_counter() - g.start)),
                }
            )
        )
        if not label:
            return {"error": "Cloud unavailable or uncertain. Try typing a name."}, 503
        return {"name": label}

    @lru_cache(256)
    def lookup(terms):
        jobs = [POOL.submit(m.search, terms) for m in merchants]
        groups = [j.result(timeout=2) for j in jobs]
        return [group[i] for i in range(8) for group in groups if i < len(group)]

    class Unavailable(Exception):
        pass

    @lru_cache(64)
    def fresh(q, period):
        items, message = provider(db, key, q)
        if not items:
            raise Unavailable(message)
        return items

    @api.get("/sources")
    def sources():
        return {
            "live": bool(key),
            "cloud": bool(gemini),
            "counts": {s: len(m.rows) for s, m in zip(STORES, merchants)},
        }

    @api.post("/offers")
    def offers():
        if not allow(request.remote_addr):
            return {"error": "Too many searches. Try again in a minute."}, 429
        data = request.get_json(silent=True)
        if (
            not isinstance(data, dict)
            or set(data) - {"q", "live"}
            or type(data.get("live", False)) != bool
            or not isinstance(data.get("q"), str)
            or not 1 <= len(data["q"]) <= 120
        ):
            return {"error": "Enter a product name."}, 400
        q = " ".join(data["q"].lower().split())
        terms = tokens(q)
        if not 1 <= len(terms) <= 10:
            return {"error": "Use 1–10 product keywords in English."}, 400
        items = lookup(terms) if any(m.rows for m in merchants) else demo_offers(app, q)
        msg = ""
        live = []
        if data.get("live"):
            if not key:
                msg = "Live search is disabled."
            elif not live_allow(request.remote_addr):
                msg = "Live search limit reached. Try again in a minute."
            else:
                try:
                    live = fresh(q, int(time.time() // 900))
                except Unavailable as error:
                    msg = str(error)
        app.logger.info(
            json.dumps(
                {
                    "event": "offers",
                    "trace": g.trace,
                    "historical": len(items),
                    "live": len(live),
                    "ms": round(1000 * (time.perf_counter() - g.start)),
                }
            )
        )
        return {"items": live + items, "message": msg}

    return listings(merchants)
