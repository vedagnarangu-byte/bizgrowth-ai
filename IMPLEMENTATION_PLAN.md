# BizGrowth AI Implementation Plan

## Phase 1 – Foundation
- FastAPI application, SQLAlchemy persistence, JWT authentication, configuration and health endpoint.
- React/Vite frontend shell and shared API client.

## Phase 2 – Data and Workspace
- Business profile and role-based workspace isolation.
- CSV/XLSX upload pipeline, Pydantic-style validation, duplicate detection and record storage.
- Demo dataset loader with clearly marked fictional data.

## Phase 3 – Analytics
- Deterministic revenue, expense, profit, margin and growth calculations.
- Sales, finance, inventory and customer analytics.
- Configurable rule-based risk detection and data quality notes.

## Phase 4 – AI and Actions
- Gemini integration centralized in an AI service.
- Strict JSON validation, request retry limits and rule-based fallback.
- Recommendations and state-validated action plan workflow.

## Phase 5 – Experience and Reporting
- Responsive dashboard and all specified navigation screens.
- CSV export and PDF report generation.
- Loading, empty, validation and error states.

## Phase 6 – Verification
- Critical pytest coverage and Vitest setup.
- Frontend production build and end-to-end API smoke tests.

## Phase 7 – Evaluation and deployment readiness
- Provide public product context, a private one-click demo and an optional guided evaluation tour.
- Ground AI analysis in bounded workspace metrics; keep deterministic observations separate from hypotheses.
- Make recommendations explainable and require human approval before action execution.
- Add container deployment configuration, secure production JWT startup checks and practical setup documentation.
- Verify demo isolation, uploads, AI fallback, recommendations/actions, reports, responsive layouts and production frontend build.
- Publish an evidence-based evaluation report that distinguishes measured results, estimates and unverified deployment claims.

## Explicit assumptions
- SQLite is the default local database; PostgreSQL is supported through `DATABASE_URL`.
- Demo data is non-live and workspace-scoped.
- The initial release uses INR only.
- PDF reports are generated with ReportLab; CSV export is also available.
- The submitted evaluation brief asks to retain a Digital Amethyst palette, while an earlier explicit product-design request selected warm ivory/charcoal/terracotta. Preserve the existing warm product palette and document this conflict rather than silently replacing it.
