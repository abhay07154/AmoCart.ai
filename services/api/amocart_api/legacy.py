"""Adapter over the existing, tested business logic (retrieval.py, product_catalog.py).

Phase 1 reuses these modules unchanged so behaviour matches Flask exactly. They move into the
package once Flask is retired.
"""
from __future__ import annotations

import sys
from dataclasses import dataclass
from typing import Any

from .settings import REPO_ROOT, Settings


@dataclass(frozen=True)
class Catalog:
    source: dict[str, Any]
    synthetic: bool
    public: dict[str, dict[str, Any]]
    index: Any  # retrieval.CatalogIndex
    discovery: Any  # discovery.Discovery


def load_catalog(settings: Settings) -> Catalog:
    if str(REPO_ROOT) not in sys.path:
        sys.path.insert(0, str(REPO_ROOT))
    from product_catalog import build_discovery, listings, load_merchants, load_sources, read_json
    from retrieval import CatalogIndex

    if settings.offers == "database":
        raise RuntimeError("FastAPI reads AMOCART_OFFERS from a JSON file, not from the database.")
    data, public, _, source = load_sources(settings.catalog, settings.archive)
    synthetic = "Synthetic" in data["source"]["name"]
    offers = listings(load_merchants(read_json(settings.offers))) if settings.offers else []
    return Catalog(data["source"], synthetic, public, CatalogIndex(data["products"]),
                   build_discovery(source, synthetic, offers))
