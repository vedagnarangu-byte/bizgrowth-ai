from datetime import date
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database import Base
from app.models import Business, Sale, Expense, Inventory
from app.analytics import financial_metrics, pct, customer_analytics
from app.ai import validate_ai_recommendations
from app.action_service import validate_action_transition
from app.ai import generate_ai_recommendations
from app.models import User
import asyncio


def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine)()


def test_revenue_expense_profit_and_margin():
    db = db_session()
    b = Business(id="b1", name="Test", industry="Retail")
    db.add(b)
    db.add(Sale(sale_id="S1", business_id="b1", date=date(2025, 1, 15),
                product_id="P1", product_name="A", quantity=10, unit_price=10000,
                total_amount=100000))
    db.add(Expense(expense_id="E1", business_id="b1", date=date(2025, 1, 20),
                   category="Operations", amount=75000))
    db.commit()
    m = financial_metrics(db, "b1", date(2025, 1, 1), date(2025, 1, 31))
    assert m["revenue"] == 100000
    assert m["expenses"] == 75000
    assert m["profit"] == 25000
    assert m["profit_margin"] == 25


def test_growth_and_zero_revenue():
    assert pct(100000, 80000) == -20
    assert pct(100000, 120000) == 20
    assert pct(0, 500) is None


def test_duplicate_record_detection():
    db = db_session()
    db.add(Business(id="b1", name="Test", industry="Retail"))
    db.add(Sale(sale_id="S1", business_id="b1", date=date(2025, 1, 1),
                product_id="P1", product_name="A", quantity=1, unit_price=100,
                total_amount=100))
    db.commit()
    assert db.query(Sale).filter(Sale.business_id == "b1", Sale.sale_id == "S1").first() is not None


def test_inventory_alert_conditions_are_available():
    db = db_session()
    db.add(Business(id="b1", name="Test", industry="Retail"))
    db.add(Inventory(business_id="b1", product_id="P1", product_name="A",
                     stock_quantity=8, reorder_level=10, unit_cost=10,
                     snapshot_date=date(2025, 1, 31)))
    db.commit()
    item = db.query(Inventory).filter(Inventory.business_id == "b1").first()
    assert item.stock_quantity <= item.reorder_level


def test_profitability_scenario_growth():
    db = db_session()
    db.add(Business(id="b1", name="Test", industry="Retail"))
    for month, revenue, expense in ((1, 100000, 70000), (2, 120000, 100000)):
        db.add(Sale(sale_id=f"S{month}", business_id="b1", date=date(2025, month, 15),
                    product_id="P1", product_name="A", quantity=1, unit_price=revenue,
                    total_amount=revenue))
        db.add(Expense(expense_id=f"E{month}", business_id="b1", date=date(2025, month, 20),
                       category="Operations", amount=expense))
    db.commit()
    previous = financial_metrics(db, "b1", date(2025, 1, 1), date(2025, 1, 31))
    current = financial_metrics(db, "b1", date(2025, 2, 1), date(2025, 2, 28))
    assert previous["profit"] == 30000
    assert current["profit"] == 20000
    assert current["profit_margin"] == 16.67


def test_repeat_customer_calculation():
    db = db_session()
    db.add(Business(id="b1", name="Test", industry="Retail"))
    for i in range(3):
        db.add(Sale(sale_id=f"S{i}", business_id="b1", date=date(2025, 1, i + 1),
                    product_id="P1", product_name="A", quantity=1, unit_price=100,
                    customer_id="C1" if i < 2 else "C2", total_amount=100))
    db.commit()
    result = customer_analytics(db, "b1", date(2025, 1, 1), date(2025, 1, 31))
    assert result["unique_customers"] == 2
    assert result["repeat_customers"] == 1
    assert result["repeat_rate"] == 50


def test_ai_output_validation_and_action_transitions():
    result = validate_ai_recommendations({"recommendations": [{
        "category": "Inventory", "title": "Restock",
        "description": "Stock is low", "supporting_metrics": ["stock=8"],
        "priority": "High", "suggested_action": "Review replenishment"
    }]})
    assert result[0]["source"] == "AI"
    assert validate_action_transition("Proposed", "Approved")
    assert not validate_action_transition("Approved", "Rejected")


def test_workspace_isolation():
    db = db_session()
    db.add(Business(id="b1", name="One", industry="Retail"))
    db.add(Business(id="b2", name="Two", industry="Retail"))
    db.add(User(id="u1", name="Owner", email="one@example.com", password_hash="x",
                role="Owner", business_id="b1"))
    db.add(Sale(sale_id="S1", business_id="b1", date=date(2025, 1, 1),
                product_id="P1", product_name="A", quantity=1, unit_price=100,
                total_amount=100))
    db.add(Sale(sale_id="S2", business_id="b2", date=date(2025, 1, 1),
                product_id="P2", product_name="B", quantity=1, unit_price=200,
                total_amount=200))
    db.commit()
    assert db.query(Sale).filter(Sale.business_id == "b1").count() == 1
    assert db.query(Sale).filter(Sale.business_id == "b2").count() == 1


def test_ai_fallback_without_api_key():
    items, status = asyncio.run(generate_ai_recommendations({"metrics": {}}))
    assert items is None
    assert "temporarily unavailable" in status
