from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request

from ..legacy import Catalog
from ..schemas import (
    CatalogProduct,
    CatalogSearchResponse,
    DiscoverItem,
    DiscoverResponse,
    PriceKind,
)

router = APIRouter(prefix="/api/v2", tags=["catalog"])

Text = Annotated[str, Query(max_length=120)]


def _catalog(request: Request) -> Catalog:
    return request.app.state.catalog


def _catalog_kind(price: int | None, synthetic: bool) -> PriceKind:
    if price is None:
        return "unavailable"
    return "demo" if synthetic else "historical"


@router.get("/catalog/search", response_model=CatalogSearchResponse)
def search(request: Request, q: Text = "", mode: Literal["", "visual"] = "") -> CatalogSearchResponse:
    cat = _catalog(request)
    query = q.strip()
    found = cat.index.search(query, visual=mode == "visual")
    matches = []
    for item in found[:18]:
        row = cat.public[item["id"]]
        price = row["recorded_sale_price_paise"]
        matches.append(CatalogProduct(
            id=row["id"], name=row["name"], category=row["category"], price_paise=price,
            price_kind=_catalog_kind(price, cat.synthetic)))
    return CatalogSearchResponse(
        matches=matches, total=len(found), suggestion=None if found else cat.index.suggest(query))


def _discover_kind(source: str) -> PriceKind:
    return "demo" if "demo" in source.lower() else "historical"


def _discover_item(p: dict) -> DiscoverItem:
    return DiscoverItem(
        id=p["id"], name=p["name"], kind=p["kind"], tags=p["tags"], art=p["art"], source=p["source"],
        reason=p["reason"], price_paise=p["price"], price_kind=_discover_kind(p["source"]),
        image=p.get("image", ""))


@router.get("/scene", response_model=list[DiscoverItem])
def scene(request: Request) -> list[DiscoverItem]:
    """Demo products shown in the opening scene, in display order."""
    return [_discover_item(p) for p in _catalog(request).discovery.scene]


@router.get("/discover", response_model=DiscoverResponse)
def discover(
    request: Request,
    q: Text = "",
    sort: Literal["best", "low", "high"] = "best",
    kind: Annotated[str, Query(max_length=100)] = "",
    limit: Annotated[int, Query(ge=0, le=10**8, description="Maximum price in rupees")] = 10**8,
    offset: Annotated[int, Query(ge=0, le=1_000_000)] = 0,
) -> DiscoverResponse:
    cat = _catalog(request)
    result = cat.discovery.rank(q.strip(), set(), limit * 100, kind, sort, offset)
    items = [_discover_item(p) for p in result["items"]]
    kinds = sorted({p["kind"] for p in cat.discovery.items.values()})
    return DiscoverResponse(items=items, total=result["total"], kinds=kinds)
