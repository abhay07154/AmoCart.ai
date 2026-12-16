import os
import secrets
import tempfile
import unittest
from unittest.mock import patch

from catalog_app import create_app


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        with patch.dict(
            os.environ,
            AMOCART_DATABASE_URL=os.getenv("AMOCART_TEST_PG", ""),
            AMOCART_DB=tmp.name + "/test.db",
            AMOCART_OFFERS=os.getenv("AMOCART_TEST_OFFERS", ""),
            AMOCART_ARCHIVE="",
            AMOCART_CATALOG="",
        ):
            self.app = create_app()
        self.client = self.app.test_client()
        self.endpoint = "/api/v1/workspace"
        self.headers = {"Origin": "http://localhost"}
        self.client.get(self.endpoint)

    def change(self, **data):
        return self.client.patch(self.endpoint, headers=self.headers, json=data)

    def test_owner_state(self):
        self.assertEqual(self.change(q="lamp", sort="high").status_code, 200)
        for i in range(14):
            self.change(event={"q": f"lamp {i}", "mode": "image"})
        result = self.client.get(self.endpoint).json
        self.assertEqual(len(result["history"]), 12)
        self.assertEqual(result["sort"], "high")
        self.assertEqual(self.app.test_client().get(self.endpoint).json["history"], [])
        self.assertEqual(self.change(clear=True).json["history"], [])

    def test_reject_forgery(self):
        for data in (
            {"owner": "x"},
            {"compare": ["missing"]},
            {"q": 42},
            {"event": {"q": "x", "mode": "file", "file": "private"}},
            {"mix": ["fake"]},
            {"sort": []},
            {"compare": [{}, []]},
        ):
            self.assertEqual(self.change(**data).status_code, 400)
        self.assertEqual(
            self.client.patch(self.endpoint, json={"clear": True}).status_code, 403
        )

    def test_mix_identity(self):
        user = {"handle": secrets.token_hex(6), "password": secrets.token_hex(12)}

        def auth(action):
            self.assertEqual(
                self.client.post(
                    "/api/v1/account",
                    json={"action": action, **user},
                    headers=self.headers,
                ).status_code,
                200,
            )

        auth("register")
        ids = [self.client.get("/api/catalog").json["matches"][0]["id"]]
        self.change(mix=ids)
        self.assertEqual(len(self.change(mix=ids).json["mixes"]), 1)
        auth("logout")
        self.assertEqual(self.client.get(self.endpoint).json["mixes"], [])
        auth("login")
        self.assertEqual(self.client.get(self.endpoint).json["mixes"][0]["ids"], ids)
        self.assertFalse(self.change(remove=ids).json["mixes"])

    @unittest.skipUnless(os.getenv("AMOCART_TEST_OFFERS"), "needs snapshot")
    def test_offer_round_trip(self):
        rows = self.client.post(
            "/api/v1/offers", headers=self.headers, json={"q": "mouse"}
        ).json["items"]
        ids = [x["id"] for x in rows[:2]]
        state = self.change(compare=ids).json
        self.assertEqual([p["id"] for p in state["pair"]], ids)
        r = self.client.put(
            "/api/v1/library",
            json={"list": "saved", "active": True, "ids": ids},
            headers=self.headers,
        )
        self.assertEqual({p["id"] for p in r.json["saved"]}, set(ids))
        self.assertEqual(self.client.get("/api/v1/discover").status_code, 200)

    def test_stale_page_does_not_write_to_new_session(self):
        generation = self.client.get(self.endpoint).json["generation"]
        self.client.post(
            "/api/v1/account", json={"action": "logout"}, headers=self.headers
        )
        self.headers["X-Workspace"] = generation
        self.assertEqual(self.change(q="wrong owner").status_code, 409)
        self.assertEqual(self.client.get(self.endpoint).json["q"], "")
        self.client.set_cookie("amo_account", "1", path="/api/v1")
        self.headers.pop("X-Workspace")
        self.assertEqual(self.change(q="expired").status_code, 409)
