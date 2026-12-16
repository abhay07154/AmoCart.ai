"""Text-only retrieval. Untrusted merchant data never becomes HTML or a server fetch."""

import hashlib
import json
import os
import re
import time
from collections import OrderedDict, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from functools import lru_cache
from http.client import HTTPException
from pathlib import Path
from threading import Lock
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

from flask import g, request

from scripts.import_catalog import price_in_paise

POOL = ThreadPoolExecutor(max_workers=4, thread_name_prefix="offers")
STORES = {"Amazon": "www.amazon.in", "Flipkart": "www.flipkart.com"}
ALIASES = {
    "headset": "headphone",
    "earphone": "headphone",
    "notebook": "laptop",
    "sunglass": "sunglasses",
    "computermouse": "mouse",
    "purse": "handbag",
    "loudspeaker": "speaker",
    "rucksack": "backpack",
    "lampshade": "lamp",
}


def tokens(q):
    words = re.findall("[a-z0-9]+", q.lower())
    return tuple(
        dict.fromkeys(
            ALIASES.get(w, w)
            for word in words
            if (
                w := word[:-1]
                if word.endswith("s") and not word.endswith("ss")
                else word
            )
            and w not in ("a", "and", "of", "the", "for", "computer", "reflex")
        )
    )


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


def safe(url, hosts):
    try:
        parts = urlsplit(url)
        return (
            isinstance(url, str)
            and parts.scheme == "https"
            and parts.netloc in hosts
            and not re.search(r"[\s\\\x00-\x1f]", url)
        )
    except (TypeError, ValueError, AttributeError):
        return False


class Merchant:
    def __init__(self, store, rows):
        self.index = defaultdict(set)
        self.rows = []
        seen = set()
        for row in rows:
            if row["store"] != store or not safe(row["url"], [STORES[store]]):
                continue
            name = " ".join(row["name"].split())[:240]
            if not name or name.casefold() in seen or row["url"] in seen:
                continue
            seen.update([name.casefold(), row["url"]])
            image = row.get("image") or ""
            if not safe(image, ["m.media-amazon.com"]) and not re.fullmatch(
                r"https://[a-z0-9-]+\.flixcart\.com/image/[\w./%-]+", image
            ):
                image = ""
            if "flixcart.com/image/" in image:
                image = (
                    "https://rukminim2.flixcart.com/image/416/416/"
                    + image.split("/image/", 1)[1]
                )
            row["id"] = (
                row["url"].rsplit("/", 1)[-1]
                if store == "Amazon"
                else "fk-" + hashlib.sha256(row["url"].encode()).hexdigest()[:24]
            )
            words = tokens(name)
            for word in words:
                self.index[word].add(len(self.rows))
            self.rows.append((words, {**row, "name": name, "image": image}))

    def search(self, terms):
        ids = set.intersection(*(self.index.get(t, set()) for t in terms))

        if terms == ("mouse",):
            ids = {
                i
                for i in ids
                if set(self.rows[i][0])
                & {"dpi", "wired", "wireless", "optical", "bluetooth", "gaming", "usb"}
                and not set(self.rows[i][0])
                & {
                    "pad",
                    "mat",
                    "mousepad",
                    "mickey",
                    "remote",
                    "organizer",
                    "keyboard",
                    "cable",
                    "protector",
                    "receiver",
                    "hub",
                }
            }

        def score(i):
            words, row = self.rows[i]
            return (
                "lamp" in terms and "table" not in words,
                bool(
                    set(words[:7])
                    & {
                        "case",
                        "cover",
                        "cable",
                        "adapter",
                        "protector",
                        "holder",
                        "stand",
                        "charger",
                    }
                    - set(terms)
                ),
                "headphone" in terms and "headphone" not in row["name"].lower(),
                sum(words.index(t) for t in terms),
                row["paise"] is None,
                len(words),
                i,
            )

        return [self.rows[i][1] for i in sorted(ids, key=score)[:8]]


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


def install_search(app, api, db):
    file = os.getenv("AMOCART_OFFERS")
    if file == "database":
        with db.transaction() as run:
            snapshot = run(
                "SELECT payload FROM snapshots WHERE version=?", ("in-v1",)
            ).fetchone()
        rows = json.loads(snapshot[0]) if snapshot else []
    else:
        rows = json.loads(Path(file).read_text()) if file else []

    merchants = [Merchant(s, rows) for s in STORES]
    key = (
        os.getenv("AMOCART_SERPAPI_FREE_KEY")
        if os.getenv("AMOCART_FREE_ONLY") == "1"
        else None
    )
    allow = limiter(45)
    live_allow = limiter(4)
    gemini = (
        os.getenv("AMOCART_GEMINI_FREE_KEY")
        if os.getenv("AMOCART_FREE_ONLY") == "1"
        else None
    )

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
        items = lookup(terms)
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

    return [item for merchant in merchants for _, item in merchant.rows]
