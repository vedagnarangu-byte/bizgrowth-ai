# BizGrowth AI Architecture

## System overview

```text
Browser (React + Vite)
  ├─ Public landing, overview, guided tour
  └─ Authenticated workspace
       │ same-origin /api (Vite proxy in development, Nginx in Compose)
       ▼
FastAPI ── JWT authentication and business/workspace authorization
  ├─ Validation and upload processing (CSV/XLSX via Pandas)
  ├─ Deterministic analytics and rule-based risk detection
  ├─ Optional Gemini explanation/recommendation service
  ├─ Human-approved action workflow
  └─ CSV streaming and ReportLab PDF reports
       ▼
SQLAlchemy → SQLite for local development or PostgreSQL for Compose
```

The backend is authoritative for input validation, financial calculations, authorization and persisted state. Frontend charts and cards display API results rather than independently calculating business metrics.

## Data model and isolation

- `Business` owns `User`, `Sale`, `Expense`, `Inventory`, `Customer`, `Upload`, `Recommendation` and `Action` records.
- `DemoSession` tracks the expiration of an anonymous demo workspace. Every browser demo start creates a unique business and user, seeded with fictional six-month records and example recommendations/actions. Its token expires after six hours. Expired demo workspaces are deleted when a new demo workspace is created; cleanup is not a scheduled job.
- `AIRequest` records per-user AI rate-limit events.
- Database uniqueness constraints prevent duplicate sales/expenses and duplicate inventory snapshots within a workspace. Upload validation also recognizes duplicates in the same file.
- Protected API queries scope business records to the authenticated user's `business_id`. Owners have elevated upload, settings and action-approval permissions.

## Request and analysis flow

1. The browser sends JSON or a bounded file upload to `/api`.
2. FastAPI authenticates the bearer token, validates the request and resolves the caller's workspace.
3. Uploaded rows are checked for required fields, valid values, existing duplicates and within-file duplicates before accepted records are stored.
4. Analytics functions compute revenue, expenses, recorded profit, margins, growth, sales/customer summaries and inventory alerts deterministically.
5. AI analysis receives the user's question and bounded aggregated workspace facts, not customer names or raw uploaded files. The server selects a finite set of analysis functions; the model cannot execute arbitrary tools or create/approve actions.
6. Verified observations are calculated by application code. Optional Gemini output is limited to qualitative factors/actions/follow-up questions and validated to reject numeric claims. Recommendations can cite only exact server-supplied evidence. If Gemini is unavailable or invalid, clearly labeled deterministic guidance is returned.
7. Action transitions are checked server-side; proposed actions require owner approval. PDF/CSV reports use persisted workspace data.

## API areas

- `/api/auth/*`, `/api/demo/session`: account authentication and isolated demo startup.
- `/api/dashboard`, `/api/analytics/*`, `/api/alerts`: metrics, trends, customer/sales/finance/inventory analysis and risks.
- `/api/data/*`: upload, preview, records and upload history.
- `/api/ai/chat`, `/api/recommendations/*`: bounded AI-assisted analysis and explainable recommendations.
- `/api/actions/*`: proposed/approved/in-progress/completed action management.
- `/api/reports/*`: downloadable reports.
- `/api/health`: database connectivity check.

FastAPI's OpenAPI documentation is available at `/docs` when the backend is running.

## Security and privacy

- Passwords use PBKDF2-SHA256 with unique salts; access tokens use HS256.
- Production startup rejects placeholder or short JWT secrets.
- CORS allows the configured origin; development also permits the Vite localhost origins.
- AI requests are limited to ten per minute per user/workspace.
- Upload reads are capped by `MAX_UPLOAD_SIZE_MB`; the Compose proxy also limits request bodies.
- The legacy publicly documented shared demo login is rejected for both password login and existing tokens. New public demo sessions are isolated.
- The application does not claim that correlations establish causation or that recommendations guarantee financial outcomes.

## Deployment and known constraints

`compose.yaml` starts PostgreSQL, FastAPI and an Nginx frontend. Locally, SQLite and the Vite `/api` proxy are used. Environment configuration is in `backend\.env` for direct local backend runs and root `.env` for Compose.

`Base.metadata.create_all` initializes tables; there is no versioned migration framework. Expired demo cleanup is request-triggered, not scheduled. Distributed rate limiting for the public demo-start endpoint, production observability, database backups and HTTPS termination are deployment responsibilities. Gemini is optional and its live service path requires a private API key.
