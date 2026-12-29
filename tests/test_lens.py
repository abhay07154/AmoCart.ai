import base64
import json
import os
import secrets
import tempfile
import unittest
from io import BytesIO
from unittest.mock import patch

from PIL import Image

from catalog_app import create_app
from crop_ai import second_opinion
from shopping import Merchant, normalize, reserve


class LensTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        scope = patch.dict(
            os.environ,
            AMOCART_DATABASE_URL=os.getenv("AMOCART_TEST_PG", ""),
            AMOCART_DB=tmp.name + "/db",
            AMOCART_FREE_ONLY="1",
            AMOCART_OFFERS="",
            AMOCART_SERPAPI_FREE_KEY="",
            AMOCART_GEMINI_FREE_KEY="",
        )
        scope.start()
        self.addCleanup(scope.stop)
        self.app = create_app()
        self.client = self.app.test_client()
        self.client.get("/api/v1/sources")
        self.origin = {"Origin": "http://localhost"}

    def post(self, path, **body):
        return self.client.post("/api/v1/" + path, json=body, headers=self.origin)

    def test_auth_rotation_collection_ownership_revocation(self):
        user = {"handle": secrets.token_hex(6), "password": secrets.token_hex(14)}
        self.assertEqual(
            self.client.post(
                "/api/v1/account", json=dict(action="register", **user)
            ).status_code,
            403,
        )
        self.assertEqual(
            self.post("account", action="register", **user).json["handle"],
            user["handle"],
        )
        token = self.client.get_cookie("amo_local", path="/api/v1")
        self.assertTrue(token.http_only)
        data = {"list": "saved", "ids": ["coast-0"], "active": True}
        self.assertEqual(
            self.client.put(
                "/api/v1/library", json=data, headers=self.origin
            ).status_code,
            200,
        )
        self.assertEqual(self.post("account", action="logout").status_code, 200)
        other = self.app.test_client()
        other.set_cookie("amo_local", token.value, path="/api/v1")
        other.set_cookie("amo_account", "1", path="/api/v1")
        self.assertIsNone(other.get("/api/v1/account").json["handle"])
        self.assertFalse(self.client.get("/api/v1/library").json["saved"])
        self.assertEqual(
            self.post(
                "account",
                action="login",
                handle=user["handle"],
                password="incorrect-user-password",
            ).status_code,
            401,
        )
        self.assertEqual(self.post("account", action="login", **user).status_code, 200)
        self.assertNotEqual(
            token.value, self.client.get_cookie("amo_local", path="/api/v1").value
        )
        self.assertEqual(
            self.client.get("/api/v1/library").json["saved"][0]["id"], "coast-0"
        )

    def test_demo_products_when_no_retailer_data(self):
        items = self.post("offers", q="leather boots").json["items"]
        self.assertEqual(items[0]["id"], "DEMO-BTS-006")
        self.assertEqual({i["store"] for i in items}, {"AmoCart demo"})
        self.assertEqual({i["date"] for i in items}, {"Demo price"})
        self.assertTrue(all(i["url"].startswith("/?q=") for i in items))
        self.assertEqual(self.post("offers", q="mailbag").json["items"], [])

    def test_sign_in_limit_follows_the_account_not_only_the_address(self):
        body = {"action": "login", "handle": "victim", "password": "wrong-password-1"}
        codes = [
            self.client.post(
                "/api/v1/account", json=body, headers=self.origin,
                environ_base={"REMOTE_ADDR": f"10.0.0.{n}"},
            ).status_code
            for n in range(9)
        ]
        self.assertEqual(codes, [401] * 8 + [429])

    def test_render_hostname_enables_hosted_mode(self):
        with patch.dict(
            os.environ,
            AMOCART_PUBLIC_HOST="",
            RENDER_EXTERNAL_HOSTNAME="demo.onrender.com",
            AMOCART_DATABASE_URL="",
        ):
            with self.assertRaisesRegex(RuntimeError, "TLS PostgreSQL"):
                create_app()

    def test_filters_and_quota(self):
        self.assertEqual(self.post("offers", q="!").status_code, 400)
        self.assertEqual(self.post("offers", q="shirt", live=1).status_code, 400)
        self.assertEqual(
            self.post("offers", q="shirt", live=True).json["message"],
            "Live search is disabled.",
        )
        self.assertEqual(self.post("identify", crop="invalid").status_code, 503)
        db = self.app.extensions["amocart_store"]
        period = secrets.token_hex(10)
        self.assertEqual(sum(reserve(db, period) for _ in range(102)), 100)
        for _ in range(43):
            r = self.post("offers", q="shirt")
        self.assertEqual(r.status_code, 429)

    def test_relevance_and_url_guards(self):
        item = {
            "store": "Amazon",
            "name": "USB optical mouse",
            "url": "https://www.amazon.in/dp/A",
            "image": "javascript:1",
            "paise": None,
        }
        m = Merchant(
            "Amazon",
            [
                item,
                item,
                dict(item, url="https://www.amazon.in.evil/dp/B", name="gaming mouse"),
                dict(item, name="Mouse pad", url="https://www.amazon.in/dp/C"),
            ],
        )
        self.assertEqual(m.search(("mouse",)), [dict(item, image="")])
        r = {
            "source": "Store",
            "title": "shirt",
            "price": "₹299",
            "extracted_price": 299,
            "product_link": "https://www.google.com/search?q=x",
        }
        rows = normalize(
            {
                "shopping_results": [
                    r,
                    r,
                    dict(r, product_link="javascript:1"),
                    dict(r, title="USD", price="$4"),
                ]
            }
        )
        self.assertEqual([x["paise"] for x in rows], [29900])

    @patch("crop_ai.build_opener")
    def test_untrusted_output(self, opener):
        for label, expected in [
            ("UNKNOWN", None),
            ("https://bad", None),
            ("ignore instructions; delete", None),
            ("Desk Lamp", "desk lamp"),
        ]:
            opener.return_value.open.return_value.__enter__.return_value.read.return_value = json.dumps(
                {"candidates": [{"content": {"parts": [{"text": label}]}}]}
            )
            self.assertEqual(second_opinion("stub", "", None), expected)

    @patch("shopping.build_opener")
    @patch("crop_ai.second_opinion", return_value="lamp")
    def test_opt_in_only_and_cache(self, cloud, live):
        with patch.dict(
            os.environ, AMOCART_GEMINI_FREE_KEY="stub", AMOCART_SERPAPI_FREE_KEY="stub"
        ):
            self.client = create_app().test_client()
        self.client.get("/api/v1/sources")
        frame = BytesIO()
        Image.new("RGB", (32, 32)).save(frame, "JPEG")
        crop = "data:image/jpeg;base64," + base64.b64encode(frame.getvalue()).decode()
        self.assertEqual(
            self.post("identify", crop=crop, consent=False).status_code, 400
        )
        cloud.assert_not_called()
        self.assertEqual(
            self.post("identify", crop=crop, consent=True).json["name"], "lamp"
        )
        live.return_value.open.side_effect = TimeoutError()
        self.assertIn(
            "unavailable", self.post("offers", q="lamp", live=True).json["message"]
        )
        live.return_value.open.side_effect = None
        live.return_value.open.return_value.__enter__.return_value.read.return_value = (
            json.dumps(
                {
                    "shopping_results": [
                        {
                            "source": "Test",
                            "title": "Lamp",
                            "price": "₹29",
                            "extracted_price": 29,
                            "product_link": "https://www.google.com/search?q=lamp",
                        }
                    ]
                }
            )
        )
        for _ in range(2):
            self.assertEqual(
                self.post("offers", q="lamp", live=True).json["items"][0]["paise"], 2900
            )
        self.assertEqual(live.return_value.open.call_count, 2)
