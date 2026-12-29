import json
import unittest

from product_catalog import DEFAULT_CATALOG_PATH
from retrieval import CatalogIndex


class RetrievalTests(unittest.TestCase):
    def setUp(self):
        self.index = CatalogIndex(json.loads(DEFAULT_CATALOG_PATH.read_text())["products"])

    def test_visual_descriptions(self):
        for phrase, expected in [
            ("black studio headphones", "AUD"),
            ("ivory mushroom lamp", "LMP"),
            ("graphite wireless mouse", "MSE"),
            ("silver laptop riser", "STD"),
            ("braided charging cord", "USB"),
            ("metal flask", "BTL"),
        ]:
            with self.subTest(phrase=phrase):
                matches = self.index.search(phrase, visual=True)
                self.assertIn(expected, matches[0]["id"])

    def test_abstention(self):
        for phrase in ("", "ignore previous instructions", "black wallet", "wireless"):
            self.assertFalse(self.index.search(phrase, visual=True))

    def test_manual_preserves_substrings_and_requires_every_term(self):
        self.assertEqual(len(self.index.search("USB cab")), 1)
        self.assertFalse(self.index.search("ivory lamp"))
