"""Contract tests: validation, provenance honesty, headers."""

def test_health(api):
    assert api.get("/healthz").json() == {"status": "ok"}


def test_request_id_is_returned(api):
    assert api.get("/healthz").headers["x-request-id"]
    assert api.get("/healthz", headers={"x-request-id": "abc123"}).headers["x-request-id"] == "abc123"


def test_rejects_long_query(api):
    assert api.get("/api/v2/catalog/search", params={"q": "x" * 121}).status_code == 422


def test_rejects_bad_sort_and_negative_limit(api):
    assert api.get("/api/v2/discover", params={"sort": "random"}).status_code == 422
    assert api.get("/api/v2/discover", params={"limit": "-1"}).status_code == 422


def test_bundled_catalog_is_never_labelled_live(api):
    items = api.get("/api/v2/discover").json()["items"]
    assert items
    assert {p["price_kind"] for p in items} <= {"demo", "historical"}
    assert all(p["price_paise"] is None or p["price_paise"] >= 0 for p in items)


def test_catalog_prices_carry_provenance(api):
    matches = api.get("/api/v2/catalog/search", params={"q": "usb"}).json()["matches"]
    assert matches and all(m["price_kind"] == "demo" for m in matches)


def test_security_headers(api):
    h = api.get("/healthz").headers
    assert h["x-content-type-options"] == "nosniff"
    assert h["referrer-policy"] == "no-referrer"
