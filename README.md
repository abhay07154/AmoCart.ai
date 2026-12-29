# AmoCart.ai

**Google Lens for videos, with price comparison.** Open a video or photo, draw a box around one object, and AmoCart.ai tells you what it is and lists similar products with their prices. Your video never leaves your browser.

![Discover page in dark mode: a glowing lens shows the scene, with floating product cards around it](docs/readme-assets/discover-dark.jpg)

<p align="center"><sub>Dark and light themes ship together, and every screen supports both.</sub></p>

## In plain words

1. You open a video or photo (or use the built-in sample).
2. You drag a box around something you like, such as a bag or a lamp.
3. A small AI model running **inside your browser** guesses what it is.
4. AmoCart searches its product records and shows matching items with prices.
5. You compare two items side by side, save favourites, or open the store.

```mermaid
flowchart LR
    A["Open video or photo"] --> B["Draw a box around one object"]
    B --> C["AI guesses what it is<br/>(runs in your browser)"]
    C --> D["Edit the keywords if needed"]
    D --> E["Search product listings"]
    E --> F["Compare two items"]
    E --> G["Save to Vault"]
    E --> H["Open the store"]
```

## Screens

| | |
|---|---|
| ![Discover, scroll story: the lens zooms into a flat cap and shows a sample label](docs/readme-assets/discover-identify.jpg) | ![Discover in light mode](docs/readme-assets/discover-light.jpg) |
| **Discover.** A scroll story: select an object, identify it, then find it. | **Light mode.** Same layout and brand, tuned for daylight. |
| ![Lens: a bag is selected in a video frame and the model's guess is shown](docs/readme-assets/lens.jpg) | ![Studio: scene catalogue, budget mix planner and saved mixes](docs/readme-assets/studio.jpg) |
| **Lens.** Draw a box, get a guess, search retailers. | **Studio.** Search the scene catalogue and plan a budget mix. |
| ![Compare: two products side by side with the price difference](docs/readme-assets/compare.jpg) | ![Vault: saved products and bag](docs/readme-assets/vault.jpg) |
| **Compare.** Two products, recorded prices and the gap between them. | **Vault.** Saved products and bag, kept for 30 days. |

The sample scenes and the bundled catalogue are demo data. Screenshots come from the demo catalogue, so prices are labelled **Demo price**.

## How it works (technical)

The app is a **Next.js** front end plus two small Python services. Next.js serves every page and forwards API calls on the same origin, so there is one cookie jar and no CORS to manage.

```mermaid
flowchart TB
    subgraph Browser["Your browser"]
        UI["Pages: Discover, Lens, Studio,<br/>Compare, Vault, Account"]
        ML["MobileNet (TensorFlow.js)<br/>classifies the cropped object"]
        MEDIA[("Your video or photo<br/>stays on the device")]
    end
    MEDIA --> ML
    UI --> ML
    UI -->|"same-origin requests"| NX["Next.js server<br/>(rewrites)"]
    NX -->|"/api/v2/*"| FA["FastAPI<br/>catalogue search and discovery"]
    NX -->|"/api/v1/*, /api/catalog, /api/mix"| FL["Flask<br/>workspace, library, offers, accounts"]
    FA --> CAT[("Catalogue JSON<br/>demo or historical")]
    FL --> CAT
    FL --> DB[("SQLite locally<br/>Postgres when hosted")]
    FL -.->|"opt-in, asks first"| GEM["Gemini<br/>identify a crop"]
    FL -.->|"opt-in"| SERP["Google Shopping<br/>via SerpApi"]
```

### One Lens search, step by step

```mermaid
sequenceDiagram
    actor U as You
    participant B as Browser
    participant M as MobileNet in the browser
    participant F as Flask API
    U->>B: Open a video or photo
    U->>B: Drag a box around an object
    B->>M: 224 by 224 crop
    M-->>B: Top guesses with scores
    B->>F: POST /api/v1/offers with the keywords
    F-->>B: Listings (historical, or live when enabled)
    B-->>U: Compare, save or open the store
```

If the model is not confident (score below 0.2), the app says so and asks you to try another crop. It never makes up a guess.

### Where each price comes from

Every price on screen carries a label. Nothing is invented.

```mermaid
flowchart LR
    S1["Bundled demo catalogue"] --> L1["Demo price"]
    S2["Imported historical dataset"] --> L2["Historical price"]
    S3["Live provider, when connected"] --> L3["Live price"]
    S4["No price recorded"] --> L4["Price unavailable"]
```

### Tech stack

| Layer | What we use |
|---|---|
| Front end | Next.js 16, React 19, strict TypeScript, Tailwind CSS 4 |
| Motion and graphics | GSAP (scroll story), Motion (UI), raw WebGL (the lens) |
| On-device AI | TensorFlow.js with MobileNet v1, nothing uploaded |
| API (new) | FastAPI, Pydantic v2, with tests that compare it to Flask |
| API (existing) | Flask: workspace, saved items, offers, accounts |
| Storage | SQLite locally, PostgreSQL when hosted |
| Optional AI | Gemini (identify a crop) and SerpApi (live shopping), both opt-in |
| Tests | Vitest, Playwright, pytest, unittest |
| CI | GitHub Actions, actions pinned by commit |

## Run it locally

You need Python 3.11 or newer and Node 20.9 or newer.

**Quickest way**, with the three environments already installed:

```sh
.venv/bin/python scripts/discover_local.py demo
```

**Step by step** (three terminals, from the repository root):

```sh
# 1. Flask: workspace, saved items and offers
python3 -m venv .venv && .venv/bin/pip install -r requirements-catalog.txt
AMOCART_ALLOWED_ORIGINS=http://127.0.0.1:3000 .venv/bin/flask --app catalog_app run --port 5312

# 2. FastAPI: catalogue search and discovery
cd services/api && python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
.venv/bin/uvicorn amocart_api.main:app --factory --port 8000

# 3. Next.js: the website
cd apps/web && cp .env.example .env.local && npm ci && npm run dev
```

Open <http://127.0.0.1:3000>. It starts with the bundled demo catalogue, so no keys or downloads are needed. Paid AI is off unless you set `AMOCART_FREE_ONLY=0`. To add retailer offers, set the same `AMOCART_OFFERS` file for Flask and FastAPI.

## Tests and CI

```sh
python -m unittest discover -s tests            # Flask
cd services/api && pytest && ruff check .       # FastAPI, including parity tests against Flask
cd apps/web && npm run typecheck && npm run lint && npm test && npx playwright test
```

GitHub Actions (`.github/workflows/ci.yml`) runs the same checks plus `npm audit` and `pip-audit`. The browser tests run at desktop, tablet and phone widths. Playwright's ports can be moved with `AMO_WEB_PORT`, `AMO_API_PORT` and `AMO_LEGACY_PORT`.

## Deploying for free

The ₹0 setup, defined in `render.yaml` and the Vercel project settings:

```mermaid
flowchart LR
    U["Visitor"] --> V["Vercel Hobby<br/>Next.js site"]
    V -->|"rewrites"| R1["Render free web service<br/>Flask"]
    V -->|"rewrites"| R2["Render free web service<br/>FastAPI"]
    R1 --> P[("Supabase free<br/>Postgres")]
```

- Vercel Hobby is for personal, non-commercial use only.
- Render free services sleep after 15 minutes idle, so the first request can take about a minute. Render's free Postgres expires after 30 days, which is why the database lives on Supabase.
- Supabase pauses idle free projects after a week.
- The public site uses the bundled demo catalogue only. Do not publish the retailer datasets until their publication rights are cleared. Lens then lists demo products marked **Demo price**.
- Do not add a payment method to Render. Without one it suspends free services at the limit instead of billing.
- Supabase: copy the **Session pooler** string (Render needs IPv4) and end it with `?sslmode=require`.
- Render: create a Blueprint from this repository. It asks for `AMOCART_DATABASE_URL` and `AMOCART_ALLOWED_ORIGINS` (the Vercel address, no trailing slash).
- Vercel: set the root directory to `apps/web`, and set `LEGACY_URL` and `API_URL` to the two Render addresses **before** building, because rewrites are fixed at build time.
- Render deploys `main` only after CI passes. Vercel builds every push to `main`.
- Roll back from each host's dashboard. Database setup only adds tables, so older code keeps working.

## Project layout

```text
apps/web/            Next.js site (pages, components, Playwright tests)
services/api/        FastAPI service and its tests
catalog_app.py       Flask app factory and entry point
library_api.py       Saved items and bag        workspace_api.py   Compare, history, mixes
shopping.py          Retailer offers            identity.py        Optional accounts
retrieval.py         Catalogue search           discovery.py       Ranked discovery
product_catalog.py   The catalogue both services share
client/ -> static/   TypeScript sources compiled to browser modules for the Flask pages
data/                Bundled demo catalogue     scripts/           Importers and the local launcher
infra/               Docker Compose and a k6 load script
docs/adr/            Architecture decisions     tests/             Flask and browser smoke tests
```

Read the decisions behind this in [ADR 007: shared catalogue](docs/adr/007-shared-product-catalogue.md), [ADR 006: monorepo rebuild](docs/adr/006-monorepo-strangler-rebuild.md) and [ADR 005: Lens](docs/adr/005-lens.md).

## Privacy and honesty

- Video and photos are processed in your browser. Only the search keywords go to the server.
- Optional cloud steps (Gemini, SerpApi) are off by default, and the app asks before sending a crop.
- Price gaps appear only when both listings have the same title, and the app says the exact model still needs checking.
- The comparison never invents listings or prices. When nothing is found, it says so and links to the stores.

## Credits

Demo scenes are illustrative. Historical records come from the [Amazon Sales Dataset](https://www.kaggle.com/datasets/karkavelrajaj/amazon-sales-dataset) (CC BY-NC-SA 4.0, noncommercial) and [Flipkart Products](https://www.kaggle.com/datasets/PromptCloudHQ/flipkart-products) (CC BY-SA 4.0). On-device recognition uses MobileNet v1 ([credits](static/model/NOTICE.txt)). Vendored UI components are listed in [`apps/web/THIRD_PARTY_NOTICES.md`](apps/web/THIRD_PARTY_NOTICES.md). GSAP is used under its standard no-charge licence.

---

## Reference: the original Flask app

<details>
<summary>Flask-only setup, dataset import, optional OpenAI, and the older scene studio notes</summary>

### Video Lens

Open `/lens` for on-device video or photo recognition, editable keywords, side-by-side INR comparison and optional accounts. Use the [setup and deployment guide](docs/adr/005-lens.md) to enable historical retailer listings. A checkout without data still offers local recognition and external store search. The comparison panel does not invent listings.

### Supported entry point (`catalog_app.py`)

`catalog_app.py` is the supported entry point. It ships with a small synthetic demo catalog (`data/demo_catalog.json`) so it runs from a fresh checkout without OpenAI credentials or an external dataset download.

#### Quick start (synthetic demo catalog)

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-catalog.txt
flask --app catalog_app run --host 127.0.0.1 --port 5312
```

Open `http://127.0.0.1:5312`, follow **Video studio** in the footer, choose any local video, save a timestamp, search for a product (for example `USB cable`), and add it to the scene cart.

The **Golden hour** scene uses generated artwork and four curated tags. Play its tour or click a tag to search. The six bundled products and prices are synthetic. Uploaded videos stay on the device. Switching clips removes timestamp links and keeps selected items until refresh.

#### Running tests

```sh
python -m unittest discover -s tests -v
```

This runs:
- `tests/test_catalog.py`: catalog search, default synthetic catalog fallback, input bounds, and frame validation.
- `tests/test_browser_smoke.py`: headless Chrome/Chromium end-to-end smoke test covering `video → timestamp → search → cart → subtotal` (requires Chrome/Chromium and `ffmpeg`; skips cleanly if unavailable).

#### Optional: full Amazon Sales dataset

1. Download [Amazon Sales Dataset version 1](https://www.kaggle.com/datasets/karkavelrajaj/amazon-sales-dataset) by Karkavelraj Ajay under CC BY-NC-SA 4.0 for noncommercial use.
2. Import the ZIP and point `AMOCART_CATALOG` at the generated JSON file:

```sh
python scripts/import_catalog.py /path/to/amazon-sales-v1.zip --output /path/to/amocart-catalog.json
AMOCART_CATALOG=/path/to/amocart-catalog.json flask --app catalog_app run --host 127.0.0.1 --port 5312
```

The verified archive contains 1,465 rows and 1,351 distinct ASINs. All 1,351 retained products have a recorded sale price (historical INR values).

#### Optional: OpenAI frame search

Optional frame search is a paid feature and stays off by default. It requires `AMOCART_FREE_ONLY=0`, an OpenAI model that supports image input and structured responses, and the environment variables `AMOCART_OPENAI_MODEL`, `OPENAI_API_KEY`, `OPENAI_INPUT_USD_PER_MILLION`, and `OPENAI_OUTPUT_USD_PER_MILLION`. Choose **Select for AI**, zoom and position the preview, then confirm **Send crop to OpenAI**. Only the preview JPEG is submitted. The local preview permits up to 12 AI requests per hour per process and logs latency, tokens, and estimated cost. The tests use simulated model responses.

---

### Project structure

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

### Legacy prototype (`app.py`)

`app.py` (along with `train_model.py`, `image_similarity.py`, `yolo_check.py`, `hower_object.py`, `yolov8n.pt`, and `requirement.txt`) is a **legacy** webcam/YOLOv8 prototype kept for historical reference. It is not the supported entry point and is not covered by the current test suite.

### Scene studio

- Hover a product or focus its add button to locate it. Use the strip to jump to a detail. Escape leaves cinema mode.
- Choose **Budget mix** to plan from the current results (up to 18). Pin essential items and set the rupee limit. Existing cart items are outside the mix budget.
- **Save mix** stores product IDs and save time on this browser profile. Saved mixes reload prices from the active catalog. Videos and timestamps are excluded. No account or checkout is provided.
- Local clips get up to five representative frames. Short shots can be missed. Vision search remains opt-in and separately configured.
- Run `node --test tests/moments.test.cjs` alongside the Python suite for frame selection checks.

Interaction references include [OpenAI shopping research](https://openai.com/index/chatgpt-shopping-research/) for refining preferences and [Linear's UI redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) for visual hierarchy.

### Discover and Visual Search

Open `/` to browse the light storefront. Use the camera for local image matching, click a tag to open a product, or search for `beach bag under 2000`. Save items with the heart. Reopen Saved and refresh recommendations. The separate `/studio` workspace can send a scene cart to the Discover bag and save a local visual match to Discover favorites.

The default catalog includes eight illustrated editorial products and six studio demos. To add historical records to discovery without replacing the studio demo, set `AMOCART_ARCHIVE` to the JSON produced by the Amazon importer above. Keep the noncommercial archive outside the repository. Images and prices in the illustrated sets are synthetic.

- Build the TypeScript modules with `tsc -p .` using the installed TypeScript compiler. Browser-ready modules live in static/.
- Run the Python and Node test commands above. The browser smoke test uses an isolated Chrome profile and a temporary database.
- The SQLite store defaults to `instance/library.sqlite3`. Override with `AMOCART_DB`. Guest selections stay with the browser. Sign in through Video Lens to sync subsequent Discover selections. Both expire after 30 days. Account recovery is unavailable.
- See [architecture and boundaries](docs/adr/004-discovery.md) for API behavior, evaluation limits and rollback.

</details>

<details>
<summary>Local Discover review launcher</summary>

#### Local Discover review

With the three project environments already installed, run one command at the repository root. Ports 3000, 5314 and 8014 must be free. Stop the group with Ctrl+C.

```sh
.venv/bin/python scripts/discover_local.py demo
# Or use the reviewed, noncommercial historical snapshot kept outside Git.
.venv/bin/python scripts/discover_local.py validated /absolute/path/to/amocart-catalog.validated.json
```

The launcher builds Next with both loopback rewrites and starts Flask and FastAPI against the same studio catalogue. Validated mode adds the SHA-256 checked historical archive to both discovery indexes. Search prices are labelled per row. The four illustrated examples remain demos. Neither mode fetches live prices. Keep the archive local and use demo mode for public previews.

</details>
