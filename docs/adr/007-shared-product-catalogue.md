# 007 · One product catalogue, honest comparisons, zero cost by default

Status: accepted. Refines ADR 005 and ADR 006.

## Context

Flask merged retailer offers into its catalogue and FastAPI did not, so the same search returned different products. The eight opening-scene products existed only in the web bundle, so saving them failed. Compare showed a price gap for any two products.

## Decision

1. `product_catalog.py` builds the catalogue for both services. It imports no web framework. Relative data paths resolve from the repository root.
2. Scene products live in `data/scene_products.json`. FastAPI serves them at `/api/v2/scene`, and they carry demo prices. The Studio catalogue stays at six products.
3. The server decides whether a pair is `comparable`. Only identical normalized names qualify, because the stores share no product identifier. Every other pair shows no gap, percentage or "lowest" badge.
4. Paid AI stays off unless `AMOCART_FREE_ONLY=0` is set on a local app. Hosted mode never enables it. Gemini and SerpApi still require `AMOCART_FREE_ONLY=1` and their own keys.

## Consequences

- Set the same `AMOCART_CATALOG`, `AMOCART_ARCHIVE` and `AMOCART_OFFERS` for both services.
- FastAPI reads offers from a file only. `AMOCART_OFFERS=database` stops it at startup instead of serving a smaller catalogue. Hosting FastAPI with database offers needs a separate change.
- Each service holds its own copy in memory and loads changes on restart.
- Exact names miss real matches with different wording. Labelled matching data should replace this rule.
