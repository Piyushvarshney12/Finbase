import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class InvalidTokenError(Exception):
    """Raised when a JWT is malformed, expired, tampered with, or the wrong type."""


@dataclass(frozen=True)
class TokenPayload:
    user_id: int
    jti: str
    expires_at: datetime  # naive UTC, matches how MySQL DATETIME is stored


# ---------- Passwords ----------

def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


# ---------- JWT ----------

def create_access_token(user_id: int) -> tuple[str, TokenPayload]:
    """Returns (encoded_token, payload). Each token gets a unique jti so it
    can be revoked individually on logout."""
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    jti = str(uuid.uuid4())

    claims = {
        "sub": str(user_id),
        "jti": jti,
        "type": "access",
        "iat": now,
        "exp": expire,
    }
    token = jwt.encode(claims, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    payload = TokenPayload(
        user_id=user_id, jti=jti, expires_at=expire.replace(tzinfo=None)
    )
    return token, payload


def decode_access_token(token: str) -> TokenPayload:
    """Validates signature, expiry and token type. Blocklist checking
    happens in the auth service, because it needs the database."""
    try:
        claims = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM]
        )
    except JWTError as exc:
        raise InvalidTokenError("Invalid or expired token") from exc

    if claims.get("type") != "access":
        raise InvalidTokenError("Wrong token type")

    sub, jti, exp = claims.get("sub"), claims.get("jti"), claims.get("exp")
    if not sub or not jti or exp is None:
        raise InvalidTokenError("Token is missing required claims")

    try:
        user_id = int(sub)
    except (TypeError, ValueError) as exc:
        raise InvalidTokenError("Invalid subject claim") from exc

    expires_at = datetime.fromtimestamp(exp, tz=timezone.utc).replace(tzinfo=None)
    return TokenPayload(user_id=user_id, jti=jti, expires_at=expires_at)