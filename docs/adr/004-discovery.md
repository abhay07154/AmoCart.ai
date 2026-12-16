# Discovery, on-device matching and durable selections

## Decision

Keep Flask as a modular application. Serve a new strict TypeScript storefront at / alongside /studio. The discovery index belongs to the process. The blueprint owns HTTP contracts and the SQLite file. No extra runtime services or package installs. Verified locally with Python 3.14, SQLite 3.53.4, Flask 3.1.3, TypeScript 6.0.3 and Node 24.20.0.

The previous mixes are device-local in IndexedDB. Discover favorites and bag entries use SQLite WAL with a composite key, parameterized owner filters and bounded transactions. Anonymous browser tokens are HttpOnly with Strict SameSite. Only a digest is stored. Loopback HTTP is for trusted personal machines. Cookies are shared across ports on the same hostname. Do not expose this dev service publicly. For shared hosting, require TLS, managed identity, per-principal throttles, migrations and independent review first. Consider PostgreSQL for concurrent writers or multiple app instances.

## API v1

- GET /api/v1/discover accepts q, kind, sort (best, low, high), limit in whole INR and offset. It returns up to 12 items, total and categories. IDF-weighted binary term vectors, aliases and cosine similarity rank products. Exact term coverage wins when available. Saved-item vectors influence recommendations. This is content-based ranking without a language model.
- GET /api/v1/references returns illustrated products only. Browser matching uses a 16 by 16 RGB grid and local contrast differences. It suggests three neighbors and declines nearly flat frames. The browser test checks cropped, dimmed copies of the eight editorial images. It cannot establish performance on novel photos. No image request leaves the device for this feature. The distinct optional OpenAI control sends one confirmed JPEG.
- GET /api/v1/library reads the browser collection. PUT takes list (bag or saved), ids (1 to 18 unique catalog IDs) and active (boolean). Origin checks protect writes. Repeats are idempotent. A 200-entry cap covers both lists. Prices are rehydrated from the catalog. Expired rows are hidden on read and pruned during writes. Responses include request IDs and server timing, and disallow caching.
- Roll back by serving the existing studio template at / and disabling the discovery blueprint and transfer controls. Preserve the database and archive. No changes to the historical import format.
