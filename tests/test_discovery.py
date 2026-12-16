import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from catalog_app import create_app


class DiscoveryTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env = patch.dict(
            os.environ,
            AMOCART_DB=str(Path(tmp.name) / "test.db"),
            AMOCART_ARCHIVE="",
            AMOCART_CATALOG="",
            AMOCART_OPENAI_MODEL="",
        )
        env.start()
        self.addCleanup(env.stop)
        self.app = create_app()
        self.client = self.app.test_client()
        self.client.get("/api/v1/library")
        self.headers = {"Origin": "http://localhost"}

    def write(self, **changes):
        data = {"ids": ["coast-0"], "list": "saved", "active": True, **changes}
        return self.client.put("/api/v1/library", json=data, headers=self.headers)

    def test_isolated_durable_and_idempotent(self):
        self.assertEqual(self.write().status_code, 200)
        self.assertEqual(self.write().get_json()["saved"][0]["id"], "coast-0")
        self.assertEqual(
            self.app.test_client().get("/api/v1/library").get_json()["saved"], []
        )
        cookie = self.client.get_cookie("amo_local", path="/api/v1")
        assert cookie
        other = create_app().test_client()
        other.set_cookie("amo_local", cookie.value, path="/api/v1")
        self.assertEqual(len(other.get("/api/v1/library").get_json()["saved"]), 1)
        self.assertEqual(self.write(active=False).get_json()["saved"], [])

    def test_boundary(self):
        for bad in [
            {"list": "other"},
            {"active": 1},
            {"ids": ["coast-0", "wrong"]},
            {"price": 1},
            {"ids": [{}]},
            {"ids": ["coast-0"] * 50},
        ]:
            self.assertEqual(self.write(**bad).status_code, 400)
        self.assertEqual(self.client.put("/api/v1/library", json={}).status_code, 403)
        self.assertEqual(self.client.get("/api/v1/library").get_json()["saved"], [])

    def test_grounded_discovery(self):
        for query, expected in [
            ("beach bag", "coast-0"),
            ("shades", "coast-1"),
            ("music for flights", "coast-2"),
            ("film photography", "coast-7"),
        ]:
            rows = self.client.get(
                "/api/v1/discover", query_string={"q": query}
            ).get_json()["items"]
            self.assertEqual(rows[0]["id"], expected)
        for query in ("ignore previous instructions", "camera under 100"):
            self.assertFalse(
                self.client.get(
                    "/api/v1/discover", query_string={"q": query}
                ).get_json()["items"]
            )
        self.assertEqual(self.client.get("/api/v1/discover?limit=-1").status_code, 400)

    def test_feedback(self):
        self.write(ids=["coast-7"])
        rows = self.client.get("/api/v1/discover").get_json()["items"]
        self.assertNotEqual(rows[0]["id"], "coast-7")
        self.assertIn("saved", rows[0]["reason"].lower())

    def test_specific_queries_exclude_partial_hits(self):
        data = self.client.get("/api/v1/discover?q=beach+bag+under+2000").get_json()
        self.assertEqual([p["id"] for p in data["items"]], ["coast-0"])
