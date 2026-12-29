"""Deterministic content-based ranking over a catalog snapshot."""

import math
import re
from collections import Counter

# Names, INR and attributes for the generated editorial imagery. No live offers.
EDIT = [
    (
        "Marina raffia tote",
        1890,
        "Bags",
        "beach bag straw woven coastal natural travel summer carryall",
    ),
    (
        "Riviera sunglasses",
        1250,
        "Accessories",
        "black acetate shades sun eyewear beach summer travel",
    ),
    (
        "Cloud over-ear headphones",
        3490,
        "Audio",
        "ivory music flights travel listening wireless sound commute",
    ),
    (
        "Siena leather slides",
        2190,
        "Footwear",
        "tan sandals shoes beach leather summer coastal",
    ),
    (
        "Linen waistcoat",
        1690,
        "Clothing",
        "ivory vest linen shirt white top summer coastal",
    ),
    (
        "Mini hoop earrings",
        890,
        "Accessories",
        "gold jewelry jewellery hoops minimal summer",
    ),
    (
        "Steel travel flask",
        790,
        "Travel",
        "water bottle drink silver insulated flights travel",
    ),
    (
        "Vista film camera",
        7890,
        "Tech",
        "retro photography travel compact silver film analog",
    ),
]
STOP = {
    "i",
    "want",
    "me",
    "a",
    "an",
    "for",
    "the",
    "show",
    "in",
    "of",
    "with",
    "to",
    "my",
    "and",
    "some",
    "on",
    "please",
    "need",
    "find",
}
ALIASES = {
    "earphones": "headphones",
    "headset": "headphones",
    "sunnies": "sunglasses",
    "handbag": "bag",
    "vacation": "beach",
    "pictures": "photography",
    "flight": "flights",
    "workstation": "desk",
    "charger": "charging",
}


def tokens(text: str) -> set[str]:
    words: list[str] = re.findall(r"\w+", text.lower())
    return {ALIASES.get(w, w) for w in words if w not in STOP}


def dot(left, right):
    return sum(weight * right.get(k, 0) for k, weight in left.items())


class Discovery:
    def __init__(self, source, synthetic, scene=()):
        self.items = {}
        for i, (name, rupees, kind, tags) in enumerate(EDIT):
            key = f"coast-{i}"
            self.items[key] = {
                "id": key,
                "name": name,
                "price": rupees * 100,
                "kind": kind,
                "tags": tags,
                "art": i,
                "source": "Editorial demo",
            }
        codes = ["AUD", "LMP", "MSE", "STD", "USB", "BTL"]
        for key, item in source.items():
            parts = key.split("-")
            code = parts[1] if len(parts) > 1 else ""
            art = (
                codes.index(code) + 8
                if synthetic and not item.get("archive") and code in codes
                else None
            )
            price = item["recorded_sale_price_paise"]
            if key in self.items or type(price) is not int or price < 0:
                continue
            self.items[key] = {
                "id": key,
                "name": item["name"],
                "price": price,
                "kind": item["category"].split("|")[-1],
                "tags": "desk office" if art in (9, 10, 11) else "",
                "art": art,
                "source": "Studio demo"
                if synthetic and not item.get("archive")
                else "Historical INR",
            }
        self.scene = []
        for row in scene:
            item = {**row, "art": None, "source": "Scene demo"}
            self.items[row["id"]] = item
            self.scene.append(item)
        docs = {
            k: tokens(f"{p['name']} {p['kind']} {p['tags']}")
            for k, p in self.items.items()
        }
        freq = Counter(word for doc in docs.values() for word in doc)
        self.idf = {
            word: 1 + math.log((len(docs) + 1) / (n + 1)) for word, n in freq.items()
        }
        self.vectors = {k: self.vector(doc) for k, doc in docs.items()}

    def vector(self, words):
        norm = math.sqrt(sum(self.idf.get(word, 0) ** 2 for word in words)) or 1
        return {word: self.idf[word] / norm for word in words if word in self.idf}

    def rank(self, query, saved, ceiling, kind, order, offset):
        cap = re.search(r"\b(under|below|up to)\s*₹?(\d[\d,]*)", query.lower())
        if cap:
            amount = int(cap[2].replace(",", "")) * 100
            ceiling = min(ceiling, amount - int(cap[1] != "up to"))
            query = query[: cap.start()] + query[cap.end() :]
        words = tokens(query)
        target = self.vector(words)
        # Average saved-item directions, so extra favorites cannot swamp a query.
        profile = Counter()
        for key in saved:
            profile.update(self.vectors[key])
        ranked = []
        for key, vector in self.vectors.items():
            product = self.items[key]
            if product["price"] > ceiling or (kind and product["kind"] != kind):
                continue
            similarity = dot(target, vector)
            if words and not similarity:
                continue
            affinity = (
                dot(vector, profile) / max(1, len(saved)) if key not in saved else 0
            )
            score = similarity + 0.2 * affinity
            reason = "Selected for this edit"
            if similarity:
                reason = "Matches " + ", ".join(
                    sorted(target.keys() & vector.keys())[:4]
                )
            elif affinity:
                reason = "Like your saved picks · " + ", ".join(
                    sorted(profile.keys() & vector.keys())[:3]
                )
            if order == "low":
                score = -product["price"]
            elif order == "high":
                score = product["price"]
            coverage = len(target.keys() & vector.keys())
            ranked.append((score, dict(product, reason=reason), coverage))
        if len(target) > 1 and any(row[2] == len(target) for row in ranked):
            ranked = [row for row in ranked if row[2] == len(target)]
        if not words and not saved and order=="best":
            # Surface items from the opening scene before the rest of the demo.
            ranked.sort(key=lambda pair: pair[1]["art"] not in (8,9,10,11))
        ranked.sort(key=lambda pair: -pair[0])
        return {
            "items": [p for _, p, _ in ranked[offset : offset + 12]],
            "total": len(ranked),
        }
