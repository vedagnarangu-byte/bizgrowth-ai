# BizGrowth AI Evaluation Readiness Report

## Executive summary

**Estimated initial score: 54/100. Estimated current score: 78/100.** These are evidence-based estimates against the proposed Enterprise AI rubric in the evaluation brief, not an official judge result. The application was not submitted to an external evaluator and has no verified public deployment URL.

The largest gains come from a public first-visit experience, isolated one-click fictional demos, question-aware data analysis, explainable recommendations, and a tested owner-to-manager action workflow. The app is substantially easier to evaluate, but it should be described as a functional prototype rather than production-certified software.

## Category score comparison

| Evaluation category | Max | Initial estimate | Current estimate | Evidence and remaining deductions |
|---|---:|---:|---:|---|
| Problem relevance and clarity | 10 | 8 | 9 | Landing and project overview explain the MSME problem, users, workflow and boundaries. It remains a prototype rather than a deployed operating product. |
| Innovation and uniqueness | 10 | 5 | 7 | Connects records, deterministic risks, evidence-backed AI guidance and human-reviewed actions. No ERP/banking integrations or novel predictive model. |
| AI implementation and intelligence | 20 | 8 | 14 | Uses the submitted question/history to select bounded workspace analysis, separates verified observations from hypotheses, validates evidence and falls back transparently. Live Gemini was not tested; AI does not execute actions. |
| Core functionality and completeness | 15 | 10 | 13 | Auth, uploads, analytics, risk detection, recommendations, action tracking and reports have tests or browser verification. No versioned migrations; some deployment/runtime paths remain unverified. |
| Business impact and practical usefulness | 10 | 5 | 8 | Demonstrates declining latest-month sales, rising revenue with declining recorded profitability, low stock and repeat-customer activity. No real-company outcome or causal business improvement is claimed. |
| Workflow automation | 10 | 3 | 8 | Data-to-analysis-to-recommendation-to-owner-approval-to-assigned-manager-to-report is demonstrable. Work still requires human review; no external systems are automated. |
| UI/UX and visual design | 10 | 7 | 8 | Public discovery, responsive warm premium UI, theme preferences, reduced-motion handling and readable chart summaries. Automated axe/contrast audit was unavailable. |
| Technical architecture and code quality | 5 | 3 | 4 | React/Vite, FastAPI, SQLAlchemy, workspace scoping and separated analytics/AI/action services. Schema changes still rely on `create_all`. |
| Performance and reliability | 5 | 3 | 4 | 19 backend tests, frontend test/build pass, route refresh/back and 390px overflow checks pass. No Lighthouse, load test or production latency data. |
| Deployment and evaluation accessibility | 5 | 2 | 3 | Public entry, tour, overview and Docker Compose deployment files exist. Docker is unavailable here; no live URL, HTTPS or cold-start verification. |
| **Total** | **100** | **54** | **78** | **Estimated +24 points; not an official score.** |

### Baseline weaknesses observed

Before the evaluation-readiness work, visitors were directed to authentication, demo access used a shared seeded account, the assistant did not make its analysis responsive to the submitted question, and sample data did not include a complete recommendation/action journey. Public project context and a guided evaluation path were missing.

## Improvements implemented

- Added public [landing page](./frontend/src/pages/Landing.jsx), [project overview](./frontend/src/pages/ProjectOverview.jsx) and [ten-step tour](./frontend/src/pages/GuidedTour.jsx). Demo and tour are optional; visitors can use public information without authentication.
- Each demo start creates a unique fictional business/user with six months of generated sales and expenses, inventory, customer activity, seeded recommendations and example actions. Tokens expire after six hours; the Settings demo-data control clears and reseeds the workspace.
- Retired the formerly published shared demo login for both password login and existing tokens; the public path now starts a private demo.
- The assistant uses the current question and recent question context to choose from bounded server-side sales, finance, inventory, customer, risk and strategy analyses. Server-calculated observations are shown separately from qualitative AI hypotheses/actions.
- Recommendation evidence must match server-calculated facts. Recommendation explanations expose the problem, supporting metrics, reporting period, possible factors, qualitative impact, limitations and next steps.
- Human approval is required for proposed actions; an assigned manager can progress their approved work. Tests cover forbidden approval/unassigned updates and the allowed assigned-manager workflow.
- Added file-size enforcement and in-file duplicate detection. Added deployment configuration and production JWT-secret checks.
- Added text summaries for dashboard and sales trend charts. Preserved the existing warm ivory/charcoal/terracotta design system.
- Updated setup, deployment, architecture and progress documentation; added `.gitignore` rules for secrets, local databases, environments and build output.

## System architecture and technology

- **Frontend:** React 18, Vite, React Router, Recharts and Motion.
- **Backend:** FastAPI, Pydantic Settings, SQLAlchemy, Pandas, PyJWT and ReportLab.
- **Persistence:** SQLite for local development; PostgreSQL in the Compose configuration.
- **AI:** Optional Gemini API, isolated in a backend service. Deterministic business metrics and risk rules remain usable without Gemini.
- **Deployment path:** Nginx frontend reverse proxy, FastAPI backend and PostgreSQL via Docker Compose.
- **Project layout:** `frontend/src/pages` contains public and authenticated screens; `frontend/src/components` and `frontend/src/api.js` contain shared UI/API behavior. `backend/app` contains routes, schemas, models, analytics, AI, security and action logic; `backend/tests` contains unit and API workflow tests.

## AI capability and safety review

**Verified:** the assistant consumes the question and up to four recent questions; server code selects a finite analysis set and calculates supporting facts from the caller's business; rate limiting is applied per user; recommendation evidence is checked against an allowlist; numeric claims in qualitative explanations are rejected; provider errors produce a clearly labelled deterministic fallback. Tests exercise question/history context, low-stock observations, recommendation links and the per-user request limit.

**Not verified:** no live Gemini key was available. Therefore live provider quality, latency, quota behavior and provider-side data-handling settings were not evaluated. The model's outputs remain advisory; it cannot execute a purchase, payment, external contact or approval. This is bounded server-selected analysis, not unrestricted model tool execution.

## Security and privacy review

- Passwords use salted PBKDF2-SHA256; access tokens use HS256.
- Business records are queried by the authenticated user's workspace. Demo sessions have separate tenant records; integration tests confirm data/action separation.
- Owner-only transitions and manager assignment restrictions are checked in the API and covered by workflow tests.
- AI context uses aggregated business information and omits customer names/raw uploaded files.
- AI request limiting, upload size bounds, duplicate detection and production secret checks are implemented.
- The legacy shared demo credential and its access tokens are rejected. The seeded demo command, if used, generates one-time credentials rather than publishing a reusable account.
- The public demo-start endpoint does not yet have distributed/IP rate limiting. This and the lack of a formal third-party penetration test are deployment/security limitations; this report is not a security certification.

## Verification results

### Automated tests and build

- Backend: `Set-Location backend; python -m pytest -q` — **19 passed**.
- Frontend: `Set-Location frontend; npm test` — **1 test passed**.
- Frontend production build: `Set-Location frontend; npm run build` — **passed** with Vite.
- Build output: main entry is 326.75 kB (110.15 kB gzip); largest chart chunk is 409.37 kB (112.03 kB gzip).
- `docker compose config` could not run because Docker is not installed in the current environment.

### Browser walkthrough

Verified in the local browser: public landing → private demo; seeded dashboard and detected risks; assistant fallback; recommendation evidence; action approval and completion; PDF/CSV response paths; sign-out; theme switching; direct analytics URL, refresh and browser back; and 390px viewport without horizontal overflow. A preexisting shared-demo token was denied with 401 and cleared before starting a new private demo. Deliberate route changes produced aborted in-flight requests; no application runtime exception remained in the walkthrough.

No hosted deployment, Lighthouse run, axe audit, live Gemini request or Docker build is claimed.

## Specification acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| AC1 Registration/login | Verified | API integration test registers an owner and logs in. |
| AC2 Workspace access isolation | Verified | Workspace-isolation unit test and unique demo tenant integration test. |
| AC3 CSV and Excel uploads | Verified | CSV workflow test and XLSX upload integration test. |
| AC4 Invalid rows reported | Verified | Upload test rejects a negative-quantity row and returns a rejected count. |
| AC5 Duplicates do not inflate metrics | Verified | Upload test detects existing/in-file duplicates; model constraints provide workspace-level uniqueness. |
| AC6 Revenue/expense/profit/margin | Verified | Deterministic calculation unit test with exact expected values. |
| AC7 Dashboard updates after upload | Verified | XLSX integration test confirms accepted data changes dashboard revenue by the expected amount. |
| AC8 Sales-decline alerts | Verified | Demo browser shows a latest-month decline; growth/risk logic and sample scenario are tested. |
| AC9 Profitability alerts | Verified | Demo dashboard shows the margin/profit decline scenario; analytics tests cover declining recorded profit. |
| AC10 Low-stock alerts | Verified | Seeded demo alert and inventory threshold test. |
| AC11 Evidence-backed recommendations | Verified | Demo recommendation explanations include supporting evidence/period; regeneration preserves action links. |
| AC12 Assistant uses authorized business data | Verified | Question/history integration test observes selected inventory analysis and low-stock facts. |
| AC13 Proposed action approval/rejection | Verified | Owner approval and rejection are exercised in the API workflow test; manager approval is forbidden. |
| AC14 Assigned manager updates work | Verified | Integration test checks assignment and manager progression through In Progress to Completed. |
| AC15 Unauthorized actions/workspaces | Verified | Manager approval and unassigned update are forbidden; isolated workspaces are tested. |
| AC16 Downloadable reports | Verified | CSV/PDF response paths returned HTTP 200 in the local walkthrough; report code is workspace-scoped. |
| AC17 Demo without AI key | Verified | Demo fixture is preloaded; deterministic fallback is covered without provider credentials. |
| AC18 Core analytics during AI outage | Verified | Rule-based fallback unit test and browser fallback walkthrough. |
| AC19 Health endpoint | Verified | Local backend smoke check returned HTTP 200 with database connected. |
| AC20 Backend tests/frontend build | Verified | 19 backend tests passed; frontend test and production build passed. |

## Accessibility, performance and deployment limits

- Responsive behavior was checked at a 390px viewport; no horizontal page overflow was observed.
- Important dashboard and sales chart trends now have readable text summaries. Navigation, form labels, menu states and major controls expose accessible names.
- Reduced-motion behavior and persisted light/dark/system appearance settings are implemented.
- Automated WCAG/axe checks and measured contrast scores were not run; chart and screen-reader behavior should receive a dedicated audit.
- There is no verified Lighthouse score, load-test result, hosted URL or production latency measurement.
- Compose files exist, but containers, PostgreSQL startup, Nginx headers and production routing remain untested because Docker is unavailable.
- HTTPS termination, backups/restore, monitoring, key rotation, migrations, scheduled cleanup and deployment-grade rate limiting must be supplied before a production rollout.

## Design instruction discrepancy

The current evaluation brief says to retain “Digital Amethyst,” while the earlier explicit UI instruction selected warm ivory, charcoal, terracotta, sage and muted blue. The existing warm BizGrowth AI palette is preserved rather than silently replacing the previously approved design. Confirm the intended palette before changing it.

## Recommended evaluator journey

1. Open `/` and read the hero and workflow explanation.
2. Select **Explore the live demo**; no registration or API key should be needed.
3. On the dashboard, inspect the revenue/recorded-profit divergence, latest-month sales decline and low-stock alert.
4. Open Sales and Financial Analytics; compare their text summaries and supporting tables.
5. Open AI Assistant and ask a specific question such as “Why is recorded profit under pressure?” Review verified observations separately from possible factors; fallback is expected without Gemini credentials.
6. Open Recommendations and expand evidence/limitations.
7. Open Action Plans; approve a proposed item, assign it and progress it through completion.
8. Download a CSV or PDF report.
9. Visit the guided tour or `/about` to understand architecture, intended users and limitations.

## Submission checklist

- [ ] Deploy the Compose stack (or equivalent) with PostgreSQL, HTTPS, a strong unique `JWT_SECRET` and private environment variables.
- [ ] Verify the actual public URL, health check, CORS, direct routes, refresh, sign-in/sign-out, demo isolation and browser cold-start.
- [ ] Configure any Gemini key privately; confirm provider data-handling requirements and test a controlled request. Keep fallback available.
- [ ] Add backups, monitoring, database migrations, scheduled demo expiry cleanup and distributed rate limiting before real-business use.
- [ ] Run Lighthouse and automated accessibility checks on the deployed site; address meaningful findings.
- [ ] Re-run backend tests, frontend tests/build, CSV/XLSX upload, action approval/assignment and PDF/CSV report checks against the deployed environment.
- [ ] Tell evaluators all included business data is fictional and distinguish recorded values from AI hypotheses.
