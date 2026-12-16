"""Process-local ranked keyword retrieval for short, noisy visual descriptions."""

import math
import re
from collections import defaultdict
from difflib import get_close_matches

ALIASES = {"riser": "stand", "cord": "cable", "flask": "bottle", "headset": "headphones"}
MODIFIERS = {"black", "white", "red", "grey", "silver", "metal", "wireless", "blue", "green",
             "small", "large", "dark", "light", "with", "for", "and", "the", "usb"}


def terms(text: str) -> set[str]:
    words: list[str] = re.findall(r"\w{3,}", text.casefold())
    return {ALIASES.get(token, token) for token in words}


class CatalogIndex:
    def __init__(self, products):
        self.products = products
        self.manual = []
        self.postings = defaultdict(list)
        for position, item in enumerate(products):
            text = f"{item['name']} {item['category']}"
            self.manual.append(f"{text} {item['id']}".casefold())
            for word in terms(text):
                self.postings[word].append(position)

        self.lexicon = defaultdict(list)
        for term in self.postings:
            if term.isalpha() and len(term) <= 30:
                self.lexicon[term[0]].append(term)

    def search(self, query, *, visual=False):
        if not visual:
            words = query.casefold().split()
            return [self.products[i] for i, text in enumerate(self.manual)
                    if all(word in text for word in words)]

        scores = defaultdict(float)
        candidates = set()
        for word in sorted(terms(query)):
            hits = self.postings.get(word, ())
            weight = 1 + math.log((1 + len(self.products)) / (1 + len(hits)))
            if word not in MODIFIERS:
                candidates.update(hits)
            for position in hits:
                scores[position] += weight
        ranked = sorted(candidates, key=lambda i: (-scores[i], i))
        return [self.products[i] for i in ranked]

    def suggest(self, query: str):
        """Only suggest a correction if the whole phrase resolves in the catalog."""
        words = query.casefold().split()
        if not 1 <= len(words) <= 5:
            return None
        corrected = []
        for word in words:
            if word in self.postings:
                corrected.append(word)
                continue
            if not word.isalpha() or not 4 <= len(word) <= 30:
                return None
            nearest = get_close_matches(word, self.lexicon.get(word[0], []), n=1, cutoff=0.82)
            if not nearest:
                return None
            corrected.append(nearest[0])
        phrase = " ".join(corrected)
        if phrase != query.casefold() and len(phrase) <= 120 and self.search(phrase):
            return phrase
        return None
