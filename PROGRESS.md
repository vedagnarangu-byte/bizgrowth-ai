# Implementation Progress

## Completed

- Public landing page, project overview and optional ten-step guided tour.
- One-click fictional demo with per-visitor workspace isolation, six-month sales/expense history, inventory/customer records, preloaded recommendations/actions, six-hour access tokens and a reset-data control.
- Retired the old shared demo credentials and denylisted its existing access tokens.
- Registration/login, Owner/Manager permissions and workspace-scoped records.
- CSV/XLSX upload validation, invalid-row reporting, duplicate handling, upload history and file-size enforcement.
- Deterministic sales, finance, inventory, customer, trend and risk analytics.
- Question-aware assistant with recent-question context and bounded server-selected analytics; verified observations are distinct from AI-generated hypotheses.
- Optional Gemini explanation/recommendation integration with evidence checks and a clearly labelled deterministic fallback.
- Evidence/period/limitations explanations for recommendations and owner-approved, manager-assigned action tracking.
- PDF and CSV reports; responsive React/Vite UI with light/dark/system themes and reduced-motion support.
- Compose files for PostgreSQL, FastAPI and Nginx frontend deployment.
- PostgreSQL URL normalization, production startup checks, Alembic schema migration, and Vercel/Render deployment configuration.
- Safe GET/HEAD retries for transient backend cold starts and backend warm-up before authentication/demo creation.
- README, architecture, implementation plan, environment example and repository ignore rules.

## Assumptions and limitations

- SQLite is the local default; PostgreSQL is configured for Compose.
- Demo information is fictional; the app currently uses INR and does not connect to ERP, banking, payment or purchasing systems.
- Recorded profit depends on uploaded expense data and is not an accounting statement. AI factors are hypotheses, not causal findings or forecasts.
- Gemini is optional. No live Gemini key was available for verification; deterministic fallback behavior was tested.
- Demo data cleanup runs when a new demo session starts, not on a scheduled background job. Public demo-start traffic has no distributed/IP rate limit.
- SQLite is the local default; production startup requires PostgreSQL and applies the versioned Alembic migration before serving.
- Docker, live deployment, Lighthouse/axe and production HTTPS were not verified in this environment. No GitHub/provider account is authenticated in this session, so no remote resources have been created.
- An evaluation brief requests a Digital Amethyst palette, but an earlier explicit product-design instruction selected warm ivory/charcoal/terracotta. The existing warm palette is retained pending clarification.

## Verification

- Backend: `python -m pytest -q` — **20 passed**. Includes registration/login, CSV and XLSX upload, dashboard update, validation/duplicates/size limits, isolated demo and reset, legacy shared-login rejection, AI question/history and rate limiting, recommendation evidence/link preservation, Owner/Manager action permissions, expiry cleanup, production configuration validation and PostgreSQL URL normalization.
- Frontend: `npm test` — **3 tests passed**, including transient GET retry and no automatic POST retry.
- Frontend: `npm run build` — **passed**. Largest emitted chart chunk: 409.37 kB (112.03 kB gzip); main entry chunk: 326.75 kB (110.15 kB gzip).
- Browser: one-click demo loaded the seeded risk scenario; the dashboard, analytics, alerts, recommendations, action approval/completion and PDF/CSV reports were previously exercised. Direct analytics URL navigation, refresh, browser back navigation, sign-out, theme switching and a 390px mobile layout were also checked.
- Browser request-aborted events occurred during deliberate route changes; no remaining application runtime exception was observed in the walkthrough.
- The browser's preexisting shared-demo token received the expected 401 and was cleared; the public landing and private-demo startup then worked.
- Docker Compose could not be validated or run because the Docker executable is unavailable.
- The initial Alembic migration applied successfully to a fresh scratch SQLite database; `alembic check` reported no schema drift. This does not substitute for validation against Neon/PostgreSQL.
- Deployment configuration is prepared but not yet deployed. A free Neon PostgreSQL project was created in Oregon, and the public GitHub repository was created. The first Git push was rejected because the local credential helper selected a previously stored account; the correct GitHub account is now available locally, and source push plus Render/Vercel project setup remain pending.
- `frontend/vercel.json` and `render.yaml` parsed successfully. Local database and environment files are excluded by `.gitignore` and `.dockerignore`.

## Remaining verification before a public production launch

- Provide a deployment URL and verify HTTPS, production CORS, cold start, persistent database behavior, backup/restore and real-device accessibility/performance.
- Run Docker Compose build/config checks in an environment with Docker.
- Test Gemini with a controlled non-production key and verify provider-side data-handling settings.
- Add scheduled demo cleanup, distributed demo endpoint rate limiting, observability and a database migration tool before scaling production use.
