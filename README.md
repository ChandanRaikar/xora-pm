# Xora — Project management v0.1.1

An original, self-hosted project-management MVP with a Kanban board, backlog, sprint planning, tasks, team collaboration, and an event-driven activity feed. Built with **FastAPI, Next.js (TypeScript), PostgreSQL, Docker Compose, and Apache Kafka**.

## Quick start (Windows / macOS / Linux)

Prerequisites: Docker Desktop or Docker Engine with the Compose v2 plugin, internet access for the initial images/build dependencies, and sufficient disk space and RAM (recommend at least 6 GB available to Docker).

1. Extract the ZIP and enter the `xora` directory.
2. Create the local environment file.

   Windows PowerShell:
   ```powershell
   Copy-Item .env.example .env
   ```

   macOS/Linux:
   ```bash
   cp .env.example .env
   ```

3. For local demo use, the included settings are sufficient. Before using any real data, replace `JWT_SECRET` and `POSTGRES_PASSWORD` with independent random secrets, set `DEMO_SEED=false`, and start with a fresh database. Hexadecimal secrets avoid URL-encoding issues in the Compose database connection. Generate a secret with `python -c "import secrets; print(secrets.token_hex(32))"`.

4. Build and start the services:

   ```bash
   docker compose up --build -d
   docker compose ps -a
   ```

   The first startup downloads images and installs packages; Kafka may take a minute to become healthy. PostgreSQL and Kafka are private to the Compose network. Migrations and Kafka topic initialization are one-off jobs, so an exited (0) status for them is expected.

5. Open **http://localhost:3000**. Click **Explore demo workspace**, or create an account if you disabled demo seeding.

   Demo credentials only when `DEMO_SEED=true`:
   - Email: `demo@xora.local`
   - Password: `XoraDemo!2026`

   The seed creates a project, a team, an active sprint, and sample issues. It does not run again after the demo account exists. The team members use the same development-only password.

6. Open API documentation at **http://localhost:8000/docs**. The health endpoint is **http://localhost:8000/health**. Use the login endpoint to get a token and Swagger's Authorize button to paste the bearer token.

If the ports conflict with an existing service, change `WEB_PORT` or `API_PORT` in `.env` before starting.

### Stop or restart

```bash
docker compose down
docker compose up -d
```

Database records and Kafka topics survive restarts via named volumes. **`docker compose down -v` permanently deletes both volumes and all app data.** Use it only if intentionally resetting a disposable local installation.

## What you can do

- Register, sign in, sign out; access is project-scoped with owner/member roles.
- Create separate projects and switch between them.
- Create, edit, delete and assign issues, with task/story/bug/epic types, priorities, due dates and story points.
- Drag cards between To do, In progress, In review, and Done. The status selector in issue edit is also usable without drag-and-drop.
- Filter by issue title/key, priority, assignee or sprint.
- Create sprints and progress them from planned → active → completed (one active sprint per project).
- Use the backlog for unscheduled issues; assign a sprint through issue details.
- Add comments; owners can add an existing registered account to their project.
- See progress metrics and Kafka-backed activity events.
- Explore OpenAPI docs and health status.

## Architecture

```text
Browser
  │ same-origin /api/backend
  ▼
Next.js standalone web server :3000
  │ private HTTP /api/v1
  ▼
FastAPI :8000 ──► PostgreSQL 16
                     ├── project / issue / sprint / team records
                     ├── transactional outbox (same transaction)
                     └── activity projection ◄────────────┐
                                │                         │
                         Outbox relay                     │
                                │ publish                 │
                                ▼                         │
                     Kafka topic: xora.events.v1     │
                                │                         │
                         activity consumer ──────────────┘
```

| Service | Responsibility |
|---|---|
| frontend | Next.js App Router, TypeScript, original responsive UI, server-side API proxy |
| backend | FastAPI REST endpoints, bearer JWT auth, membership checks, business logic |
| postgres | PostgreSQL database (persistent named volume) |
| migrate | Alembic initial migration; exits after completion |
| kafka | Apache Kafka single-node KRaft broker (no ZooKeeper) |
| kafka-init | Creates versioned event topic |
| event-relay | Publishes committed outbox rows with Kafka producer acknowledgements |
| activity-consumer | Consumes events and writes an idempotent activity projection |

The outbox decouples API requests from Kafka availability. The API commits the entity and its event together; relay retries pending events and marks them published after acknowledgement. Delivery is **at least once**, not exactly once: the consumer deduplicates by event UUID and commits offsets only after successful database writes. The activity view polls every five seconds. Events use the project ID as the Kafka partition key. The API remains usable while Kafka is unavailable; activity catches up on recovery.

### Data model

```text
users ──< members >── projects
                        ├──< sprints
                        ├──< issues ──< comments
                        ├──< outbox
                        └──< activities
issues.assignee_id / reporter_id → users
issues.sprint_id → sprints (nullable)
```

Database uniqueness constraints protect project keys, email addresses, project membership and issue numbers. The project issue sequence uses an atomic update, and the sprint activation check uses a PostgreSQL project-row lock. Backend checks prevent assigning issues to another project's sprint or an unrelated account.

## REST endpoints

Prefix: `/api/v1`. Protected endpoints require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
|---|---|---|
| POST | /auth/register | Register account |
| POST | /auth/login | Get access token |
| GET | /auth/me | Current user |
| GET / POST | /projects | List or create projects |
| GET | /projects/{id} | Project details |
| GET / POST | /projects/{id}/members | List or add members (owner only for addition) |
| GET / POST | /projects/{id}/sprints | List or create sprints |
| PATCH | /sprints/{id} | Change sprint state |
| GET / POST | /projects/{id}/issues | List/filter or create issues |
| GET / PATCH / DELETE | /issues/{id} | Read, edit, or delete issue |
| GET / POST | /issues/{id}/comments | List or create comments |
| GET | /projects/{id}/activity | Read activity projection |

Events are versioned JSON objects with an ID, project ID, kind, actor metadata and relevant entity data. Topic: `xora.events.v1`.

## Repository layout

```text
xora/
├── compose.yaml
├── .env.example
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── alembic.ini
│   ├── migrations/
│   ├── app/
│   │   ├── main.py          # REST API
│   │   ├── db.py            # Database connection/session
│   │   ├── models.py        # SQLAlchemy entities
│   │   ├── schemas.py       # Pydantic validation
│   │   ├── security.py      # JWT and password hashing
│   │   ├── events.py        # Transactional outbox
│   │   ├── worker.py        # Kafka relay and consumer
│   │   ├── serializers.py
│   │   └── seed.py
│   └── tests/
├── frontend/
│   ├── Dockerfile
│   ├── package.json / package-lock.json
│   ├── next.config.mjs
│   └── app/
│       ├── page.tsx         # Workspace, auth and issue workflows
│       ├── globals.css
│       ├── api.ts / types.ts
│       └── api/backend/[...path]/route.ts
└── scripts/
    └── smoke.py
```

## Verification and troubleshooting

After Compose starts, execute the integrated smoke test from the project root (Python 3.10+):

```bash
python scripts/smoke.py
```

This creates a throwaway test account/project, verifies the API through the frontend proxy, and waits up to 90 seconds for Kafka's issue-moved event. It does **not** remove its test project afterwards.

For API unit/integration tests:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest -q
```

Tests default to a temporary SQLite database. To run them against PostgreSQL, set `TEST_DATABASE_URL` to a **disposable test database** (tests create and drop application's tables). Never point it at real data.

Frontend build:

```bash
cd frontend
npm ci
npm run typecheck
npm run build
```

Troubleshooting:

```bash
docker compose logs -f backend frontend
docker compose logs -f kafka kafka-init event-relay activity-consumer
docker compose logs migrate
```

- A 502 from the UI proxy means the API is unavailable or timed out. Check backend and migration logs.
- If the activity feed lags, check Kafka topic initialization, relay and consumer logs. Pending outbox rows remain in PostgreSQL.
- If changing the PostgreSQL secret for an already-initialized volume, update the database role password as well; changing only `.env` will not reset an existing database password.
- Changing the JWT secret invalidates existing tokens.

## Deployment boundaries

This is a **working local-development MVP**, not an enterprise-grade Jira replacement. The Compose stack uses one broker, one database and plaintext Kafka on an internal network. It does not implement HA, backups, email invitations, SSO/OIDC, refresh-token management, a password-reset flow, customizable workflows, file attachments, webhooks, full-text search, or advanced reports. The frontend displays up to 500 issues per project; the API supports offset pagination. The activity stream is eventually consistent and the consumer assumes trusted v1 events. Add monitoring, dead-letter handling, retention policy and operational alerts before broad deployment.

The application hashes passwords with scrypt and checks access on project resources; the browser stores the short-lived bearer session in sessionStorage. For production, review authentication/token handling, add TLS, secret management, rate limiting and account security controls, private broker authentication, centralized logging, backup/restore procedures, and security testing. Do not expose the development demo to the internet.


See `TEST_REPORT.md` for the checks actually run and the remaining local validation steps.

## v0.1.1 — Xora rebrand

This release changes the product name, browser title, wordmark, package metadata,
API title, demo credentials, and infrastructure naming. Functionality and the
database schema are unchanged. It is a fresh-install package: Compose project,
PostgreSQL database/role, and Kafka topic identifiers are new. An existing
installation of the previous release is not migrated automatically. Keep its
volumes and configuration intact until you have backed up and planned a migration.
