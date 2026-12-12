from app.database import Base, SessionLocal, engine
from app.main import _create_demo_workspace


def seed() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        business, user, password, expires_at = _create_demo_workspace(db)
        db.commit()
        print("Temporary fictional demo workspace ready.")
        print(f"Business: {business.name}")
        print(f"Email: {user.email}")
        print(f"Password: {password}")
        print(f"Expires at: {expires_at.isoformat()} UTC")


if __name__ == "__main__":
    seed()
