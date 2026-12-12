from collections import defaultdict
from datetime import date
from typing import Iterable
from sqlalchemy.orm import Session
from .models import Sale, Expense, Inventory


def period_bounds(db: Session, business_id: str, start: date | None, end: date | None):
    sales = db.query(Sale).filter(Sale.business_id == business_id).all()
    expenses = db.query(Expense).filter(Expense.business_id == business_id).all()
    all_dates = [r.date for r in sales + expenses]
    if not all_dates:
        return start or date.today().replace(day=1), end or date.today()
    if start is None:
        start = min(all_dates)
        latest = max(all_dates)
        if (latest - start).days > 90:
            start = latest.replace(day=1)
            # Include two preceding months for a meaningful three-month reporting window.
            year, month = start.year, start.month
            month -= 2
            while month < 1:
                month += 12
                year -= 1
            start = date(year, month, 1)
    if end is None:
        end = max(all_dates)
    return start, end


def pct(previous: float, current: float) -> float | None:
    if previous == 0:
        return None
    return round(((current - previous) / previous) * 100, 2)


def financial_metrics(db: Session, business_id: str, start: date, end: date) -> dict:
    sales = db.query(Sale).filter(Sale.business_id == business_id, Sale.date >= start, Sale.date <= end).all()
    expenses = db.query(Expense).filter(Expense.business_id == business_id, Expense.date >= start, Expense.date <= end).all()
    revenue = round(sum(s.total_amount for s in sales), 2)
    expense_total = round(sum(e.amount for e in expenses), 2)
    profit = round(revenue - expense_total, 2)
    margin = round((profit / revenue) * 100, 2) if revenue else None
    return {"revenue": revenue, "expenses": expense_total, "profit": profit,
            "profit_margin": margin, "profit_label": "Estimated recorded profit" if not expenses else "Recorded profit"}


def previous_period(start: date, end: date):
    span = (end - start).days + 1
    return start - __import__("datetime").timedelta(days=span), start - __import__("datetime").timedelta(days=1)


def growth_and_alerts(db: Session, business_id: str, start: date, end: date) -> tuple[float | None, list[dict], dict]:
    current = financial_metrics(db, business_id, start, end)
    ps, pe = previous_period(start, end)
    previous = financial_metrics(db, business_id, ps, pe)
    growth = pct(previous["revenue"], current["revenue"])
    alerts = []
    period_sales = db.query(Sale).filter(Sale.business_id == business_id, Sale.date >= start, Sale.date <= end).all()
    monthly_revenue = defaultdict(float)
    for sale in period_sales:
        monthly_revenue[sale.date.strftime("%Y-%m")] += sale.total_amount
    ordered_months = sorted(monthly_revenue)
    if len(ordered_months) >= 2:
        previous_month_revenue = monthly_revenue[ordered_months[-2]]
        latest_month_revenue = monthly_revenue[ordered_months[-1]]
        monthly_growth = pct(previous_month_revenue, latest_month_revenue)
        if monthly_growth is not None and monthly_growth < -10:
            alerts.append({"area": "Sales", "severity": "High", "metric": "Latest month revenue",
                           "value": monthly_growth,
                           "message": f"Latest month revenue declined by {abs(monthly_growth):.2f}% compared with the previous month.",
                           "next_step": "Review product demand, pricing and recent sales activity."})
    if growth is not None and growth < -10:
        alerts.append({"area": "Sales", "severity": "High", "metric": "Revenue growth", "value": growth,
                       "message": f"Revenue declined by {abs(growth):.2f}% compared with the previous equivalent period.",
                       "next_step": "Review product demand, pricing and recent sales activity."})
    if previous["profit_margin"] is not None and current["profit_margin"] is not None:
        margin_change = round(current["profit_margin"] - previous["profit_margin"], 2)
        if margin_change < -5:
            alerts.append({"area": "Finance", "severity": "High", "metric": "Profit margin change", "value": margin_change,
                           "message": f"Profit margin decreased by {abs(margin_change):.2f} percentage points.",
                           "next_step": "Compare expense categories and consider cost controls."})
    if current["revenue"] > previous["revenue"] and current["profit"] < previous["profit"]:
        alerts.append({"area": "Finance", "severity": "High", "metric": "Revenue vs profit",
                       "value": current["profit"] - previous["profit"],
                       "message": "Revenue increased while recorded profit decreased.",
                       "next_step": "Review major expense categories and gross margins."})

    inventory = db.query(Inventory).filter(Inventory.business_id == business_id).all()
    latest = {}
    for item in inventory:
        if item.product_id not in latest or item.snapshot_date > latest[item.product_id].snapshot_date:
            latest[item.product_id] = item
    sales = db.query(Sale).filter(Sale.business_id == business_id, Sale.date >= start, Sale.date <= end).all()
    units = defaultdict(int)
    for sale in sales:
        units[sale.product_id] += sale.quantity
    months = max(1, ((end.year - start.year) * 12 + end.month - start.month + 1))
    for item in latest.values():
        if item.stock_quantity <= item.reorder_level:
            alerts.append({"area": "Inventory", "severity": "High", "metric": item.product_name,
                           "value": item.stock_quantity,
                           "message": f"{item.product_name} stock ({item.stock_quantity}) is at or below reorder level ({item.reorder_level}).",
                           "next_step": "Review replenishment requirements."})
        average_monthly = units[item.product_id] / months
        if average_monthly > 0 and item.stock_quantity > 3 * average_monthly:
            alerts.append({"area": "Inventory", "severity": "Medium", "metric": item.product_name,
                           "value": item.stock_quantity,
                           "message": f"{item.product_name} may have excess stock relative to monthly sales.",
                           "next_step": "Review stocking levels and promotion opportunities."})
    return growth, alerts, {"months": months, "expenses_recorded": bool(db.query(Expense).filter(Expense.business_id == business_id).first())}


def sales_analytics(db: Session, business_id: str, start: date, end: date) -> dict:
    sales = db.query(Sale).filter(Sale.business_id == business_id, Sale.date >= start, Sale.date <= end).all()
    monthly = defaultdict(lambda: [0.0, 0])
    products = defaultdict(lambda: {"revenue": 0.0, "units": 0})
    for s in sales:
        key = s.date.strftime("%Y-%m")
        monthly[key][0] += s.total_amount
        monthly[key][1] += s.quantity
        products[s.product_name]["revenue"] += s.total_amount
        products[s.product_name]["units"] += s.quantity
    return {"monthly": [{"period": k, "revenue": round(v[0], 2), "units": v[1]} for k, v in sorted(monthly.items())],
            "products": [{"product": k, "revenue": round(v["revenue"], 2), "units": v["units"]}
                         for k, v in sorted(products.items(), key=lambda x: x[1]["revenue"], reverse=True)]}


def customer_analytics(db: Session, business_id: str, start: date, end: date) -> dict:
    sales = db.query(Sale).filter(Sale.business_id == business_id, Sale.date >= start, Sale.date <= end).all()
    purchases = defaultdict(int)
    missing = 0
    for s in sales:
        if s.customer_id:
            purchases[s.customer_id] += 1
        else:
            missing += 1
    unique = len(purchases)
    repeat = sum(1 for count in purchases.values() if count > 1)
    rate = round((repeat / unique) * 100, 2) if unique else None
    return {"unique_customers": unique, "repeat_customers": repeat, "repeat_rate": rate,
            "missing_customer_ids": missing,
            "data_quality_notes": ["Sales without customer identifiers were excluded from customer-specific calculations." ] if missing else []}
