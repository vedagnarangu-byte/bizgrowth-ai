import csv
import io
import json
import logging
import math
import os
import secrets
import uuid
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Query, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy import text
from sqlalchemy.orm import Session
import pandas as pd
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from .database import Base, engine, get_db
from .models import *
from .schemas import RegisterRequest, LoginRequest, BusinessProfileRequest
from .security import (
    LEGACY_SHARED_DEMO_EMAIL, create_demo_token, create_token, get_current_user,
    hash_password, require_owner, verify_password,
)
from .analytics import period_bounds, financial_metrics, growth_and_alerts, sales_analytics, customer_analytics
from .ai import generate_ai_explanation, generate_ai_recommendations, rule_recommendations
from .config import settings
from .action_service import validate_action_transition


logger = logging.getLogger(__name__)
DEMO_SESSION_TTL = timedelta(hours=6)
AI_REQUESTS_PER_MINUTE = 10


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.app_env.lower() in ("production", "prod"):
        if (
            len(settings.jwt_secret) < 32
            or settings.jwt_secret == "development-only-change-me"
            or settings.jwt_secret.startswith("replace-with")
        ):
            raise RuntimeError("Production requires a JWT_SECRET of at least 32 characters.")
        if not settings.database_url.startswith(("postgres://", "postgresql://", "postgresql+psycopg://")):
            raise RuntimeError("Production requires a PostgreSQL DATABASE_URL.")
    yield


app = FastAPI(title="BizGrowth AI API", version="1.0.0", lifespan=lifespan)
allowed_origins = {
    origin.strip().rstrip("/")
    for origin in settings.frontend_origin.split(",")
    if origin.strip()
}
if os.getenv("RENDER_EXTERNAL_HOSTNAME") == "bizgrowth-ai-api.onrender.com":
    allowed_origins.add("https://bizgrowth-ai.vercel.app")
if settings.app_env.lower() not in ("production", "prod"):
    allowed_origins.update({"http://localhost:5173", "http://127.0.0.1:5173"})
app.add_middleware(CORSMiddleware, allow_origins=sorted(allowed_origins), allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
if settings.app_env.lower() not in ("production", "prod"):
    Base.metadata.create_all(bind=engine)


def ok(data):
    return {"success": True, "data": data}


def error(status: int, code: str, message: str):
    raise HTTPException(status, detail={"success": False, "error_code": code, "message": message})


def period(start: str | None, end: str | None, db: Session, business_id: str):
    ps = date.fromisoformat(start) if start else None
    pe = date.fromisoformat(end) if end else None
    return period_bounds(db, business_id, ps, pe)


def _shift_month(value: date, offset: int) -> date:
    month_index = value.year * 12 + value.month - 1 + offset
    return date(month_index // 12, month_index % 12 + 1, 1)


def _seed_demo_data(db: Session, business_id: str, owner_id: str) -> None:
    products = [
        ("P-101", "Wireless Earbuds", 1800),
        ("P-102", "Smart Watch", 3200),
        ("P-103", "USB-C Charger", 900),
        ("P-104", "Phone Stand", 650),
    ]
    customers = [
        ("C-001", "Aarav Sharma"),
        ("C-002", "Priya Nair"),
        ("C-003", "Rahul Mehta"),
        ("C-004", "Sneha Iyer"),
        ("C-005", "Vikram Singh"),
    ]
    current_month = date.today().replace(day=1)
    months = [_shift_month(current_month, offset) for offset in range(-6, 0)]
    quantities = [
        [30, 14, 38, 28],
        [34, 15, 42, 30],
        [38, 16, 45, 33],
        [42, 18, 50, 36],
        [50, 20, 55, 40],
        [40, 14, 55, 30],
    ]
    expenses_by_month = [
        [("Inventory", 55000), ("Marketing", 15000), ("Operations", 20000), ("Salaries", 30000)],
        [("Inventory", 65000), ("Marketing", 20000), ("Operations", 20000), ("Salaries", 30000)],
        [("Inventory", 75000), ("Marketing", 20000), ("Operations", 25000), ("Salaries", 35000)],
        [("Inventory", 80000), ("Marketing", 20000), ("Operations", 25000), ("Salaries", 40000)],
        [("Inventory", 105000), ("Marketing", 25000), ("Operations", 35000), ("Salaries", 45000)],
        [("Inventory", 130000), ("Marketing", 30000), ("Operations", 40000), ("Salaries", 50000)],
    ]
    for customer_id, name in customers:
        db.add(Customer(customer_id=customer_id, customer_name=name, business_id=business_id,
                        registration_date=months[0]))

    sale_number = 1
    for month_index, month in enumerate(months):
        sale_date = month + timedelta(days=14)
        for product_index, (product_id, product_name, unit_price) in enumerate(products):
            quantity = quantities[month_index][product_index]
            db.add(Sale(
                sale_id=f"DEMO-S-{sale_number:04}",
                business_id=business_id,
                date=sale_date,
                product_id=product_id,
                product_name=product_name,
                quantity=quantity,
                unit_price=unit_price,
                customer_id=customers[(sale_number + product_index) % len(customers)][0],
                total_amount=round(quantity * unit_price, 2),
            ))
            sale_number += 1
        for expense_index, (category, amount) in enumerate(expenses_by_month[month_index], 1):
            db.add(Expense(
                expense_id=f"DEMO-E-{month_index + 1:02}-{expense_index:02}",
                business_id=business_id,
                date=month + timedelta(days=19),
                category=category,
                description=f"Fictional monthly {category.lower()} cost",
                amount=float(amount),
            ))

    last_month_end = _shift_month(months[-1], 1) - timedelta(days=1)
    inventory = [
        ("P-101", "Wireless Earbuds", 8, 10, 1200),
        ("P-102", "Smart Watch", 14, 8, 2200),
        ("P-103", "USB-C Charger", 180, 20, 550),
        ("P-104", "Phone Stand", 22, 12, 380),
    ]
    for product_id, name, stock, reorder, cost in inventory:
        db.add(Inventory(
            business_id=business_id,
            product_id=product_id,
            product_name=name,
            stock_quantity=stock,
            reorder_level=reorder,
            unit_cost=cost,
            snapshot_date=last_month_end,
        ))

    db.flush()
    start, end = period_bounds(db, business_id, None, None)
    _, alerts, _ = growth_and_alerts(db, business_id, start, end)
    recommendations = rule_recommendations(alerts)
    customer_metrics = customer_analytics(db, business_id, start, end)
    recommendations.append({
        "category": "Customer",
        "title": "Build repeat customer relationships",
        "description": "Review repeat purchase activity and identify suitable customer follow-up opportunities.",
        "supporting_metrics": [
            f"Unique customers: {customer_metrics['unique_customers']}",
            f"Repeat customers: {customer_metrics['repeat_customers']}",
            f"Repeat rate: {customer_metrics['repeat_rate']}%"
            if customer_metrics["repeat_rate"] is not None else "Repeat rate: unavailable",
        ],
        "priority": "Medium",
        "suggested_action": "Review customer purchase patterns and plan a relevant retention campaign.",
        "source": "Rule-based",
    })

    finance_recommendation = None
    inventory_recommendation = None
    for item in recommendations:
        recommendation = Recommendation(
            business_id=business_id,
            category=item["category"],
            title=item["title"],
            description=item["description"],
            supporting_metrics=json.dumps(item["supporting_metrics"]),
            priority=item["priority"],
            suggested_action=item["suggested_action"],
            source=item["source"],
        )
        db.add(recommendation)
        db.flush()
        if item["category"] == "Finance":
            finance_recommendation = recommendation
        elif item["category"] == "Inventory":
            inventory_recommendation = recommendation

    if finance_recommendation:
        db.add(Action(business_id=business_id, recommendation_id=finance_recommendation.id, status="Proposed"))
    if inventory_recommendation:
        db.add(Action(
            business_id=business_id,
            recommendation_id=inventory_recommendation.id,
            assigned_to=owner_id,
            status="Approved",
        ))


def _clear_business_workspace(db: Session, business_id: str) -> None:
    user_ids = [row[0] for row in db.query(User.id).filter(User.business_id == business_id).all()]
    for model in (Action, Recommendation, Sale, Expense, Inventory, Customer, Upload):
        db.query(model).filter(model.business_id == business_id).delete(synchronize_session=False)
    if user_ids:
        db.query(AIRequest).filter(AIRequest.user_id.in_(user_ids)).delete(synchronize_session=False)


def _purge_expired_demo_sessions(db: Session, now: datetime) -> None:
    expired = db.query(DemoSession).filter(DemoSession.expires_at <= now).all()
    for session in expired:
        business_id = session.business_id
        user_ids = [row[0] for row in db.query(User.id).filter(User.business_id == business_id).all()]
        for model in (Action, Recommendation, Sale, Expense, Inventory, Customer, Upload):
            db.query(model).filter(model.business_id == business_id).delete(synchronize_session=False)
        if user_ids:
            db.query(AIRequest).filter(AIRequest.user_id.in_(user_ids)).delete(synchronize_session=False)
        db.query(User).filter(User.business_id == business_id).delete(synchronize_session=False)
        db.query(DemoSession).filter(DemoSession.business_id == business_id).delete(synchronize_session=False)
        db.query(Business).filter(Business.id == business_id).delete(synchronize_session=False)
    if expired:
        db.flush()


def _create_demo_workspace(db: Session, now: datetime | None = None) -> tuple[Business, User, str, datetime]:
    created_at = now or datetime.now(timezone.utc).replace(tzinfo=None)
    _purge_expired_demo_sessions(db, created_at)
    business = Business(
        name="Northstar Retail (Fictional Demo)",
        industry="Retail",
        business_size="Small",
        currency="INR",
        demo_mode=True,
    )
    db.add(business)
    db.flush()
    password = secrets.token_urlsafe(24)
    user = User(
        name="Demo Owner",
        email=f"demo-{uuid.uuid4().hex}@demo.bizgrowth.invalid",
        password_hash=hash_password(password),
        role="Owner",
        business_id=business.id,
    )
    db.add(user)
    db.flush()
    expires_at = created_at + DEMO_SESSION_TTL
    db.add(DemoSession(business_id=business.id, expires_at=expires_at))
    _seed_demo_data(db, business.id, user.id)
    return business, user, password, expires_at


def _enforce_ai_rate_limit(db: Session, user: User) -> None:
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    db.query(User).filter(User.id == user.id).with_for_update().first()
    db.query(AIRequest).filter(AIRequest.created_at < now - timedelta(hours=1)).delete(
        synchronize_session=False
    )
    recent_count = db.query(AIRequest).filter(
        AIRequest.user_id == user.id,
        AIRequest.created_at >= now - timedelta(minutes=1),
    ).count()
    if recent_count >= AI_REQUESTS_PER_MINUTE:
        db.rollback()
        error(429, "AI_RATE_LIMITED", "AI request limit reached. Please try again in a minute.")
    db.add(AIRequest(user_id=user.id, created_at=now))
    db.commit()


def _analysis_tools(question: str, prior_questions: list[str]) -> list[str]:
    lower = question.lower()
    if not any(term in lower for term in (
        "sales", "sale", "revenue", "product", "profit", "margin", "expense", "cost",
        "finance", "inventory", "stock", "restock", "customer", "repeat", "retention",
        "risk", "alert", "anomaly", "strategy", "recommendation", "growth",
    )) and prior_questions:
        lower = prior_questions[-1].lower()

    tools = []
    if any(term in lower for term in ("sales", "sale", "revenue", "product", "growth")):
        tools.append("analyze_sales")
    if any(term in lower for term in ("profit", "margin", "expense", "cost", "finance")):
        tools.append("analyze_finances")
    if any(term in lower for term in ("inventory", "stock", "restock", "replenish")):
        tools.append("analyze_inventory")
    if any(term in lower for term in ("customer", "repeat", "retention", "purchase pattern")):
        tools.append("analyze_customers")
    if any(term in lower for term in ("risk", "alert", "anomaly", "issue")):
        tools.append("detect_business_risks")
    if any(term in lower for term in ("strategy", "recommend", "what should", "plan")):
        tools.append("generate_growth_strategy")
    if not tools:
        tools = ["analyze_sales", "analyze_finances", "detect_business_risks"]
    return list(dict.fromkeys(tools))


def _recommendation_explanation(item: Recommendation, start: date, end: date) -> dict:
    possible_factors = {
        "Sales": "Product demand, pricing, promotions, or sales-channel mix may be worth investigating.",
        "Finance": "Expense mix, supplier costs, or product margins may be worth investigating.",
        "Inventory": "Demand changes, supplier lead times, or reorder thresholds may be worth investigating.",
        "Customer": "Purchase cadence, retention outreach, or customer preferences may be worth investigating.",
    }
    qualitative_impact = {
        "Sales": "Aims to support a more informed review of sales performance; no revenue outcome is guaranteed.",
        "Finance": "Aims to support margin awareness and cost review; no savings are guaranteed.",
        "Inventory": "Aims to support replenishment decisions and stock-risk review; no reduction is guaranteed.",
        "Customer": "Aims to support customer-retention planning; no customer response is guaranteed.",
    }
    return {
        "problem": item.description,
        "possible_factors": [possible_factors.get(item.category, "Review the evidence for possible contributing factors.")],
        "expected_impact": qualitative_impact.get(item.category, "Supports review; business outcomes are not guaranteed."),
        "limitations": "Based only on uploaded records for this period. The analysis does not establish causation.",
        "next_steps": [item.suggested_action, "Re-check the same metrics after the next reporting period."],
        "reporting_period": {"start": start.isoformat(), "end": end.isoformat()},
    }


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "success": True, "database": "connected"}


@app.post("/api/demo/session")
def create_demo_session(db: Session = Depends(get_db)):
    business, user, _, expires_at = _create_demo_workspace(db)
    db.commit()
    return ok({
        "token": create_demo_token(user.id),
        "expires_at": expires_at.isoformat(),
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "business_id": business.id,
        },
        "business": {
            "id": business.id,
            "name": business.name,
            "industry": business.industry,
            "business_size": business.business_size,
            "currency": business.currency,
        },
    })


@app.post("/api/auth/register")
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        error(409, "DUPLICATE_EMAIL", "An account with this email already exists.")
    if payload.role not in ("Owner", "Manager"):
        payload.role = "Owner"
    business = Business(name=payload.business_name, industry=payload.industry,
                        business_size=payload.business_size, currency="INR")
    db.add(business)
    db.flush()
    user = User(name=payload.name, email=payload.email.lower(), password_hash=hash_password(payload.password),
                role=payload.role, business_id=business.id)
    db.add(user)
    db.commit()
    return ok({"token": create_token(user.id), "user": {"id": user.id, "name": user.name, "email": user.email,
                                                         "role": user.role, "business_id": business.id},
               "business": {"id": business.id, "name": business.name, "industry": business.industry,
                            "business_size": business.business_size, "currency": "INR"}})


@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or user.email == LEGACY_SHARED_DEMO_EMAIL or not verify_password(payload.password, user.password_hash):
        error(401, "INVALID_CREDENTIALS", "Email or password is incorrect.")
    business = db.get(Business, user.business_id)
    return ok({"token": create_token(user.id), "user": {"id": user.id, "name": user.name, "email": user.email,
                                                         "role": user.role, "business_id": business.id},
               "business": {"id": business.id, "name": business.name, "industry": business.industry,
                            "business_size": business.business_size, "currency": "INR"}})


@app.get("/api/business/profile")
def business_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    b = db.get(Business, user.business_id)
    return ok({"id": b.id, "name": b.name, "industry": b.industry, "business_size": b.business_size,
               "currency": b.currency, "demo_mode": b.demo_mode})


@app.get("/api/business/users")
def business_users(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(User).filter(User.business_id == user.business_id).order_by(User.name).all()
    return ok([{"id": r.id, "name": r.name, "email": r.email, "role": r.role} for r in rows])


@app.put("/api/business/profile")
def update_profile(payload: BusinessProfileRequest, user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    require_owner(user)
    b = db.get(Business, user.business_id)
    b.name, b.industry, b.business_size = payload.name, payload.industry, payload.business_size
    db.commit()
    return ok({"id": b.id, "name": b.name, "industry": b.industry, "business_size": b.business_size,
               "currency": b.currency, "demo_mode": b.demo_mode})


def infer_type(filename: str) -> str:
    name = filename.lower()
    if "sale" in name: return "sales"
    if "expense" in name: return "expenses"
    if "invent" in name or "stock" in name: return "inventory"
    if "customer" in name: return "customers"
    return ""


@app.post("/api/data/upload")
async def upload(file: UploadFile = File(...), user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    if not file.filename:
        error(400, "EMPTY_UPLOAD", "Please select a file to upload.")
    if not file.filename.lower().endswith((".csv", ".xlsx")):
        error(415, "UNSUPPORTED_FORMAT", "Only CSV and Excel files are supported.")
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        error(413, "FILE_TOO_LARGE", f"File size must not exceed {settings.max_upload_size_mb} MB.")
    record_type = infer_type(file.filename)
    if not record_type:
        record_type = (file.filename.split(".")[0].lower().replace("-", "_").replace(" ", "_"))
    try:
        df = pd.read_csv(io.BytesIO(content)) if file.filename.lower().endswith(".csv") else pd.read_excel(io.BytesIO(content))
    except Exception as exc:
        logger.warning("Uploaded file parsing failed (%s)", type(exc).__name__)
        error(422, "PARSE_ERROR", "The uploaded file could not be parsed.")
    schemas = {
        "sales": ["sale_id", "date", "product_id", "product_name", "quantity", "unit_price"],
        "expenses": ["expense_id", "date", "category", "amount"],
        "inventory": ["product_id", "product_name", "stock_quantity", "reorder_level", "unit_cost", "snapshot_date"],
        "customers": ["customer_id"],
    }
    required = schemas.get(record_type)
    if not required:
        error(422, "MISSING_COLUMNS", "Could not determine record type. Use sales, expenses, inventory or customers in the filename.")
    missing = [c for c in required if c not in df.columns]
    if missing:
        error(422, "MISSING_COLUMNS", f"Missing required columns: {', '.join(missing)}")
    seen_sales = {
        row[0] for row in db.query(Sale.sale_id).filter(Sale.business_id == user.business_id).all()
    }
    seen_expenses = {
        row[0] for row in db.query(Expense.expense_id).filter(Expense.business_id == user.business_id).all()
    }
    seen_inventory = {
        (row[0], row[1]) for row in db.query(Inventory.product_id, Inventory.snapshot_date)
        .filter(Inventory.business_id == user.business_id).all()
    }
    seen_customers = {
        row[0] for row in db.query(Customer.customer_id).filter(Customer.business_id == user.business_id).all()
    }

    def clean_text(value) -> str:
        return "" if pd.isna(value) else str(value).strip()

    accepted = rejected = duplicates = 0
    errors = []
    for index, row in df.iterrows():
        try:
            if record_type == "sales":
                sale_id = clean_text(row["sale_id"])
                product_id = clean_text(row["product_id"])
                product_name = clean_text(row["product_name"])
                if not sale_id or not product_id or not product_name:
                    raise ValueError("sale_id, product_id and product_name are required")
                if sale_id in seen_sales:
                    duplicates += 1
                    continue
                qty = int(row["quantity"])
                price = float(row["unit_price"])
                total_amount = round(qty * price, 2)
                if qty <= 0 or price < 0 or not math.isfinite(price) or not math.isfinite(total_amount):
                    raise ValueError("quantity must be positive and unit_price must be non-negative")
                db.add(Sale(sale_id=sale_id, business_id=user.business_id, date=pd.to_datetime(row["date"]).date(),
                            product_id=product_id, product_name=product_name,
                            quantity=qty, unit_price=price,
                            customer_id=clean_text(row.get("customer_id")) or None,
                            total_amount=total_amount))
                seen_sales.add(sale_id)
            elif record_type == "expenses":
                expense_id = clean_text(row["expense_id"])
                category = clean_text(row["category"])
                if not expense_id or not category:
                    raise ValueError("expense_id and category are required")
                if expense_id in seen_expenses:
                    duplicates += 1
                    continue
                amount = float(row["amount"])
                if amount <= 0 or not math.isfinite(amount):
                    raise ValueError("amount must be positive")
                db.add(Expense(expense_id=expense_id, business_id=user.business_id,
                               date=pd.to_datetime(row["date"]).date(), category=category,
                               description=clean_text(row["description"]) or None if "description" in row else None,
                               amount=round(amount, 2)))
                seen_expenses.add(expense_id)
            elif record_type == "inventory":
                product_id = clean_text(row["product_id"])
                product_name = clean_text(row["product_name"])
                if not product_id or not product_name:
                    raise ValueError("product_id and product_name are required")
                snapshot = pd.to_datetime(row["snapshot_date"]).date()
                if (product_id, snapshot) in seen_inventory:
                    duplicates += 1
                    continue
                stock, reorder = int(row["stock_quantity"]), int(row["reorder_level"])
                cost = float(row["unit_cost"])
                if stock < 0 or reorder < 0 or cost < 0 or not math.isfinite(cost):
                    raise ValueError("stock, reorder and cost must be non-negative")
                db.add(Inventory(business_id=user.business_id, product_id=product_id,
                                 product_name=product_name, stock_quantity=stock,
                                 reorder_level=reorder, unit_cost=cost, snapshot_date=snapshot))
                seen_inventory.add((product_id, snapshot))
            else:
                customer_id = clean_text(row["customer_id"])
                if not customer_id:
                    raise ValueError("customer_id is required")
                if customer_id in seen_customers:
                    duplicates += 1
                    continue
                db.add(Customer(customer_id=customer_id, business_id=user.business_id,
                                customer_name=clean_text(row["customer_name"]) or None if "customer_name" in row else None,
                                registration_date=pd.to_datetime(row["registration_date"]).date() if "registration_date" in row and pd.notna(row["registration_date"]) else None))
                seen_customers.add(customer_id)
            accepted += 1
        except Exception as exc:
            rejected += 1
            errors.append({"row": index + 2, "errors": [str(exc)]})
    db.add(Upload(business_id=user.business_id, filename=file.filename, record_type=record_type,
                  accepted=accepted, rejected=rejected, duplicates=duplicates))
    db.commit()
    return ok({"record_type": record_type, "accepted": accepted, "rejected": rejected,
               "duplicates": duplicates, "errors": errors})


@app.get("/api/data/records")
def records(record_type: str = "sales", start: str | None = None, end: str | None = None,
            user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    model = {"sales": Sale, "expenses": Expense, "inventory": Inventory, "customers": Customer}.get(record_type)
    if model is None:
        error(404, "NOT_FOUND", "Record type not found.")
    rows = db.query(model).filter(model.business_id == user.business_id).all()
    output = []
    for r in rows:
        d = {c.name: getattr(r, c.name) for c in r.__table__.columns if c.name not in ("id", "business_id")}
        for k, v in list(d.items()):
            if hasattr(v, "isoformat"): d[k] = v.isoformat()
        output.append(d)
    return ok(output)


@app.delete("/api/data/records/{record_type}")
def delete_records(record_type: str, user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    require_owner(user)
    model = {"sales": Sale, "expenses": Expense, "inventory": Inventory, "customers": Customer}.get(record_type)
    if model is None:
        error(404, "NOT_FOUND", "Record type not found.")
    count = db.query(model).filter(model.business_id == user.business_id).delete(synchronize_session=False)
    db.query(Upload).filter(Upload.business_id == user.business_id, Upload.record_type == record_type).delete(synchronize_session=False)
    db.commit()
    return ok({"deleted": count, "record_type": record_type})


@app.get("/api/dashboard")
def dashboard(start: str | None = None, end: str | None = None, user: User = Depends(get_current_user),
              db: Session = Depends(get_db)):
    ps, pe = period(start, end, db, user.business_id)
    metrics = financial_metrics(db, user.business_id, ps, pe)
    growth, alerts, quality = growth_and_alerts(db, user.business_id, ps, pe)
    sales = sales_analytics(db, user.business_id, ps, pe)
    customers = customer_analytics(db, user.business_id, ps, pe)
    trend_expenses = {}
    for expense in db.query(Expense).filter(Expense.business_id == user.business_id, Expense.date >= ps, Expense.date <= pe).all():
        key = expense.date.strftime("%Y-%m")
        trend_expenses[key] = trend_expenses.get(key, 0) + expense.amount
    trends = {}
    for item in sales["monthly"]:
        trends[item["period"]] = {"revenue": item["revenue"], "expenses": round(trend_expenses.get(item["period"], 0), 2)}
    for key, amount in trend_expenses.items():
        trends.setdefault(key, {"revenue": 0, "expenses": round(amount, 2)})
    return ok({"reporting_period": {"start": ps.isoformat(), "end": pe.isoformat()}, "metrics": {**metrics, "revenue_growth": growth,
           "active_alerts": len(alerts)}, "alerts": alerts,
           "trends": [{"period": k, **v} for k, v in sorted(trends.items())],
           "sales": sales, "customers": customers, "data_quality_notes": [
               "Recorded profit is based only on uploaded expense records." if not quality["expenses_recorded"] else
               "Profit calculations use all uploaded expense records in the period."
           ]})


@app.get("/api/analytics/sales")
def analytics_sales(start: str | None = None, end: str | None = None,
                    user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ps, pe = period(start, end, db, user.business_id)
    data = sales_analytics(db, user.business_id, ps, pe)
    _, alerts, _ = growth_and_alerts(db, user.business_id, ps, pe)
    return ok({"reporting_period": {"start": ps.isoformat(), "end": pe.isoformat()}, "metrics": data,
               "alerts": [a for a in alerts if a["area"] == "Sales"], "data_quality_notes": []})


@app.get("/api/analytics/finance")
def analytics_finance(start: str | None = None, end: str | None = None,
                      user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ps, pe = period(start, end, db, user.business_id)
    metrics = financial_metrics(db, user.business_id, ps, pe)
    _, alerts, _ = growth_and_alerts(db, user.business_id, ps, pe)
    categories = {}
    for e in db.query(Expense).filter(Expense.business_id == user.business_id, Expense.date >= ps, Expense.date <= pe).all():
        categories[e.category] = categories.get(e.category, 0) + e.amount
    return ok({"reporting_period": {"start": ps.isoformat(), "end": pe.isoformat()}, "metrics": metrics,
               "alerts": [a for a in alerts if a["area"] == "Finance"],
               "categories": [{"category": k, "amount": round(v, 2)} for k, v in categories.items()],
               "data_quality_notes": ["Expense records are required for confirmed net profit."]})


@app.get("/api/analytics/inventory")
def analytics_inventory(start: str | None = None, end: str | None = None,
                        user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ps, pe = period(start, end, db, user.business_id)
    items = db.query(Inventory).filter(Inventory.business_id == user.business_id).all()
    latest = {}
    for item in items:
        if item.product_id not in latest or item.snapshot_date > latest[item.product_id].snapshot_date:
            latest[item.product_id] = item
    _, alerts, _ = growth_and_alerts(db, user.business_id, ps, pe)
    return ok({"reporting_period": {"start": ps.isoformat(), "end": pe.isoformat()},
               "metrics": {"items": [{"product_id": i.product_id, "product_name": i.product_name,
                                      "stock_quantity": i.stock_quantity, "reorder_level": i.reorder_level,
                                      "unit_cost": i.unit_cost, "snapshot_date": i.snapshot_date.isoformat()}
                                     for i in latest.values()]},
               "alerts": [a for a in alerts if a["area"] == "Inventory"],
               "data_quality_notes": ["Assessment is based on the latest available inventory snapshot."]})


@app.get("/api/analytics/customers")
def analytics_customers(start: str | None = None, end: str | None = None,
                        user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ps, pe = period(start, end, db, user.business_id)
    metrics = customer_analytics(db, user.business_id, ps, pe)
    return ok({"reporting_period": {"start": ps.isoformat(), "end": pe.isoformat()},
               "metrics": metrics, "alerts": [], "data_quality_notes": metrics["data_quality_notes"]})


@app.get("/api/alerts")
def alerts(start: str | None = None, end: str | None = None,
           user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    ps, pe = period(start, end, db, user.business_id)
    _, detected, _ = growth_and_alerts(db, user.business_id, ps, pe)
    return ok({"reporting_period": {"start": ps.isoformat(), "end": pe.isoformat()}, "alerts": detected})


@app.post("/api/ai/chat")
async def ai_chat(payload: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    question = payload.get("question")
    if not isinstance(question, str) or not question.strip():
        error(422, "INVALID_REQUEST", "Please enter a business question.")
    question = question.strip()
    if len(question) > 500:
        error(422, "INVALID_REQUEST", "Business questions must be 500 characters or fewer.")
    raw_history = payload.get("history", [])
    if not isinstance(raw_history, list):
        error(422, "INVALID_REQUEST", "Conversation history must be a list of recent questions.")
    prior_questions = [
        item.strip()[:500] for item in raw_history[-4:]
        if isinstance(item, str) and item.strip()
    ]
    _enforce_ai_rate_limit(db, user)
    ps, pe = period(None, None, db, user.business_id)
    metrics = financial_metrics(db, user.business_id, ps, pe)
    growth, detected, _ = growth_and_alerts(db, user.business_id, ps, pe)
    sales = sales_analytics(db, user.business_id, ps, pe)
    customers = customer_analytics(db, user.business_id, ps, pe)
    tools = _analysis_tools(question, prior_questions)
    results = {}
    observations = []

    if "analyze_finances" in tools:
        categories = {}
        for expense in db.query(Expense).filter(
            Expense.business_id == user.business_id, Expense.date >= ps, Expense.date <= pe
        ).all():
            categories[expense.category] = categories.get(expense.category, 0) + expense.amount
        results["analyze_finances"] = {
            "metrics": metrics,
            "revenue_growth": growth,
            "expense_categories": [
                {"category": key, "amount": round(value, 2)}
                for key, value in sorted(categories.items(), key=lambda entry: entry[1], reverse=True)
            ],
        }
        margin = f"{metrics['profit_margin']:.2f}%" if metrics["profit_margin"] is not None else "unavailable"
        observations.append(
            f"Verified financials for {ps.isoformat()} to {pe.isoformat()}: revenue "
            f"INR {metrics['revenue']:,.2f}, recorded expenses INR {metrics['expenses']:,.2f}, "
            f"{metrics['profit_label'].lower()} INR {metrics['profit']:,.2f}, and profit margin {margin}."
        )
        if growth is not None:
            observations.append(f"Revenue change versus the previous equivalent period: {growth:.2f}%.")
        if results["analyze_finances"]["expense_categories"]:
            category = results["analyze_finances"]["expense_categories"][0]
            observations.append(
                f"Largest recorded expense category: {category['category']} "
                f"(INR {category['amount']:,.2f})."
            )

    if "analyze_sales" in tools:
        results["analyze_sales"] = {
            "monthly": sales["monthly"],
            "products_by_revenue": sales["products"][:5],
        }
        if sales["products"]:
            top = sales["products"][0]
            observations.append(
                f"Top product by recorded revenue: {top['product']} "
                f"(INR {top['revenue']:,.2f} across {top['units']} units)."
            )
        if len(sales["monthly"]) >= 2:
            current_month, previous_month = sales["monthly"][-1], sales["monthly"][-2]
            observations.append(
                f"Monthly revenue changed from INR {previous_month['revenue']:,.2f} "
                f"to INR {current_month['revenue']:,.2f} in the latest available month."
            )
        elif not sales["monthly"]:
            observations.append("No sales records are available in the selected reporting period.")

    if "analyze_inventory" in tools:
        inventory_rows = db.query(Inventory).filter(Inventory.business_id == user.business_id).all()
        latest_inventory = {}
        for item in inventory_rows:
            if item.product_id not in latest_inventory or item.snapshot_date > latest_inventory[item.product_id].snapshot_date:
                latest_inventory[item.product_id] = item
        inventory_data = [
            {"product": item.product_name, "stock": item.stock_quantity,
             "reorder_level": item.reorder_level, "snapshot_date": item.snapshot_date.isoformat()}
            for item in latest_inventory.values()
        ]
        results["analyze_inventory"] = {"latest_snapshot": inventory_data}
        low_stock = [
            item for item in inventory_data
            if item["stock"] <= item["reorder_level"]
        ]
        if low_stock:
            observations.extend(
                f"Low-stock item: {item['product']} has {item['stock']} units against a reorder level of "
                f"{item['reorder_level']} (snapshot {item['snapshot_date']})."
                for item in low_stock
            )
        elif inventory_data:
            observations.append("No products are at or below their reorder levels in the latest inventory snapshot.")
        else:
            observations.append("No inventory snapshots are available.")

    if "analyze_customers" in tools:
        results["analyze_customers"] = customers
        repeat_rate = f"{customers['repeat_rate']:.2f}%" if customers["repeat_rate"] is not None else "unavailable"
        observations.append(
            f"Customer activity: {customers['unique_customers']} unique customers, "
            f"{customers['repeat_customers']} repeat customers, repeat rate {repeat_rate}."
        )
        observations.extend(customers["data_quality_notes"])

    if "detect_business_risks" in tools:
        results["detect_business_risks"] = detected
        if detected:
            observations.extend(f"{alert['area']} risk: {alert['message']}" for alert in detected[:6])
        else:
            observations.append("No rule-based business risk conditions were detected in the selected period.")

    if "generate_growth_strategy" in tools:
        results["generate_growth_strategy"] = {
            "prioritized_rule_recommendations": rule_recommendations(detected),
            "human_approval_required": True,
        }

    if not observations:
        observations.append("There is not enough uploaded data to answer this question with verified observations.")

    verified_analysis = {
        "reporting_period": {"start": ps.isoformat(), "end": pe.isoformat()},
        "tools_used": tools,
        "results": results,
    }
    explanation, status = await generate_ai_explanation(question, verified_analysis, prior_questions)
    fallback_factors = []
    if "analyze_finances" in tools:
        fallback_factors.append("Possible factor to investigate: review expense categories and product-level margins.")
    if "analyze_sales" in tools:
        fallback_factors.append("Possible factor to investigate: compare recent product demand and pricing.")
    if "analyze_inventory" in tools:
        fallback_factors.append("Possible factor to investigate: compare stock levels with recent sales and supplier lead times.")
    if "analyze_customers" in tools:
        fallback_factors.append("Possible factor to investigate: review customer purchase cadence and retention outreach.")
    if not fallback_factors:
        fallback_factors.append("Possible contributing factors require review against the underlying business records.")
    fallback_actions = [
        item["suggested_action"] for item in rule_recommendations(detected)
    ][:4]
    if not fallback_actions:
        fallback_actions = ["Review the verified observations with the business owner before creating an action plan."]
    analysis = {
        "observations": observations[:8],
        "possible_factors": (explanation or {}).get("possible_factors") or fallback_factors,
        "suggested_actions": (explanation or {}).get("suggested_actions") or fallback_actions,
        "follow_up_questions": (explanation or {}).get("follow_up_questions") or [
            "Which supporting records should I review next?"
        ],
        "tools_used": tools,
        "limitations": "Observations are calculated from uploaded records. Possible factors are hypotheses, not causal findings.",
    }
    flat_metrics = {
        **metrics,
        "revenue_growth": growth,
        "active_alerts": len(detected),
        "unique_customers": customers["unique_customers"],
        "repeat_rate": customers["repeat_rate"],
    }
    return ok({
        "answer": " ".join(observations),
        "source": "AI-assisted" if explanation else "Rule-based analysis",
        "status": status,
        "reporting_period": {"start": ps.isoformat(), "end": pe.isoformat()},
        "supporting_metrics": flat_metrics,
        "analysis": analysis,
    })


@app.post("/api/recommendations/generate")
async def generate_recommendations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _enforce_ai_rate_limit(db, user)
    ps, pe = period(None, None, db, user.business_id)
    metrics = financial_metrics(db, user.business_id, ps, pe)
    revenue_growth, alerts, _ = growth_and_alerts(db, user.business_id, ps, pe)
    sales = sales_analytics(db, user.business_id, ps, pe)
    customers = customer_analytics(db, user.business_id, ps, pe)
    verified_evidence = [
        f"Revenue: INR {metrics['revenue']:,.2f}",
        f"Recorded expenses: INR {metrics['expenses']:,.2f}",
        f"Recorded profit: INR {metrics['profit']:,.2f}",
        f"Profit margin: {metrics['profit_margin']:.2f}%"
        if metrics["profit_margin"] is not None else "Profit margin: unavailable",
        f"Revenue growth: {revenue_growth:.2f}%" if revenue_growth is not None else "",
    ]
    verified_evidence.extend(
        f"{alert['area']} risk: {alert['message']}" for alert in alerts
    )
    verified_evidence.extend(
        f"Top product: {item['product']} revenue INR {item['revenue']:,.2f}"
        for item in sales["products"][:5]
    )
    verified_evidence.extend([
        f"Unique customers: {customers['unique_customers']}",
        f"Repeat customers: {customers['repeat_customers']}",
    ])
    verified_evidence = [item for item in verified_evidence if item]
    ai_items, status = await generate_ai_recommendations({
        "metrics": metrics,
        "alerts": alerts,
        "top_products": sales["products"][:5],
        "customers": {
            "unique_customers": customers["unique_customers"],
            "repeat_customers": customers["repeat_customers"],
            "repeat_rate": customers["repeat_rate"],
        },
        "period": {"start": ps.isoformat(), "end": pe.isoformat()},
        "verified_evidence": verified_evidence,
    })
    items = ai_items if ai_items else rule_recommendations(alerts)
    linked_ids = {
        row[0] for row in db.query(Action.recommendation_id).filter(
            Action.business_id == user.business_id,
            Action.recommendation_id.isnot(None),
        ).all()
    }
    for existing in db.query(Recommendation).filter(
        Recommendation.business_id == user.business_id
    ).all():
        if existing.id not in linked_ids:
            db.delete(existing)
    stored = []
    for item in items:
        rec = Recommendation(business_id=user.business_id, category=item["category"], title=item["title"],
                             description=item["description"], supporting_metrics=json.dumps(item["supporting_metrics"]),
                             priority=item["priority"], suggested_action=item["suggested_action"],
                             source=item["source"])
        db.add(rec)
        db.flush()
        stored.append({"id": rec.id, "category": rec.category, "title": rec.title, "description": rec.description,
                       "supporting_metrics": json.loads(rec.supporting_metrics), "priority": rec.priority,
                       "suggested_action": rec.suggested_action, "source": rec.source,
                       "explanation": _recommendation_explanation(rec, ps, pe)})
    db.commit()
    return ok({"recommendations": stored, "ai_status": status})


@app.get("/api/recommendations")
def get_recommendations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Recommendation).filter(Recommendation.business_id == user.business_id).order_by(Recommendation.created_at.desc()).all()
    start, end = period_bounds(db, user.business_id, None, None)
    return ok([{"id": r.id, "category": r.category, "title": r.title, "description": r.description,
                "supporting_metrics": json.loads(r.supporting_metrics), "priority": r.priority,
                "suggested_action": r.suggested_action, "source": r.source,
                "explanation": _recommendation_explanation(r, start, end)} for r in rows])


@app.post("/api/actions")
def create_action(payload: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rec_id = payload.get("recommendation_id")
    rec = db.get(Recommendation, rec_id) if rec_id else None
    if rec_id and (not rec or rec.business_id != user.business_id):
        error(404, "NOT_FOUND", "Recommendation not found.")
    assigned_to = payload.get("assigned_to")
    if assigned_to:
        assignee = db.get(User, assigned_to)
        if not assignee or assignee.business_id != user.business_id:
            error(404, "NOT_FOUND", "Assigned user not found.")
    due = date.fromisoformat(payload["due_date"]) if payload.get("due_date") else None
    action = Action(business_id=user.business_id, recommendation_id=rec_id,
                    assigned_to=assigned_to, due_date=due, status="Proposed")
    db.add(action)
    db.commit()
    db.refresh(action)
    return ok({"id": action.id, "recommendation_id": action.recommendation_id,
               "assigned_to": action.assigned_to, "due_date": action.due_date.isoformat() if action.due_date else None,
               "status": action.status, "created_at": action.created_at.isoformat()})


@app.patch("/api/actions/{action_id}")
def update_action(action_id: str, payload: dict, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    action = db.get(Action, action_id)
    if not action or action.business_id != user.business_id:
        error(404, "NOT_FOUND", "Action plan not found.")
    new_status = payload.get("status")
    if new_status:
        if not validate_action_transition(action.status, new_status):
            error(409, "INVALID_ACTION_TRANSITION", "This action transition is not allowed.")
        if new_status in ("Approved", "Rejected"):
            require_owner(user)
        if new_status in ("In Progress", "Completed"):
            if user.role == "Owner":
                pass
            elif action.assigned_to != user.id:
                error(403, "FORBIDDEN", "You do not have permission to perform this action.")
    if "assigned_to" in payload:
        assignee = db.get(User, payload["assigned_to"]) if payload["assigned_to"] else None
        if assignee and assignee.business_id != user.business_id:
            error(404, "NOT_FOUND", "Assigned user not found.")
        action.assigned_to = payload["assigned_to"]
    if "due_date" in payload:
        action.due_date = date.fromisoformat(payload["due_date"]) if payload["due_date"] else None
    if new_status:
        action.status = new_status
    db.commit()
    return ok({"id": action.id, "status": action.status, "assigned_to": action.assigned_to,
               "due_date": action.due_date.isoformat() if action.due_date else None})


@app.get("/api/actions")
def list_actions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Action).filter(Action.business_id == user.business_id).order_by(Action.created_at.desc()).all()
    result = []
    for a in rows:
        recommendation = db.get(Recommendation, a.recommendation_id) if a.recommendation_id else None
        result.append({"id": a.id, "recommendation_id": a.recommendation_id,
                "title": recommendation.title if recommendation else "Business follow-up",
                "description": recommendation.suggested_action if recommendation else "Review this action with your team.",
                "assigned_to": a.assigned_to, "due_date": a.due_date.isoformat() if a.due_date else None,
                "status": a.status, "created_at": a.created_at.isoformat()})
    return ok(result)


@app.get("/api/data/uploads")
def list_uploads(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Upload).filter(Upload.business_id == user.business_id).order_by(Upload.created_at.desc()).all()
    return ok([{"id": r.id, "filename": r.filename, "record_type": r.record_type, "accepted": r.accepted,
                "rejected": r.rejected, "duplicates": r.duplicates, "created_at": r.created_at.isoformat()} for r in rows])


@app.post("/api/demo/load")
def load_demo(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_owner(user)
    bid = user.business_id
    _clear_business_workspace(db, bid)
    business = db.get(Business, bid)
    business.demo_mode = True
    _seed_demo_data(db, bid, user.id)
    db.commit()
    return ok({"message": "Fictional demo data loaded successfully.", "demo_mode": True,
               "records": {"sales": 24, "expenses": 24, "inventory": 4, "customers": 5,
                           "recommendations": db.query(Recommendation).filter(
                               Recommendation.business_id == bid).count(),
                           "actions": db.query(Action).filter(Action.business_id == bid).count()}})


@app.get("/api/reports/download")
def download_report(format: str = "pdf", start: str | None = None, end: str | None = None,
                    user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if format.lower() not in ("csv", "pdf"):
        error(422, "INVALID_FORMAT", "Choose either PDF or CSV format.")
    ps, pe = period(start, end, db, user.business_id)
    metrics = financial_metrics(db, user.business_id, ps, pe)
    growth, alerts, _ = growth_and_alerts(db, user.business_id, ps, pe)
    b = db.get(Business, user.business_id)
    recommendations = db.query(Recommendation).filter(
        Recommendation.business_id == user.business_id
    ).order_by(Recommendation.created_at.desc()).limit(5).all()
    actions = db.query(Action).filter(
        Action.business_id == user.business_id
    ).order_by(Action.created_at.desc()).limit(10).all()
    if format.lower() == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["metric", "value"])
        writer.writerow(["reporting_start", ps.isoformat()])
        writer.writerow(["reporting_end", pe.isoformat()])
        writer.writerow(["currency", "INR"])
        for key, value in metrics.items():
            writer.writerow([key, value if value is not None else "unavailable"])
        writer.writerow(["revenue_growth", growth if growth is not None else "unavailable"])
        writer.writerow(["active_alerts", len(alerts)])
        for alert in alerts:
            writer.writerow([f"alert:{alert['area']}", alert["message"]])
        for recommendation in recommendations:
            writer.writerow([
                f"recommendation:{recommendation.category}",
                f"{recommendation.title} — {recommendation.suggested_action}",
            ])
        for action in actions:
            recommendation = db.get(Recommendation, action.recommendation_id) if action.recommendation_id else None
            writer.writerow([
                f"action:{action.status}",
                recommendation.title if recommendation else "Business follow-up",
            ])
        return StreamingResponse(io.BytesIO(output.getvalue().encode("utf-8")),
                                 media_type="text/csv",
                                 headers={"Content-Disposition": 'attachment; filename="bizgrowth-report.csv"'})
    buffer = io.BytesIO()
    p = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4
    p.setTitle("BizGrowth AI Business Report")
    p.drawString(50, height - 60, "BizGrowth AI – Business Performance Report")
    p.drawString(50, height - 82, f"{b.name} | {ps.isoformat()} to {pe.isoformat()} | Fictional demo: {'Yes' if b.demo_mode else 'No'}")
    y = height - 120
    labels = [("Revenue", metrics["revenue"]), ("Expenses", metrics["expenses"]),
              ("Recorded Profit", metrics["profit"]), ("Profit Margin", metrics["profit_margin"]),
              ("Revenue Growth", growth)]
    for label, value in labels:
        text = "Unavailable" if value is None else (f"{value:.2f}%" if "Margin" in label or "Growth" in label else f"₹{value:,.2f}")
        p.drawString(50, y, f"{label}: {text}")
        y -= 22
    y -= 10
    p.drawString(50, y, "Business Alerts")
    y -= 20
    for alert in alerts or [{"message": "No significant alerts detected."}]:
        p.drawString(60, y, f"- {alert['message']}")
        y -= 18
    y -= 8
    p.drawString(50, y, "Recommendations and Action Plans")
    y -= 18
    for recommendation in recommendations[:3]:
        p.drawString(60, y, f"- {recommendation.priority} · {recommendation.title[:85]}")
        y -= 16
    for action in actions[:3]:
        recommendation = db.get(Recommendation, action.recommendation_id) if action.recommendation_id else None
        title = recommendation.title if recommendation else "Business follow-up"
        p.drawString(60, y, f"- Action {action.status}: {title[:75]}")
        y -= 16
    p.drawString(50, 50, "Generated by BizGrowth AI. Recommendations are decision support, not financial guarantees.")
    p.save()
    buffer.seek(0)
    return StreamingResponse(buffer, media_type="application/pdf",
                             headers={"Content-Disposition": 'attachment; filename="bizgrowth-report.pdf"'})
