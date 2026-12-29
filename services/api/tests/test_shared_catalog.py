"""Flask and FastAPI must serve the same catalogue when retailer offers are configured."""
import json

import pytest
from fastapi.testclient import TestClient


@pytest.fixture
def pair(tmp_path, monkeypatch):
    rows = [
        {"store": "Amazon", "name": "Acme wireless mouse", "url": "https://www.amazon.in/dp/A1",
         "image": "https://m.media-amazon.com/a.jpg", "paise": 79900, "date": None},
        {"store": "Flipkart", "name": "Leather travel bag", "url": "https://www.flipkart.com/f1",
         "image": "", "paise": 249900, "date": "2016-01-01"},
        {"store": "Flipkart", "name": "Unpriced lamp", "url": "https://www.flipkart.com/f2",
         "image": "", "paise": None, "date": "2016-01-01"},
        {"store": "Amazon", "name": "Hostile", "url": "https://evil.test/dp/A2",
         "image": "", "paise": 1, "date": None},
    ]
    path = tmp_path / "offers.json"
    path.write_text(json.dumps(rows))
    monkeypatch.setenv("AMOCART_OFFERS", str(path))
    monkeypatch.setenv("AMOCART_DB", str(tmp_path / "test.db"))
    monkeypatch.setenv("AMOCART_CATALOG", "")
    monkeypatch.setenv("AMOCART_ARCHIVE", "")
    from catalog_app import create_app as flask_app

    from amocart_api.main import create_app as fastapi_app

    return flask_app().test_client(), TestClient(fastapi_app())


@pytest.mark.parametrize("params", [{}, {"q": "mouse"}, {"q": "leather bag"}, {"sort": "low"}, {"offset": "12"}])
def test_discover_matches_flask_with_offers(pair, params):
    flask, api = pair
    old = flask.get("/api/v1/discover", query_string=params).get_json()
    new = api.get("/api/v2/discover", params=params).json()
    assert new["total"] == old["total"]
    assert new["kinds"] == old["kinds"]
    assert [(p["id"], p["price_paise"], p["source"], p["image"]) for p in new["items"]] == [
        (p["id"], p["price"], p["source"], p.get("image", "")) for p in old["items"]
    ]


def test_offers_are_historical_and_filtered(pair):
    _, api = pair
    data = api.get("/api/v2/discover", params={"q": "mouse"}).json()
    assert [p["price_kind"] for p in data["items"] if p["id"] == "A1"] == ["historical"]
    assert api.get("/api/v2/discover").json()["total"] == 24  # 22 demo products and two priced offers


def test_scene_products_are_demo_priced_and_savable(pair):
    flask, api = pair
    items = api.get("/api/v2/scene").json()
    assert len(items) == 8
    assert {p["price_kind"] for p in items} == {"demo"}
    assert all(p["image"].startswith("/assets/") and p["reason"] for p in items)
    flask.get("/api/v1/library")
    saved = flask.put("/api/v1/library", headers={"Origin": "http://localhost"},
                      json={"ids": [p["id"] for p in items], "list": "saved", "active": True})
    assert saved.status_code == 200


def test_database_offers_fail_loudly(monkeypatch):
    from amocart_api.main import create_app

    monkeypatch.setenv("AMOCART_OFFERS", "database")
    with pytest.raises(RuntimeError, match="AMOCART_OFFERS"):
        create_app()
