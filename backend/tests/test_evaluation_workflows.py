import asyncio
from io import BytesIO
from datetime import date, datetime, timedelta, timezone

import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.database import normalize_database_url
from app.config import settings
from app.main import _create_demo_workspace, app, lifespan
from app.models import Business, DemoSession, User
from app.security import create_token, hash_password


@pytest.fixture
def client():
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=test_engine)
    test_session = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    app.state.test_session = test_session

    def override_get_db():
        db = test_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    del app.state.test_session
    test_engine.dispose()


def demo_session(client: TestClient) -> tuple[dict, dict[str, str]]:
    response = client.post("/api/demo/session")
    assert response.status_code == 200
    data = response.json()["data"]
    return data, {"Authorization": f"Bearer {data['token']}"}


def test_registration_login_and_xlsx_upload_update_dashboard(client: TestClient):
    registration = client.post(
        "/api/auth/register",
        json={
            "name": "Test Owner",
            "email": "owner@example.test",
            "password": "secure-test-password",
            "business_name": "Test Retail",
            "industry": "Retail",
            "business_size": "Small",
        },
    )
    assert registration.status_code == 200
    login = client.post(
        "/api/auth/login",
        json={"email": "owner@example.test", "password": "secure-test-password"},
    )
    assert login.status_code == 200
    headers = {"Authorization": f"Bearer {login.json()['data']['token']}"}
    before = client.get("/api/dashboard", headers=headers).json()["data"]["metrics"]["revenue"]

    workbook = BytesIO()
    pd.DataFrame([{
        "sale_id": "XLSX-1",
        "date": date.today().isoformat(),
        "product_id": "P-XLSX",
        "product_name": "Workbook sample",
        "quantity": 2,
        "unit_price": 125.5,
    }]).to_excel(workbook, index=False)
    uploaded = client.post(
        "/api/data/upload",
        headers=headers,
        files={
            "file": (
                "sales.xlsx",
                workbook.getvalue(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert uploaded.status_code == 200
    assert uploaded.json()["data"]["accepted"] == 1
    after = client.get("/api/dashboard", headers=headers).json()["data"]["metrics"]["revenue"]
    assert after == before + 251


def test_demo_sessions_are_isolated_and_preloaded(client: TestClient):
    first, first_headers = demo_session(client)
    second, second_headers = demo_session(client)

    assert first["business"]["id"] != second["business"]["id"]
    assert client.get("/api/business/profile", headers=first_headers).json()["data"]["demo_mode"] is True
    dashboard = client.get("/api/dashboard", headers=first_headers).json()["data"]
    assert dashboard["metrics"]["revenue"] > 0
    assert dashboard["metrics"]["revenue_growth"] > 0
    assert dashboard["metrics"]["profit"] < 0
    assert any("profit decreased" in alert["message"].lower() for alert in dashboard["alerts"])

    recommendations = client.get("/api/recommendations", headers=first_headers).json()["data"]
    actions = client.get("/api/actions", headers=first_headers).json()["data"]
    second_actions = client.get("/api/actions", headers=second_headers).json()["data"]
    assert len(recommendations) >= 3
    assert {action["status"] for action in actions} >= {"Proposed", "Approved"}
    assert all(item["explanation"]["reporting_period"] for item in recommendations)
    assert len(second_actions) == len(actions)
    assert {action["id"] for action in second_actions}.isdisjoint(
        {action["id"] for action in actions}
    )


def test_legacy_shared_demo_account_is_retired(client: TestClient):
    with client.app.state.test_session() as db:
        business = Business(name="Legacy demo", industry="Retail", demo_mode=True)
        db.add(business)
        db.flush()
        user = User(
            name="Legacy demo owner",
            email="demo@bizgrowth.ai",
            password_hash=hash_password("retired-demo-test-password"),
            role="Owner",
            business_id=business.id,
        )
        db.add(user)
        db.commit()
        token = create_token(user.id)

    login = client.post(
        "/api/auth/login",
        json={"email": "demo@bizgrowth.ai", "password": "retired-demo-test-password"},
    )
    assert login.status_code == 401

    profile = client.get(
        "/api/business/profile",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert profile.status_code == 401


def test_demo_reset_reseeds_sample_records_and_workflow(client: TestClient):
    _, headers = demo_session(client)
    today = date.today().isoformat()
    extra_sale = (
        "sale_id,date,product_id,product_name,quantity,unit_price\n"
        f"RESET-CHECK,{today},P-RESET,Temporary test product,1,1.00\n"
    )
    uploaded = client.post(
        "/api/data/upload",
        headers=headers,
        files={"file": ("sales.csv", extra_sale.encode("utf-8"), "text/csv")},
    )
    assert uploaded.status_code == 200
    assert uploaded.json()["data"]["accepted"] == 1

    reset = client.post("/api/demo/load", headers=headers)
    assert reset.status_code == 200
    records = reset.json()["data"]["records"]
    assert records["sales"] == 24
    assert records["expenses"] == 24
    assert records["recommendations"] >= 3
    assert records["actions"] >= 2

    sales = client.get(
        "/api/data/records?record_type=sales",
        headers=headers,
    ).json()["data"]
    assert all(record["sale_id"] != "RESET-CHECK" for record in sales)


def test_action_approval_and_assigned_manager_workflow(client: TestClient):
    demo, owner_headers = demo_session(client)
    with client.app.state.test_session() as db:
        manager = User(
            name="Assigned manager",
            email="manager@example.test",
            password_hash=hash_password("secure-test-password"),
            role="Manager",
            business_id=demo["business"]["id"],
        )
        db.add(manager)
        db.commit()
        manager_id = manager.id
        manager_token = create_token(manager_id)

    actions = client.get("/api/actions", headers=owner_headers).json()["data"]
    proposed = next(action for action in actions if action["status"] == "Proposed")
    approved = next(action for action in actions if action["status"] == "Approved")
    manager_headers = {"Authorization": f"Bearer {manager_token}"}

    unauthorized_approval = client.patch(
        f"/api/actions/{proposed['id']}",
        headers=manager_headers,
        json={"status": "Approved"},
    )
    assert unauthorized_approval.status_code == 403

    approved_by_owner = client.patch(
        f"/api/actions/{proposed['id']}",
        headers=owner_headers,
        json={"status": "Approved"},
    )
    assert approved_by_owner.status_code == 200

    unassigned_update = client.patch(
        f"/api/actions/{approved['id']}",
        headers=manager_headers,
        json={"status": "In Progress"},
    )
    assert unassigned_update.status_code == 403

    assigned = client.patch(
        f"/api/actions/{approved['id']}",
        headers=owner_headers,
        json={"assigned_to": manager_id},
    )
    assert assigned.status_code == 200
    in_progress = client.patch(
        f"/api/actions/{approved['id']}",
        headers=manager_headers,
        json={"status": "In Progress"},
    )
    assert in_progress.status_code == 200
    completed = client.patch(
        f"/api/actions/{approved['id']}",
        headers=manager_headers,
        json={"status": "Completed"},
    )
    assert completed.status_code == 200

    recommendation_id = client.get(
        "/api/recommendations",
        headers=owner_headers,
    ).json()["data"][0]["id"]
    rejected_action = client.post(
        "/api/actions",
        headers=owner_headers,
        json={"recommendation_id": recommendation_id},
    ).json()["data"]
    rejected = client.patch(
        f"/api/actions/{rejected_action['id']}",
        headers=owner_headers,
        json={"status": "Rejected"},
    )
    assert rejected.status_code == 200
    assert rejected.json()["data"]["status"] == "Rejected"


def test_question_context_and_recommendation_links_are_preserved(client: TestClient, monkeypatch):
    _, headers = demo_session(client)
    seen = {}

    async def explanation(question, context, prior_questions):
        seen["question"] = question
        seen["tools"] = context["tools_used"]
        seen["history"] = prior_questions
        return None, "Gemini unavailable in test."

    async def fallback_recommendations(_context):
        return None, "Rule-based test fallback."

    monkeypatch.setattr("app.main.generate_ai_explanation", explanation)
    monkeypatch.setattr("app.main.generate_ai_recommendations", fallback_recommendations)
    response = client.post(
        "/api/ai/chat",
        headers=headers,
        json={"question": "Can you explain that?", "history": ["Which products need restocking?"]},
    )
    assert response.status_code == 200
    assert seen["question"] == "Can you explain that?"
    assert "analyze_inventory" in seen["tools"]
    assert seen["history"] == ["Which products need restocking?"]
    assert any("Low-stock item" in item for item in response.json()["data"]["analysis"]["observations"])

    before = client.get("/api/actions", headers=headers).json()["data"]
    before_titles = {action["id"]: action["title"] for action in before}
    for _ in range(2):
        generated = client.post("/api/recommendations/generate", headers=headers)
        assert generated.status_code == 200
    after = client.get("/api/actions", headers=headers).json()["data"]
    assert {action["id"]: action["title"] for action in after} == before_titles

    report = client.get("/api/reports/download?format=csv", headers=headers)
    assert report.status_code == 200
    assert b"recommendation:" in report.content
    assert b"action:" in report.content


def test_ai_requests_are_rate_limited_per_workspace(client: TestClient, monkeypatch):
    _, headers = demo_session(client)

    async def explanation(_question, _context, _history):
        return None, "Deterministic fallback."

    monkeypatch.setattr("app.main.generate_ai_explanation", explanation)
    for _ in range(10):
        response = client.post("/api/ai/chat", headers=headers, json={"question": "Summarize sales"})
        assert response.status_code == 200

    limited = client.post("/api/ai/chat", headers=headers, json={"question": "Summarize sales"})
    assert limited.status_code == 429
    assert limited.json()["detail"]["error_code"] == "AI_RATE_LIMITED"


def test_upload_counts_in_file_duplicates_and_rejects_bad_rows(client: TestClient, monkeypatch):
    _, headers = demo_session(client)
    today = date.today().isoformat()
    content = (
        "sale_id,date,product_id,product_name,quantity,unit_price,customer_id\n"
        f"UPLOAD-1,{today},P-UPLOAD,Sample Product,2,125.50,C-001\n"
        f"UPLOAD-1,{today},P-UPLOAD,Sample Product,2,125.50,C-001\n"
        f"UPLOAD-2,{today},P-UPLOAD,Sample Product,-1,125.50,C-002\n"
    )
    uploaded = client.post(
        "/api/data/upload",
        headers=headers,
        files={"file": ("sales.csv", content.encode("utf-8"), "text/csv")},
    )
    assert uploaded.status_code == 200
    result = uploaded.json()["data"]
    assert (result["accepted"], result["duplicates"], result["rejected"]) == (1, 1, 1)

    records = client.get("/api/data/records?record_type=sales", headers=headers).json()["data"]
    assert sum(record["sale_id"] == "UPLOAD-1" for record in records) == 1

    monkeypatch.setattr(settings, "max_upload_size_mb", 1)
    too_large = client.post(
        "/api/data/upload",
        headers=headers,
        files={"file": ("sales.csv", b"x" * (1024 * 1024 + 1), "text/csv")},
    )
    assert too_large.status_code == 413
    assert too_large.json()["detail"]["error_code"] == "FILE_TOO_LARGE"


def test_expired_demo_data_is_purged_when_a_new_session_starts(client: TestClient):
    with client.app.state.test_session() as db:
        business, _, _, _ = _create_demo_workspace(db)
        old_business_id = business.id
        expired_at = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(seconds=1)
        db.query(DemoSession).filter(DemoSession.business_id == old_business_id).update(
            {DemoSession.expires_at: expired_at}
        )
        db.commit()

    demo_session(client)

    with client.app.state.test_session() as db:
        assert db.get(Business, old_business_id) is None
        assert db.query(DemoSession).filter(DemoSession.business_id == old_business_id).count() == 0


def test_production_requires_a_non_placeholder_jwt_secret(monkeypatch):
    monkeypatch.setattr("app.main.settings.app_env", "production")
    monkeypatch.setattr("app.main.settings.jwt_secret", "replace-with-a-random-secret-at-least-32-characters")

    async def start():
        async with lifespan(app):
            return

    with pytest.raises(RuntimeError, match="JWT_SECRET"):
        asyncio.run(start())

    monkeypatch.setattr("app.main.settings.jwt_secret", "s" * 48)
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        asyncio.run(start())

    monkeypatch.setattr(
        "app.main.settings.database_url",
        "postgresql+psycopg://user:password@host/db?sslmode=require",
    )
    asyncio.run(start())


def test_neon_postgres_urls_use_the_installed_psycopg_driver():
    assert normalize_database_url("postgres://user:pass@host/db") == (
        "postgresql+psycopg://user:pass@host/db"
    )
    assert normalize_database_url("postgresql://user:pass@host/db?sslmode=require") == (
        "postgresql+psycopg://user:pass@host/db?sslmode=require"
    )
    assert normalize_database_url("sqlite:///./bizgrowth.db") == "sqlite:///./bizgrowth.db"
