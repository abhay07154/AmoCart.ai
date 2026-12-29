# 005 · Browser-first Video Lens

## Decision

Keep one Flask application and strict TypeScript. Existing Studio and Discover share its origin, library and security policy. A separate Next.js service, GPU, vector database and queue would add deployment and idle costs without solving the biggest constraint, which is accurate product identification.

```mermaid
flowchart LR
  A[Local media] --> B[Selected frame crop]
  B --> C[MobileNet in browser]
  B -->|Optional explicit consent| D[Gemini]
  C --> E[Editable search terms]
  D --> E
  E --> F[Flask offers API]
  F --> G[Amazon snapshot]
  F --> H[Flipkart snapshot]
  F -->|Opt in| I[Google Shopping via SerpApi]
  G --> J[Ranked comparisons]
  H --> J
  I --> J
  K[PostgreSQL] -->|Snapshot at startup| F
  K --> L[Sessions, Discover library, monthly quotas]
```

The default app sends keywords to its own origin. Retail image requests expose the browser IP to the retailer. Video and local crops stay on-device. The optional Gemini button asks before sending the displayed JPEG. Google may use free-tier inputs for product improvement. Avoid sensitive material. SerpApi receives text only. Search results never trigger automatic purchases. The server uses a fixed destination and rejects redirects for cloud requests.

## Reproduce the comparison

Use Python 3.11+ in the project virtual environment. The local integration ran on 3.14.7. Run from the AmoCart repository root.

```sh
python -m pip install -r requirements-deploy.txt
python -m scripts.build_offers /path/to/archives
AMOCART_FREE_ONLY=1 AMOCART_OFFERS=instance/offers.json .venv/bin/waitress-serve --listen=127.0.0.1:5350 --max-request-body-size=200000 --call catalog_app:create_app
```

Open /lens. The input folder must contain exact archive versions. The importer verifies SHA-256 before accepting the data.

| File | Attribution and use |
|---|---|
| amazon-sales-v1.zip | [Karkavelraj Ajay](https://www.kaggle.com/datasets/karkavelrajaj/amazon-sales-dataset), CC BY-NC-SA 4.0, date unknown |
| flipkart-products.zip | [PromptCloudHQ](https://www.kaggle.com/datasets/PromptCloudHQ/flipkart-products), CC BY-SA 4.0, row crawl dates |

Use privately for noncommercial evaluation. Keep the normalized files outside Git. Check redistribution, share-alike and image rights separately before public use. Changes include field selection, title deduplication within each store, conversion to integer paise, HTTPS and image URL normalization. Missing prices remain unknown. The archive URLs can expire. A price gap across related products is not a saving on an identical SKU.

For persistent storage, supply a private AMOCART_DATABASE_URL through the environment. Use an isolated test database for tests. Running the importer with --store inserts an immutable in-v1 snapshot into the configured database, preserving an existing version. Use AMOCART_OFFERS=database and restart. Missing snapshots fall back to store links. Startup materializes two local indexes, each capped to eight hits per query. Token intersection and accessory penalties favor precision. Aliases and English stemming are limited. The 256-entry cache is invalidated on restart.

## Free deployment candidate

No deployment, payment method or credentials are included. Free quotas can change. Check eligibility, region, egress, builds and spending controls before enabling a public service.

1. [Render Free](https://render.com/docs/free) has 750 free workspace hours per month, 15-minute idle sleep and ephemeral disk. The [Blueprint](https://render.com/docs/blueprint-spec) in render.yaml uses a free Python service, disabled auto-deploy and Waitress behind TLS termination. Set AMOCART_PUBLIC_HOST to the exact HTTPS hostname without a scheme. Never expose that Waitress listener directly. Test the proxy and host checks before public use. The shared proxy may group visitors under a single rate limit.
2. [Supabase Free](https://supabase.com/pricing) lists 500 MB per database and pauses after one inactive week. Supply a TLS PostgreSQL connection string through a secret environment variable. Prefer verify-full. Use a dedicated role with schema creation rights for initial setup. Restrict the private amocart schema to this application and keep it outside exposed API schemas. Run with no catalog until publication rights are cleared. Schema initialization is additive. Roll back by reverting the app and leaving the schema in place.
3. The Studio OpenAI integration is off unless AMOCART_FREE_ONLY=0 is set (ADR 007). Keep AMOCART_GEMINI_FREE_KEY and AMOCART_SERPAPI_FREE_KEY absent unless separately approved, verified free-only accounts without billing exist. A key name does not prove billing status. [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) lists a free tier for Gemini 3.1 Flash-Lite. [SerpApi pricing](https://serpapi.com/pricing) lists 250 searches per month. Each integration reserves up to 100 attempts per UTC month in the database. Four optional calls per IP per minute are shared across the two providers. No automatic retries spend quota. Shopping results are cached in 15-minute buckets and link to [Google Shopping](https://serpapi.com/google-shopping-api). The individual seller and current checkout price still require verification.
4. Model weights total 17,015,456 bytes. Budget bandwidth for cold browsers. The [Google model card](https://www.kaggle.com/models/google/mobilenet-v1) and static/model/NOTICE.txt document provenance. Run (cd static/model && shasum -a 256 -c SHA256SUMS) before distributing.

Accounts use Werkzeug scrypt, a rotating HttpOnly cookie, expiring server-side token digests and per-owner transactional writes. Guest selections remain separate. The app has no password recovery or email verification. No external identity service is needed. Before public release, independently review auth and data rights, test HTTPS and rate limiting behind the real proxy, and add recovery and abuse controls. Free-tier hosting and live provider behavior remain untested.

## Verification

```sh
tsc -p .
python -m unittest discover -s tests -v
AMOCART_TEST_OFFERS=instance/offers.json python -m unittest discover -s tests -p test_browser_smoke.py
node --test tests/moments.test.cjs
```

The browser test requires Chrome and FFmpeg. AMOCART_TEST_PG opts the Lens tests into a disposable PostgreSQL database. The browser test uses SQLite and the optional snapshot fixture. Provider tests use mocks. Browser performance entries named amocart.mobilenet record wall time, model score and zero API cost. The backend logs request IDs, result counts and latency without queries or crops.

In one local run, 30 sequential loopback offer requests across 10 repeated keywords measured median 1.09 ms and nearest-rank p95 2.40 ms. Includes warm cache hits. Excludes model load, inference, images and remote services. This is not a load test.

The four demo crops produced notebook for laptop, lampshade for lamp, mouse for mouse and lens cap for headphones. Three category-level hits on one staged frame cannot establish general accuracy. A flat blue video triggered abstention. The model score is uncalibrated. The UI accepts corrections and offers store search when no match exists.
