from typing import Literal

from pydantic import BaseModel, Field

# Where a price came from. "live" is reserved for provider responses and is never produced by the
# bundled catalog. "unavailable" means no price is recorded.
PriceKind = Literal["demo", "historical", "live", "unavailable"]


class CatalogProduct(BaseModel):
    id: str
    name: str
    category: str
    price_paise: int | None = Field(description="INR in paise. Null when no price is recorded.")
    price_kind: PriceKind


class CatalogSearchResponse(BaseModel):
    matches: list[CatalogProduct]
    total: int
    suggestion: str | None = None


class DiscoverItem(BaseModel):
    id: str
    name: str
    kind: str
    tags: str
    art: int | None
    source: str
    reason: str
    price_paise: int
    price_kind: PriceKind
    image: str = ""


class DiscoverResponse(BaseModel):
    items: list[DiscoverItem]
    total: int
    kinds: list[str]
