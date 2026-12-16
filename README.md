# AmoCart.ai

AmoCart.ai is a local video shopping workspace. Open a local video, save a scene timestamp, search the catalog, and add matched items to a session cart with a running subtotal.

![AmoCart.ai Discover hero in dark mode with the neon lens, floating product cards and headline](docs/readme-assets/discover-hero-dark.png)

## Current Discover UI (Next.js)

- **Neon lens hero**: the scene photo sits in a clean HD inner lens, with a thin animated outer halo and lightning rim.
- **Collapsible glass nav**: the header shows only the active tab. Hover or focus it to reveal `Lens`, `Studio`, `Compare`, and `Vault`.
- **Scene-matched results**: the `Found in frame.` cards match the objects in the hero scene and carry demo prices.
- **Clean chrome**: no separator line under the header and no telemetry text overlay. Dark and light themes are both supported.

## Video Lens

Open `/lens` for on-device video or photo recognition, editable keywords, side-by-side INR comparison and optional accounts. Use the [setup and deployment guide](docs/adr/005-lens.md) to enable historical retailer listings. A checkout without data still offers local recognition and external store search. The comparison panel does not invent listings.

## Supported entry point (`catalog_app.py`)

`catalog_app.py` is the supported entry point. It ships with a small synthetic demo catalog (`data/demo_catalog.json`) so it runs from a fresh checkout without OpenAI credentials or an external dataset download.

### Quick start (synthetic demo catalog)

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-catalog.txt
flask --app catalog_app run --host 127.0.0.1 --port 5312
```

Open `http://127.0.0.1:5312`, follow **Video studio** in the footer, choose any local video, save a timestamp, search for a product (for example `USB cable`), and add it to the scene cart.

The **Golden hour** scene uses generated artwork and four curated tags. Play its tour or click a tag to search. The six bundled products and prices are synthetic. Uploaded videos stay on the device. Switching clips removes timestamp links and keeps selected items until refresh.

### Running tests

```sh
python -m unittest discover -s tests -v
```

This runs:
- `tests/test_catalog.py`: catalog search, default synthetic catalog fallback, input bounds, and frame validation.
- `tests/test_browser_smoke.py`: headless Chrome/Chromium end-to-end smoke test covering `video → timestamp → search → cart → subtotal` (requires Chrome/Chromium and `ffmpeg`; skips cleanly if unavailable).

### Optional: full Amazon Sales dataset

1. Download [Amazon Sales Dataset version 1](https://www.kaggle.com/datasets/karkavelrajaj/amazon-sales-dataset) by Karkavelraj Ajay under CC BY-NC-SA 4.0 for noncommercial use.
2. Import the ZIP and point `AMOCART_CATALOG` at the generated JSON file:

```sh
python scripts/import_catalog.py /path/to/amazon-sales-v1.zip --output /path/to/amocart-catalog.json
AMOCART_CATALOG=/path/to/amocart-catalog.json flask --app catalog_app run --host 127.0.0.1 --port 5312
```

The verified archive contains 1,465 rows and 1,351 distinct ASINs. All 1,351 retained products have a recorded sale price (historical INR values).

### Optional: OpenAI frame search

Optional frame search requires an OpenAI model that supports image input and structured responses and the environment variables `AMOCART_OPENAI_MODEL`, `OPENAI_API_KEY`, `OPENAI_INPUT_USD_PER_MILLION`, and `OPENAI_OUTPUT_USD_PER_MILLION`. Choose **Select for AI**, zoom and position the preview, then confirm **Send crop to OpenAI**. Only the preview JPEG is submitted. The local preview permits up to 12 AI requests per hour per process and logs latency, tokens, and estimated cost. The tests use simulated model responses.

---

## Project structure

- `catalog_app.py` — **Supported entry point** (Flask app for local video shopping).
- `retrieval.py` — Exact substring search and weighted visual keyword retrieval.
- `static/studio.js` — Scene tour, source switching and cart dialog.
- `catalog_ai.py` — Optional OpenAI frame-analysis client.
- `data/demo_catalog.json` — Bundled synthetic demo catalog for offline/no-key runs.
- `scripts/import_catalog.py` — Importer for the optional Amazon Sales dataset.
- `templates/catalog.html`, `static/catalog.css`, `static/catalog.js` — Workspace UI.
- `requirements-catalog.txt` — Pinned dependencies for `catalog_app.py`.
- `tests/` — Unit tests and headless browser smoke test.
- `app.py` — **Legacy** prototype (see below).

---

## Legacy prototype (`app.py`)

`app.py` (along with `train_model.py`, `image_similarity.py`, `yolo_check.py`, `hower_object.py`, `yolov8n.pt`, and `requirement.txt`) is a **legacy** webcam/YOLOv8 prototype kept for historical reference. It is not the supported entry point and is not covered by the current test suite.

## Scene studio

- Hover a product or focus its add button to locate it. Use the strip to jump to a detail. Escape leaves cinema mode.
- Choose **Budget mix** to plan from the current results (up to 18). Pin essential items and set the rupee limit. Existing cart items are outside the mix budget.
- **Save mix** stores product IDs and save time on this browser profile. Saved mixes reload prices from the active catalog. Videos and timestamps are excluded. No account or checkout is provided.
- Local clips get up to five representative frames. Short shots can be missed. Vision search remains opt-in and separately configured.
- Run `node --test tests/moments.test.cjs` alongside the Python suite for frame selection checks.

Interaction references include [OpenAI shopping research](https://openai.com/index/chatgpt-shopping-research/) for refining preferences and [Linear's UI redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) for visual hierarchy.

## Discover and Visual Search

Open `/` to browse the light storefront. Use the camera for local image matching, click a tag to open a product, or search for `beach bag under 2000`. Save items with the heart. Reopen Saved and refresh recommendations. The separate `/studio` workspace can send a scene cart to the Discover bag and save a local visual match to Discover favorites.

The default catalog includes eight illustrated editorial products and six studio demos. To add historical records to discovery without replacing the studio demo, set `AMOCART_ARCHIVE` to the JSON produced by the Amazon importer above. Keep the noncommercial archive outside the repository. Images and prices in the illustrated sets are synthetic.

- Build the TypeScript modules with `tsc -p .` using the installed TypeScript compiler. Browser-ready modules live in static/.
- Run the Python and Node test commands above. The browser smoke test uses an isolated Chrome profile and a temporary database.
- The SQLite store defaults to `instance/library.sqlite3`. Override with `AMOCART_DB`. Guest selections stay with the browser. Sign in through Video Lens to sync subsequent Discover selections. Both expire after 30 days. Account recovery is unavailable.
- See [architecture and boundaries](docs/adr/004-discovery.md) for API behavior, evaluation limits and rollback.

---

## Rebuild in progress (monorepo, ADR 006)

The Flask app above keeps working. A Next.js + FastAPI replacement is being built beside it and takes over route by route ([ADR 006](docs/adr/006-monorepo-strangler-rebuild.md)).

| Path | What |
|---|---|
| `apps/web` | Next.js 16, React 19, strict TypeScript, Tailwind 4. Discover is rebuilt; Lens and Studio are still served by Flask through rewrites |
| `services/api` | FastAPI. `/api/v2/catalog/search` and `/api/v2/discover`, with parity tests against Flask |
| `infra/` | `docker-compose.yml`, k6 script |

Run all three locally (three terminals, repository root):

```sh
AMOCART_FREE_ONLY=1 AMOCART_ALLOWED_ORIGINS=http://127.0.0.1:3000 .venv/bin/flask --app catalog_app run --port 5312
cd services/api && python3 -m venv .venv && .venv/bin/pip install -e ".[dev]" && .venv/bin/uvicorn amocart_api.main:app --factory --port 8000
cd apps/web && cp .env.example .env.local && npm ci && npm run dev
```

Checks: `python -m unittest discover -s tests` (Flask), `cd services/api && pytest && ruff check .`, `cd apps/web && npm run typecheck && npm run lint && npm test && npx playwright test`.

### Local Discover review

With the three project environments already installed, run one command at the repository root. Ports 3000, 5314 and 8014 must be free. Stop the group with Ctrl+C.

```sh
.venv/bin/python scripts/discover_local.py demo
# Or use the reviewed, noncommercial historical snapshot kept outside Git.
.venv/bin/python scripts/discover_local.py validated /absolute/path/to/amocart-catalog.validated.json
```

The launcher builds Next with both loopback rewrites and starts Flask and FastAPI against the same studio catalogue. Validated mode adds the SHA-256 checked historical archive to both discovery indexes. Search prices are labelled per row. The four illustrated examples remain demos. Neither mode fetches live prices. Keep the archive local and use demo mode for public previews.
