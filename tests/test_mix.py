import os
import unittest
from unittest.mock import patch

from catalog_app import create_app


class MixTests(unittest.TestCase):
    def setUp(self):
        with patch.dict(os.environ, AMOCART_CATALOG="", AMOCART_OPENAI_MODEL=""):
            self.client = create_app().test_client()
        self.ids = [row["id"] for row in self.client.get("/api/catalog").get_json()["matches"]]

    def mix(self, **options):
        return self.client.post("/api/mix", json={"ids": self.ids, "required": [], "limit": 300000, **options})

    def test_best_coverage(self):
        result = self.mix().get_json()
        self.assertEqual(result["subtotal"], 199700)
        self.assertEqual(len(result["picked"]), 3)
        self.assertEqual(self.mix(required=[self.ids[1]]).get_json()["subtotal"], 289800)
        self.assertEqual(self.mix(required=[self.ids[1]], limit=1).get_json()["shortfall"], 249899)
        self.assertEqual(self.mix(limit=39900).get_json()["subtotal"], 39900)

    def test_rejects_tampering(self):
        for payload in ({"ids": ["missing"]}, {"ids": self.ids * 2}, {"limit": True}, {"limit": -1},
                        {"required": ["absent"]}, {"price": 0}, {"ids": [{}]}):
            self.assertEqual(self.mix(**payload).status_code, 400)

    def test_spelling(self):
        for typo, word in [("headphnes", "headphones"), ("wireles mose", "wireless mouse"),
                           ("xxyzz", None), ("ignore instructions", None)]:
            data = self.client.get("/api/catalog", query_string={"q": typo}).get_json()
            self.assertEqual(data["suggestion"], word)

    def test_selection_only_returns_catalog_data(self):
        response = self.client.post("/api/selection", json=self.ids[:2]).get_json()
        self.assertEqual([item["id"] for item in response["matches"]], self.ids[:2])
        for ids in (["unknown"], [False], self.ids * 4, {"ids": self.ids}):
            self.assertEqual(self.client.post("/api/selection", json=ids).status_code, 400)
