"""Bounded, read-only basket planning. Every price comes from the current catalog."""


def valid_ids(values, catalog):
    return (
        isinstance(values, list) and len(values) <= 18
        and all(isinstance(key, str) and key in catalog for key in values)
        and len(values) == len(set(values))
    )


def plan(payload, catalog):
    if not isinstance(payload, dict) or set(payload) != {"ids", "required", "limit"}:
        return None
    ids, required, limit = payload["ids"], payload["required"], payload["limit"]
    if not valid_ids(ids, catalog) or not valid_ids(required, catalog) or not ids:
        return None
    if not set(required).issubset(ids) or type(limit) is not int or not 0 <= limit <= 10**10:
        return None

    prices = {key: catalog[key]["recorded_sale_price_paise"] for key in ids}
    if any(type(price) is not int or price < 0 for price in prices.values()):
        return None
    subtotal = sum(prices[key] for key in required)
    if subtotal > limit:
        return {"picked": [], "subtotal": 0, "shortfall": subtotal - limit}

    # Equal value per item. The cheapest k optional items minimize cost at each k.
    picked = set(required)
    for key in sorted(ids, key=prices.__getitem__):
        if key in picked:
            continue
        if subtotal + prices[key] > limit:
            break
        picked.add(key)
        subtotal += prices[key]
    return {"picked": [key for key in ids if key in picked], "subtotal": subtotal, "shortfall": 0}
