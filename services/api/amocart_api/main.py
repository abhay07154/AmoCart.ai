import json
import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from .legacy import load_catalog
from .routers import catalog
from .settings import Settings

log = logging.getLogger("amocart.api")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    logging.basicConfig(level=settings.log_level, format="%(message)s")
    app = FastAPI(title="AmoCart.ai API", version="0.1.0", docs_url="/api/docs", openapi_url="/api/openapi.json")
    app.state.catalog = load_catalog(settings)
    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["GET"],
                       allow_headers=["x-request-id"], expose_headers=["x-request-id"])

    @app.middleware("http")
    async def boundaries(request: Request, call_next):
        rid = request.headers.get("x-request-id", "")[:64] or uuid.uuid4().hex[:16]
        started = time.perf_counter()
        response = await call_next(request)
        response.headers.update({
            "x-request-id": rid, "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
        })
        log.info(json.dumps({"event": "request", "id": rid, "method": request.method,
                             "path": request.url.path, "status": response.status_code,
                             "ms": round((time.perf_counter() - started) * 1000, 1)}))
        return response

    @app.get("/healthz", include_in_schema=False)
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(catalog.router)
    return app


app = create_app
