"""Scene products, comparison honesty and the zero-cost default."""

import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from catalog_app import create_app

SCENE_IDS = [
    "DEMO-CAP-001", "DEMO-COT-002", "DEMO-WTC-003", "DEMO-BAG-004",
    "DEMO-GLS-005", "DEMO-BTS-006", "DEMO-VST-007", "DEMO-TIE-008",
]


def offer(store, name, slug, paise):
    host = "www.amazon.in/dp/" if store == "Amazon" else "www.flipkart.com/"
    return {"store": store, "name": name, "url": f"https://{host}{slug}", "image": "", "paise": paise, "date": "2016-01-01"}


class ProductCatalogTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        offers = Path(tmp.name) / "offers.json"
        offers.write_text(json.dumps([
            offer("Amazon", "Acme M100 Wireless Mouse", "A1", 79900),
            offer("Flipkart", "ACME M100 wireless mouse", "f1", 69900),
            offer("Flipkart", "Leather Travel Bag", "f2", 249900),
        ]))
        env = patch.dict(
            os.environ, AMOCART_DB=tmp.name + "/test.db", AMOCART_DATABASE_URL="",
            AMOCART_OFFERS=str(offers), AMOCART_ARCHIVE="", AMOCART_CATALOG="",
        )
        env.start()
        self.addCleanup(env.stop)
        self.app = create_app()
        self.client = self.app.test_client()
        self.headers = {"Origin": "http://localhost"}
        self.client.get("/api/v1/workspace")

    def compare(self, *ids):
        response = self.client.patch("/api/v1/workspace", json={"compare": list(ids)}, headers=self.headers)
        self.assertEqual(response.status_code, 200)
        return response.json

    def find(self, q):
        rows = self.client.post("/api/v1/offers", json={"q": q}, headers=self.headers).json["items"]
        return {row["store"]: row["id"] for row in rows}

    def test_every_scene_card_can_be_saved_and_reloaded(self):
        for key in SCENE_IDS:
            response = self.client.put(
                "/api/v1/library", json={"ids": [key], "list": "saved", "active": True}, headers=self.headers
            )
            self.assertEqual(response.status_code, 200, key)
        saved = self.client.get("/api/v1/library").json["saved"]
        self.assertEqual({p["id"] for p in saved}, set(SCENE_IDS))
        self.assertTrue(all("demo" in p["source"].lower() and p["image"] for p in saved))

    def test_scene_products_do_not_enter_the_studio_catalogue(self):
        self.assertEqual(self.client.get("/api/catalog").json["total"], 6)
        self.assertEqual(self.client.post("/api/selection", json=[SCENE_IDS[0]]).status_code, 400)

    def test_only_the_same_product_is_price_comparable(self):
        mice, bags = self.find("acme mouse"), self.find("travel bag")
        self.assertTrue(self.compare(mice["Amazon"], mice["Flipkart"])["comparable"])
        self.assertFalse(self.compare(mice["Amazon"], bags["Flipkart"])["comparable"])
        self.assertFalse(self.compare(mice["Amazon"])["comparable"])
        self.assertFalse(self.client.get("/api/v1/workspace").json["comparable"])

    def test_paid_ai_needs_an_explicit_opt_in(self):
        for value, calls in (("", 0), ("1", 0), ("true", 0), ("0", 1)):
            with (
                patch.dict(os.environ, AMOCART_FREE_ONLY=value),
                patch("catalog_app.CatalogAI.from_environment") as provider,
            ):
                create_app()
                self.assertEqual(provider.call_count, calls, repr(value))
        with patch.dict(os.environ), patch("catalog_app.CatalogAI.from_environment") as provider:
            os.environ.pop("AMOCART_FREE_ONLY", None)
            create_app()
            provider.assert_not_called()

    def test_punctuation_keeps_models_apart(self):
        from product_catalog import comparable

        self.assertFalse(comparable([{"name": "Acme M100+"}, {"name": "Acme M100"}]))
        self.assertTrue(comparable([{"name": "Acme  M100+"}, {"name": "ACME M100+"}]))

    def test_unpriced_offer_cannot_relabel_a_demo_product(self):
        from product_catalog import build_discovery

        row = {**offer("Amazon", "Other", "DEMO-X-1", None), "id": "DEMO-X-1"}
        source = {"DEMO-X-1": {"name": "Demo", "recorded_sale_price_paise": 100, "category": "Demo"}}
        self.assertEqual(build_discovery(source, True, [row]).items["DEMO-X-1"]["source"], "Studio demo")

    def test_malformed_price_filter_is_not_an_error(self):
        response = self.client.get("/api/v1/discover?q=bag under ,")
        self.assertEqual(response.status_code, 200)

    def test_hosted_mode_never_enables_providers(self):
        for free_only in ("0", "1"):
            with self.subTest(free_only=free_only):
                self.check_hosted(free_only)

    def check_hosted(self, free_only):
        hosted = dict(
            AMOCART_PUBLIC_HOST="demo.example", AMOCART_FREE_ONLY=free_only, AMOCART_OFFERS="",
            AMOCART_DATABASE_URL="postgresql://db.example/app?sslmode=require",
            AMOCART_OPENAI_MODEL="stub", OPENAI_API_KEY="stub",
            AMOCART_GEMINI_FREE_KEY="stub", AMOCART_SERPAPI_FREE_KEY="stub",
        )
        with (
            patch.dict(os.environ, hosted), patch("library_api.Store"),
            patch("catalog_app.CatalogAI.from_environment") as paid,
        ):
            client = create_app().test_client()
            paid.assert_not_called()
            base = "https://demo.example"
            sources = client.get("/api/v1/sources", base_url=base).json
            self.assertEqual((sources["live"], sources["cloud"]), (False, False))
            self.assertEqual(client.get("/api/v1/sources", base_url="http://demo.example").status_code, 403)
            self.assertEqual(client.get("/healthz", base_url="http://demo.example").status_code, 200)
            self.assertEqual(client.get("/healthz", base_url="https://evil.example").status_code, 400)

    def test_relative_data_paths_resolve_from_the_repository(self):
        from product_catalog import read_json

        before = Path.cwd()
        self.addCleanup(os.chdir, before)
        os.chdir(tempfile.gettempdir())
        self.assertEqual(len(read_json("data/scene_products.json")), 8)
