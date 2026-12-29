"""The one product catalogue. Flask and FastAPI both build it here, so they cannot disagree.

Deliberately free of Flask, FastAPI and database imports.
"""

import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit

from discovery import Discovery

ROOT = Path(__file__).resolve().parent
DEFAULT_CATALOG_PATH = ROOT / "data" / "demo_catalog.json"
SCENE = "data/scene_products.json"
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


def read_json(path):
    """Read a data file. Relative paths start at the repository, not the service's directory."""
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def load_merchants(rows):
    return [Merchant(store, rows) for store in STORES]


def listings(merchants):
    return [item for merchant in merchants for _, item in merchant.rows]


def load_sources(catalog_path=None, archive_path=None):
    """Return the catalogue file, its public products, the archive, and both merged by ID."""
    catalog = read_json(catalog_path or DEFAULT_CATALOG_PATH)
    fields = ("id", "name", "category", "recorded_sale_price_paise")
    public = {p["id"]: {key: p[key] for key in fields} for p in catalog["products"]}
    archive = read_json(archive_path) if archive_path else None
    source = public.copy()
    for row in archive["products"] if archive else ():
        source.setdefault(row["id"], {**row, "archive": True})
    return catalog, public, archive, source


def build_discovery(source, synthetic, offers):
    """Merge demo, archive, scene and priced retailer products into one index."""
    merged = source.copy()
    for item in offers:
        if item["paise"] is not None:
            merged[item["id"]] = {
                "name": item["name"],
                "recorded_sale_price_paise": item["paise"],
                "category": source.get(item["id"], {}).get("category", item["store"]),
                "archive": True,
            }
    index = Discovery(merged, synthetic, read_json(SCENE))
    for item in offers:
        if item["paise"] is not None and item["id"] in index.items:
            index.items[item["id"]].update(
                url=item["url"],
                image=item["image"],
                source=f"{item['store']} · Historical · {item['date'] or 'Date unknown'}",
            )
    return index


def comparable(pair):
    """Whether a price gap may be shown: only for listings with the same title.

    No product identifiers are shared between stores, so an identical normalized name is the
    only evidence available. Similar names stay incomparable: a wrong saving is worse than none.
    """
    if len(pair) != 2:
        return False
    # Punctuation stays: "M100+" and "M100" can be different models.
    first, second = (item["name"].casefold().split() for item in pair)
    return bool(first) and first == second
