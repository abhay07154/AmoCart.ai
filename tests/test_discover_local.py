"""Local launcher checks use fake loopback responses and never spawn the stack."""

import io
import json
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import discover_local as local


class DiscoveryLauncherTest(unittest.TestCase):
    def test_wrong_archive_stops_before_build(self):
        archive = Path(__file__).resolve().parents[1] / "data/demo_catalog.json"
        with (
            patch("sys.argv", ["discover_local.py", "validated", str(archive)]),
            patch.object(local.subprocess, "Popen") as spawn,
            self.assertRaisesRegex(SystemExit, "reviewed snapshot"),
        ):
            local.main()
        spawn.assert_not_called()

    @patch.object(local.http.client, "HTTPConnection")
    def test_checks_early_prices_across_pages(self, connection):
        def page(index, key, amount):
            item = {
                "id": str(index),
                "name": "Mouse",
                "kind": "Mice",
                "source": "Studio demo",
                key: amount,
            }
            response = io.BytesIO(json.dumps({"total": 2, "items": [item]}).encode())
            response.status = 200
            return response

        connection.return_value.getresponse.side_effect = [
            page(1, "price", 100),
            page(2, "price", 250),
            page(1, "price_paise", 115),
            page(2, "price_paise", 250),
        ]
        flask = local.check_service("Flask", 5314, 1, 2)
        api = local.check_service("FastAPI", 8014, 2, 2)
        self.assertNotEqual(flask, api)
        self.assertEqual(flask["2"], api["2"])
