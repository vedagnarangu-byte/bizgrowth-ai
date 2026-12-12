import hashlib
import secrets
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from .config import settings
from .database import get_db
from .models import User


bearer = HTTPBearer(auto_error=False)
LEGACY_SHARED_DEMO_EMAIL = "demo@bizgrowth.ai"


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, digest = stored.split("$", 1)
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()
        return secrets.compare_digest(candidate, digest)
    except ValueError:
        return False


def create_token(user_id: str) -> str:
    return _create_token(user_id, settings.jwt_expiry_minutes)


def create_demo_token(user_id: str) -> str:
    return _create_token(user_id, 360)


def _create_token(user_id: str, expires_minutes: int) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
                     db: Session = Depends(get_db)) -> User:
    if credentials is None:
        raise HTTPException(401, "Authentication required")
    try:
        payload = jwt.decode(credentials.credentials, settings.jwt_secret, algorithms=["HS256"])
        user_id = payload["sub"]
    except (jwt.PyJWTError, KeyError, TypeError):
        raise HTTPException(401, "Authentication required")
    user = db.get(User, user_id)
    if user is None or user.email == LEGACY_SHARED_DEMO_EMAIL:
        raise HTTPException(401, "Authentication required")
    return user


def require_owner(user: User) -> None:
    if user.role != "Owner":
        raise HTTPException(403, "You do not have permission to perform this action.")
