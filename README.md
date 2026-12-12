# BizGrowth AI – Intelligent Business Growth Assistant

BizGrowth AI is a full-stack MSME decision-support application for sales, financial, inventory and customer analytics. It provides deterministic calculations, rule-based alerts, optional Gemini explanations, human-approved action plans and downloadable reports.

The public landing page explains the product and links to a one-click, isolated fictional demo. A guided tour and project overview are available without signing in.

## Prerequisites
- Python 3.10+
- Node.js 18+
- PostgreSQL (optional; SQLite is the default)

## Install and run

### Backend
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item ..\.env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.
The Vite development server proxies `/api` requests to `http://localhost:8000`.

For a production frontend build:
```powershell
npm run build
npm run preview
```

### Production containers
Docker Compose runs PostgreSQL, the FastAPI service and the Nginx-served frontend:

```powershell
Copy-Item .env.example .env
# Set POSTGRES_PASSWORD and a unique JWT_SECRET (at least 32 characters) in .env.
docker compose up --build
```

Open `http://localhost:8080`. Use HTTPS termination, backups, monitoring and managed secret storage appropriate to the deployment before exposing the service publicly.

## Environment
Copy `.env.example` to `.env`. Never commit `.env`.

| Variable | Purpose |
|---|---|
| DATABASE_URL | SQLAlchemy URL; defaults to SQLite |
| JWT_SECRET | Secret used to sign JWTs |
| JWT_EXPIRY_MINUTES | Access-token lifetime |
| GEMINI_API_KEY | Optional Google Gemini API key |
| GEMINI_MODEL | Gemini model name |
| FRONTEND_ORIGIN | Approved browser origin (Compose defaults to `http://localhost:8080`) |
| MAX_UPLOAD_SIZE_MB | Upload limit |

`GEMINI_API_KEY` is optional. When unset or unavailable, the application clearly identifies deterministic rule-based analysis as the fallback. For local development, the backend loads `backend\.env` because its configuration is relative to the backend working directory. Compose reads the root `.env`.

## Demo and main workflow
Select **Explore Live Demo** on the landing page. Each visit creates a separate fictional workspace with preloaded sales, expenses, inventory, customers, recommendations and action plans. Demo sessions expire after six hours; starting another demo session purges expired demo workspaces. No personal registration or Gemini key is needed. The older shared demo login has been retired.

To create a temporary demo workspace from the backend command line:

```powershell
cd backend
python seed_demo.py
```

The script prints one-time generated credentials and a six-hour expiry. Do not publish those credentials.

For registered workspaces, upload CSV/XLSX business data, review analytics and risks, ask the assistant a question, inspect evidence-backed recommendations, approve/assign action plans, track their status and export PDF/CSV reports. All demo records are fictional and marked in the UI.

## Tests
```powershell
cd backend
pytest -q

cd ..\frontend
npm test
npm run build
```

See [ARCHITECTURE.md](./ARCHITECTURE.md), [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md), [PROGRESS.md](./PROGRESS.md) and [EVALUATION_REPORT.md](./EVALUATION_REPORT.md) for design, implementation and verification details.

## Cloud deployment

The prepared free-tier deployment uses Vercel for the Vite frontend, Render for FastAPI, and Neon for PostgreSQL. Provider accounts and credentials are required before a public deployment can be created. See [DEPLOYMENT.md](./DEPLOYMENT.md) for setup, environment variables, migration behavior, verification and troubleshooting.
