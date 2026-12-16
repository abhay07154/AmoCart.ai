"""Adapter over the existing, tested business logic (retrieval.py, discovery.py).

Phase 1 reuses these modules unchanged so behaviour matches Flask exactly. They move into the
package once Flask is retired.
"""
from __future__ import annotations

import json
import sys
from dataclasses import dataclass
from pathlib import Path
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
    from discovery import Discovery
    from retrieval import CatalogIndex

    data = json.loads(Path(settings.catalog_path).read_text(encoding="utf-8"))
    products = data["products"]
    fields = ("id", "name", "category", "recorded_sale_price_paise")
    public = {p["id"]: {k: p[k] for k in fields} for p in products}
    synthetic = "Synthetic" in data["source"]["name"]
    discovery_products: dict[str, Any] = dict(public)
    if settings.archive:
        archive = json.loads(Path(settings.archive).read_text(encoding="utf-8"))
        for row in archive["products"]:
            discovery_products.setdefault(row["id"], {**row, "archive": True})
    return Catalog(data["source"], synthetic, public, CatalogIndex(products),
                   Discovery(discovery_products, synthetic))
