# BriefFlow

BriefFlow is a portfolio demo of an internal campaign-planning tool for a
consumer-electronics marketing team. It brings campaign details, AI-assisted
creative briefs, approvals, and launch dates into one workspace.

The project prioritizes a clear workflow and a small, typed codebase over a
large feature surface. The UI uses a neutral visual style and has no public
sign-up.

## What it does

- Specialists create and edit campaigns with objectives, audiences, channels,
  budgets, dates, and KPIs.
- A specialist can generate a structured creative brief from campaign context,
  review and edit it, then send the campaign for approval.
- Seeded examples include clearly labeled manual briefs and approval history,
  so the Head's review experience can be explored without fabricating AI output.
- The Head of Marketing can review campaigns, approve them, or request changes
  with a required comment.
- Campaigns and briefs are locked while under review or after approval; a
  change request returns editing to the specialist.
- Campaign status changes are recorded with the actor, timestamp, and comment.
- The dashboard summarizes campaign statuses, budgets by category, launches in
  the next 14 days, and estimated time saved by AI-generated briefs.
- The calendar shows each campaign across its start and end dates.

### Demo accounts

There is no public registration. The seed script creates:

| Role | Email |
| --- | --- |
| Specialist | `specialist@demo.kz` |
| Head of Marketing | `head@demo.kz` |

Both accounts use the password configured as `DEMO_PASSWORD` when seeding.

### Screenshots

Screenshot placeholders for the portfolio demo:

- **Dashboard:** replace with a dashboard screenshot.
- **Campaign review:** replace with a campaign detail and approval-history screenshot.
- **Calendar:** replace with a monthly campaign calendar screenshot.

## Architecture

```mermaid
flowchart LR
    U["Specialist / Head"] --> N["Next.js workspace"]
    N -->|"same-origin /api/* rewrite"| F["FastAPI"]
    N -. "httpOnly JWT cookie" .-> U
    F --> S["SQLAlchemy 2"]
    S --> D[("PostgreSQL / SQLite")]
    F --> A["Anthropic API"]
    M["Alembic migrations"] --> D
```

The Next.js app proxies `/api/*` to FastAPI. This keeps browser API calls
same-origin and lets the backend's httpOnly authentication cookie work without
browser CORS configuration.

## Stack

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2,
  PostgreSQL (SQLite for local development), Anthropic Python SDK, pytest.
- **Frontend:** Next.js App Router, TypeScript, Tailwind CSS.
- **Local infrastructure:** Docker Compose for PostgreSQL.
- **Deployment:** Vercel for the frontend; Render for the API and PostgreSQL.

## Run locally

### Requirements

- Python 3.12
- [uv](https://docs.astral.sh/uv/)
- Node.js 20.9 or newer and npm
- Docker Desktop only if using the local PostgreSQL option

### Configure the backend

From the repository root, copy the example environment file. The backend
loads `.env` from its current working directory, so the copy belongs in
`backend/.env`.

```bash
cp .env.example backend/.env
```

Set a unique `SECRET_KEY` and a `DEMO_PASSWORD` in `backend/.env`. For example,
generate a key with `openssl rand -hex 32`. The example defaults to local
SQLite, so PostgreSQL is optional.

To use the Compose PostgreSQL service instead:

```bash
docker compose up -d db
```

Then set this `DATABASE_URL` in `backend/.env`:

```dotenv
DATABASE_URL=postgresql+psycopg://briefflow:briefflow@localhost:5432/briefflow
```

The Compose database credentials are for local development only.

Install dependencies, create the schema, and seed the two demo users, eight
campaigns, curated manual briefs, and example approval history:

```bash
cd backend
uv sync --extra dev
uv run alembic upgrade head
uv run python seed.py
```

`ANTHROPIC_API_KEY` is optional for the rest of the app. Brief generation
requires a valid key; without one, the API reports that generation is not
configured. `ANTHROPIC_MODEL` defaults to `claude-sonnet-5-5`.

### Start the apps

In one terminal:

```bash
cd backend
uv run uvicorn app.main:app --reload
```

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The frontend's
`BACKEND_URL` defaults to `http://127.0.0.1:8000`; to override it locally, copy
`frontend/.env.example` to `frontend/.env.local` and change `BACKEND_URL`.

### Tests and checks

```bash
cd backend
uv run python -m pytest -q tests
```

```bash
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

## How brief generation is validated

The backend sends campaign context and the system prompt in
`backend/app/prompts/brief_system.md` to the configured Anthropic model. The
response must be valid JSON and pass the Pydantic `BriefContent` schema before
it is stored or returned. The schema rejects extra fields, constrains required
text and list sizes, and requires unique channel activations. The service also
checks that the brief contains exactly the campaign's selected channels.
Seeded sample briefs are marked as manual, not represented as AI output.

Provider calls have a 30-second timeout and at most one retry for retryable
provider or invalid-output failures. A failed or invalid response returns a
clear API error rather than an unvalidated brief. AI-generated briefs are
editable by specialists; the Head's view is read-only.

The dashboard's time-saved figure is an estimate:
`AI-generated briefs × (MANUAL_BRIEF_MINUTES − AI_BRIEF_MINUTES)`.
The defaults are 40 and 5 minutes, respectively. It is not a measurement of
actual user time.

## Deploy

Deploy the backend and database before the frontend so the frontend can proxy
to a working API.

### Render: API and PostgreSQL

1. Create a PostgreSQL database in Render, preferably in the same region as
   the API service.
2. Create a Web Service from this repository with `backend` as its root
   directory.
3. Configure the service:
   - **Build command:** `pip install .`
   - **Start command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health check path:** `/health`
4. Add the environment variables below. Use the database's internal connection
   details and change the URL scheme to `postgresql+psycopg://`, as this
   project uses psycopg 3.
   - `DATABASE_URL`
   - `SECRET_KEY` — generate a strong random value; never reuse the example.
   - `DEMO_PASSWORD` — choose a non-default password for both seeded demo
     accounts.
   - `COOKIE_SECURE=true`
   - `ACCESS_TOKEN_MINUTES=480`
   - `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` if brief generation is enabled.
   - `MANUAL_BRIEF_MINUTES=40` and `AI_BRIEF_MINUTES=5`, or your chosen
     estimation values.
5. Run `alembic upgrade head` from the backend service root before serving
   traffic. Use Render's pre-deploy command where available, or run it once
   from the service shell after deployment and before using the app.
6. Run `python seed.py` once from the same service root to create the demo
   accounts and sample campaigns. The seed command requires `DEMO_PASSWORD`.

Keep the API on HTTPS and set `COOKIE_SECURE=true` in production.

### Vercel: frontend

1. Import the repository into Vercel and set the project root directory to
   `frontend`.
2. Keep the standard Next.js install and build settings (`npm ci` and
   `npm run build`).
3. Set `BACKEND_URL` to the public HTTPS origin of the Render API, for example
   `https://your-briefflow-api.onrender.com`. Do not add a path suffix.
4. Set `BACKEND_URL` for each Vercel environment (Production, Preview, and
   Development) that should reach an API.

The browser continues to call the Vercel app's same-origin `/api/*` paths;
Next.js rewrites those requests to Render. No browser-side API key or CORS
allowlist is needed for this setup.

## Security notes

- Authentication uses seeded users only. Passwords are hashed with Argon2,
  and the signed JWT is stored in an httpOnly, SameSite=Lax cookie.
- The UI hides role-inappropriate actions, and the backend independently
  enforces role permissions and campaign ownership.
- Set a unique `SECRET_KEY` and `COOKIE_SECURE=true` behind HTTPS in deployment.
  Never commit `.env`, API keys, database URLs, or production passwords.
- Brief generation sends campaign context, which may include audience,
  objectives, budget, and notes, to Anthropic. Only enable it with an approved
  API key and data handling policy.
- Keep the sample credentials in `docker-compose.yml` restricted to local
  development. Change the demo password before making a deployed demo
  available to others.
- The AI key is read only by the backend. Do not expose it through a
  `NEXT_PUBLIC_*` variable.
