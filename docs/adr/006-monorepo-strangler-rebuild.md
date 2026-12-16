# 006 · Monorepo rebuild with a strangler migration

Status: accepted for Phase 1. Supersedes the "one Flask app, no Next.js" part of ADR 005. The cost constraint in ADR 005 (₹0/month, no GPU, no idle spend) still binds.

## Decision

Rebuild AmoCart as a monorepo **beside** the working Flask app. Flask/Jinja stays the system of record until the replacement passes the regression gate below. Traffic moves route by route (strangler pattern).

```mermaid
flowchart LR
  B[Browser] --> N[Next.js web :3000]
  N -->|migrated routes| N
  N -->|rewrite: /lens /studio /static /api/v1| F[Flask legacy :5312]
  N -->|/api/v2| A[FastAPI :8000]
  A -->|imports| L[retrieval.py, discovery.py]
  A -.->|Phase 2| S[(Supabase Postgres + pgvector, Auth, Storage)]
  A -.->|Phase 3, opt-in per request| G[Gemini API]
  F --> S
```

| Path | Purpose | Status |
|---|---|---|
| `apps/web` | Next.js, strict TypeScript, Tailwind 4, Neon Precision | Phase 1 |
| `services/api` | FastAPI, Pydantic v2, reuses root business logic | Phase 1 |
| `infra/` | Dockerfiles, compose, CI | Phase 1 |
| root `*.py`, `templates/`, `static/` | Existing Flask app | unchanged behaviour |

## Regression gate (must hold before any Flask route is retired)

1. The 30 existing Python tests pass (`python -m unittest discover -s tests`, baseline 2026-12-16: 30 run, 1 skipped).
2. FastAPI parity tests: identical results to the Flask endpoints they replace, for the same queries.
3. A Playwright journey per migrated route, in dark and light, at 1440, 768 and 390 px.
4. Prices keep their provenance label: `demo`, `historical`, `live` or `unavailable`. No price or confidence value is ever generated.

## Technology choices

| Technology | Verdict | Reason |
|---|---|---|
| Next.js 16, React 19, TypeScript strict, Tailwind 4 | adopt | Requested stack; versions verified on npm 2026-12-16 |
| shadcn/ui + Radix | adopt per component | Copied source, no runtime kit; used for dialog, command, tabs |
| Motion, GSAP | adopt | Motion for layout and presence, GSAP only for orchestrated hero sequences |
| Magic UI, Motion Primitives | copy selected components | MIT, copy-paste, no package |
| TanStack Query | adopt | Server state for search and library |
| Zustand | adopt for the Lens workspace only | Selection, playhead and crop box are client state shared by sibling components |
| FastAPI, Pydantic v2 | adopt | Typed contracts and OpenAPI |
| SQLAlchemy 2, Alembic, psycopg 3 | Phase 2 | Needed once data leaves SQLite and Flask's raw SQL |
| Supabase Postgres, pgvector, Auth, Storage | Phase 2 | Free plan: 500 MB database, 1 GB storage, 50,000 MAU; projects pause after one week of inactivity |
| Gemini via `google-genai` | Phase 3, opt-in per request | Free-tier numbers are not verified here; see below |
| TensorFlow.js | keep, browser only | MobileNet already runs on device; no server GPU |
| OpenCV, FFmpeg | defer | Frames are extracted in the browser today; add server-side only if a measured need appears |
| Redis | defer | Rate limits and quotas already live in the database; a free Redis adds a second store to operate |
| LangGraph, Langfuse | defer | Today's flow is one linear call chain. Adopt when there is a real multi-step agent worth tracing |
| OpenTelemetry | Phase 2 | Request-id logging in Phase 1; OTLP export once there is a collector to send to |

## Free-tier verification (2026-12-16)

| Service | Fact | Source | Consequence |
|---|---|---|---|
| Vercel Hobby | Personal, non-commercial use only | vercel.com/docs/limits/fair-use-guidelines | Fine for a portfolio. Charging users means leaving Hobby. |
| Render free web | Spins down after 15 minutes idle; 750 instance hours a month | render.com/docs/free | Expect cold starts of about a minute on the API |
| Render free Postgres | Expires 30 days after creation, then deleted | render.com/docs/free | **Do not use** for AmoCart data. Use Supabase. |
| Supabase free | 500 MB DB per active project, 1 GB storage, 50,000 MAU, pauses after a week idle | supabase.com/pricing | Needs a keep-alive or manual resume. Not tested here. |
| Gemini API free tier | Lower rate limits, free-tier inputs may be used to improve Google products | ai.google.dev/gemini-api/docs/rate-limits | **UNKNOWN**: current RPM and RPD for the chosen model. Check the live page before pinning a model. Frames go to Gemini only after explicit consent. |

## Risks

1. Supabase pauses idle projects, which breaks sign-in until resumed. Mitigation: scheduled ping, documented manual resume.
2. Render cold starts hurt first-request latency. Mitigation: the web app shows honest loading states and the catalog fallback works without the API.
3. Two backends exist during migration. Mitigation: parity tests, shared catalog file, no shared writes in Phase 1.
4. Python 3.14 wheels for some libraries may lag. Mitigation: pin and test in CI on 3.12 and 3.14.
