import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from origin import allowed_origins, same_origin


def request(origin, host="http://127.0.0.1:5312/"):
    return SimpleNamespace(headers={"Origin": origin} if origin else {}, host_url=host)


class OriginTests(unittest.TestCase):
    def test_own_origin_is_accepted(self):
        self.assertTrue(same_origin(request("http://127.0.0.1:5312")))

    def test_foreign_and_missing_origins_are_rejected_by_default(self):
        with patch.dict(os.environ, {"AMOCART_ALLOWED_ORIGINS": ""}):
            self.assertFalse(same_origin(request("http://127.0.0.1:3000")))
            self.assertFalse(same_origin(request("https://evil.example")))
            self.assertFalse(same_origin(request(None)))

    def test_only_listed_origins_are_added(self):
        with patch.dict(os.environ, {"AMOCART_ALLOWED_ORIGINS": "http://127.0.0.1:3000/, http://localhost:3000"}):
            self.assertEqual(allowed_origins(), {"http://127.0.0.1:3000", "http://localhost:3000"})
            self.assertTrue(same_origin(request("http://127.0.0.1:3000")))
            self.assertFalse(same_origin(request("https://evil.example")))
            self.assertFalse(same_origin(request("http://127.0.0.1:3001")))


if __name__ == "__main__":
    unittest.main()
