"""Regression gate: the FastAPI endpoints must return what the Flask endpoints return."""
import pytest

QUERIES = ["", "usb", "cable", "headphones", "desk lamp", "mouse", "zzzz-no-such-thing"]


@pytest.mark.parametrize("q", QUERIES)
@pytest.mark.parametrize("mode", ["", "visual"])
def test_catalog_search_matches_flask(api, flask_client, q, mode):
    old = flask_client.get("/api/catalog", query_string={"q": q, "mode": mode}).get_json()
    new = api.get("/api/v2/catalog/search", params={"q": q, "mode": mode}).json()
    assert new["total"] == old["total"]
    assert [m["id"] for m in new["matches"]] == [m["id"] for m in old["matches"]]
    assert [m["price_paise"] for m in new["matches"]] == [
        m["recorded_sale_price_paise"] for m in old["matches"]
    ]
    assert new["suggestion"] == old["suggestion"]


@pytest.mark.parametrize(
    "params",
    [{}, {"q": "headphones"}, {"q": "lamp under 2000"}, {"sort": "low"}, {"sort": "high", "limit": "1500"},
     {"kind": "Mice"}, {"offset": "12"}, {"q": "beach bag"}],
)
def test_discover_matches_flask(api, flask_client, params):
    old = flask_client.get("/api/v1/discover", query_string=params).get_json()
    new = api.get("/api/v2/discover", params=params).json()
    assert new["total"] == old["total"]
    assert [p["id"] for p in new["items"]] == [p["id"] for p in old["items"]]
    assert [p["price_paise"] for p in new["items"]] == [p["price"] for p in old["items"]]
    assert new["kinds"] == old["kinds"]
