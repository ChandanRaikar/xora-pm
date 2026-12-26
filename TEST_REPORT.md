# Xora v0.1.1 — verification report

The following checks passed in the original v0.1.0 build workspace and are retained here as historical results. See the addendum for the v0.1.1 branding verification.

| Check | Result |
|---|---|
| FastAPI API tests with SQLite | 5 passed |
| FastAPI API tests with PostgreSQL 16.2 | 5 passed |
| PostgreSQL migration from empty database | Passed |
| Alembic model/schema comparison on PostgreSQL | No pending changes |
| Kafka activity projection deduplication (direct event processing test) | Passed |
| Next.js TypeScript validation and optimized production compilation | Passed |
| Production Next.js standalone server | HTTP 200 |
| Seeded demonstration login through Next.js API proxy | Passed |
| HTTP smoke test through the built frontend and PostgreSQL | Passed (Kafka skipped) |
| Compose manifest YAML parsing | Passed |

The smoke test created a user, project, sprint, issue and comment, and updated issue status through the Next.js proxy with a live FastAPI server and PostgreSQL database.

## Not verified in the workspace

- Docker was unavailable, so the actual Compose image build and Kafka broker/consumer/relay integration were not executed. Run `docker compose up --build -d` and then `python scripts/smoke.py` locally to verify that Kafka projects the event end to end.
- The local Chromium executable was unavailable. An attempted headless browser test could not launch Chromium; no browser-interaction or visual regression claim is made.
- No load, penetration, multi-broker failover or production operational testing was performed.

One dependency-level Starlette TestClient deprecation warning appeared during tests; it did not cause a failure.

## v0.1.1 rebrand verification

- Next.js production build and TypeScript validation: passed.
- Five FastAPI tests with SQLite: passed.
- Seeded Xora demo account login, project retrieval, and OpenAPI title: passed.
- Package/lock metadata, Compose YAML, and database/Kafka identifiers: consistent.

The PostgreSQL, Docker/Kafka, and visual browser test status remains as described above; no new live Docker or broker test was performed for this branding release.
