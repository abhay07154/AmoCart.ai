import base64
import json
import os
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from PIL import Image

from catalog_app import JPEG_PREFIX, create_app
from scripts.import_catalog import price_in_paise


class CatalogTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "catalog.json"
        path.write_text(json.dumps({
            "products": [{
                "id": "B07JW9H4J1", "name": "USB cable", "category": "Electronics",
                "recorded_sale_price_paise": 39900,
            }],
            "source": {"url": "https://example.test", "name": "Fixture", "license": "Fixture"},
            "metrics": {"unique_products": 1},
        }), encoding="utf-8")
        config = patch.dict(os.environ, {"AMOCART_CATALOG": str(path), "AMOCART_OPENAI_MODEL": ""})
        config.start()
        self.addCleanup(config.stop)

    def test_catalog_returns_historical_price_and_handles_empty_results(self):
        client = create_app().test_client()
        found = client.get("/api/catalog?q=B07JW9H4J1").get_json()
        self.assertEqual(found["matches"][0]["recorded_sale_price_paise"], 39900)
        empty = client.get("/api/catalog?q=unknown").get_json()
        self.assertEqual(empty["total"], 0)
        self.assertEqual(client.get("/api/catalog", query_string={"q": "x" * 121}).status_code, 400)

    def test_frame_rejects_external_urls_and_cross_origin(self):
        with (
            patch.dict(os.environ, AMOCART_FREE_ONLY="0"),
            patch("catalog_app.CatalogAI.from_environment") as config,
        ):
            client = create_app().test_client()
        url = "/api/scene-query"
        image = BytesIO()
        Image.new("RGB", (24, 16)).save(image, format="JPEG", comment=b"remove this comment")
        valid_shape = {"frame": JPEG_PREFIX + base64.b64encode(image.getvalue()).decode()}
        fake_jpeg = {"frame": JPEG_PREFIX + base64.b64encode(b"\xff\xd8\xffframe\xff\xd9").decode()}
        same_origin = {"Origin": "http://localhost"}
        self.assertEqual(client.post(url, json=valid_shape).status_code, 403)
        self.assertEqual(client.post(url, json={"frame": "https://example.test/image.jpg"}, headers=same_origin).status_code, 400)
        self.assertEqual(client.post(url, json={"frame": "X" * 195_001}, headers=same_origin).status_code, 413)
        self.assertEqual(client.post(url, json=fake_jpeg, headers=same_origin).status_code, 400)
        oversized = BytesIO()
        Image.new("RGB", (513, 16)).save(oversized, format="JPEG")
        oversized_frame = {"frame": JPEG_PREFIX + base64.b64encode(oversized.getvalue()).decode()}
        self.assertEqual(client.post(url, json=oversized_frame, headers=same_origin).status_code, 400)
        config.return_value.search_terms.assert_not_called()
        config.return_value.search_terms.return_value = "USB cable"
        self.assertEqual(client.post(url, json=valid_shape, headers=same_origin).json, {"q": "USB cable"})
        submitted = config.return_value.search_terms.call_args.args[1][0]["image_url"]
        self.assertNotIn(b"remove this comment", base64.b64decode(submitted[len(JPEG_PREFIX):]))

    def test_ai_stays_disabled_without_configuration(self):
        client = create_app().test_client()
        result = client.post("/api/scene-query", json={}, headers={"Origin": "http://localhost"})
        self.assertEqual(result.status_code, 503)

    def test_price_parser_stays_bounded_and_exact(self):
        self.assertEqual(price_in_paise("₹1,099.55"), 109955)
        self.assertIsNone(price_in_paise("1E999999"))
        self.assertIsNone(price_in_paise("₹99,999,999"))

    def test_default_synthetic_catalog_runs_without_env_config(self):
        with patch.dict(os.environ, {"AMOCART_CATALOG": "", "AMOCART_OPENAI_MODEL": ""}):
            client = create_app().test_client()
        health = client.get("/healthz").get_json()
        self.assertEqual(health["status"], "ok")
        self.assertGreaterEqual(health["catalog_products"], 1)
        page = client.get("/")
        self.assertEqual(page.status_code, 200)
        self.assertIn(b"AmoCart", page.data)
        found = client.get("/api/catalog?q=USB+cable").get_json()
        self.assertGreaterEqual(found["total"], 1)


    def test_untrusted_host_and_catalog_url(self):
        client = create_app().test_client()
        response = client.post("/api/scene-query", base_url="http://example.invalid",
                               headers={"Origin": "http://example.invalid"})
        self.assertEqual(response.status_code, 400)
        path = Path(os.environ["AMOCART_CATALOG"])
        data = json.loads(path.read_text())
        data["source"]["url"] = "javascript:void(0)"
        path.write_text(json.dumps(data))
        self.assertNotIn(b"javascript:", create_app().test_client().get("/studio").data)

    def test_provider_limits_and_malformed_output(self):
        from concurrent.futures import TimeoutError as FutureTimeout

        from catalog_ai import AIRequestLimit, AIUnavailable, CatalogAI

        ai = CatalogAI("", "fixture", 0, 0)
        self.addCleanup(ai.executor.shutdown)
        with patch.object(ai, "read_response", return_value=b"{}") as request:
            for _ in range(12):
                with self.assertRaises(AIUnavailable):
                    ai.search_terms("fixture", [])
            with self.assertRaises(AIRequestLimit):
                ai.search_terms("fixture", [])
            self.assertEqual(request.call_count, 12)
        ai.requests.clear()
        with patch.object(ai.executor, "submit") as submit:
            submit.return_value.result.side_effect = FutureTimeout()
            with self.assertRaises(AIUnavailable):
                ai.search_terms("fixture", [])
