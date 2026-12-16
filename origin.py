"""Same-origin check for state-changing requests.

The browser's Origin must equal this server's own origin. When the app sits behind the Next.js
proxy (ADR 006) the proxy's origin is added explicitly through AMOCART_ALLOWED_ORIGINS. The list is
empty by default, so a standalone deployment behaves exactly as before.
"""

import os


def allowed_origins():
    raw = os.environ.get("AMOCART_ALLOWED_ORIGINS", "")
    return {item.strip().rstrip("/") for item in raw.split(",") if item.strip()}


def same_origin(request):
    origin = request.headers.get("Origin")
    return bool(origin) and (origin == request.host_url.rstrip("/") or origin in allowed_origins())
