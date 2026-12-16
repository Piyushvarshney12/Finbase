from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import ConflictError, ForbiddenError, UnauthorizedError
from app.core.logging import get_logger
from app.core.security import (
    InvalidTokenError,
    TokenPayload,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories import TokenRepository, UserRepository
from app.schemas.auth import AuthData, LoginRequest, RegisterRequest, TokenData
from app.schemas.user import UserRead

logger = get_logger(__name__)

# Verified against when the email is unknown, so "no such user" and
# "wrong password" take about the same time (prevents user enumeration by timing).
_DUMMY_HASH = hash_password("timing-attack-protection")


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.users = UserRepository(db)
        self.tokens = TokenRepository(db)

    def _auth_data(self, user: User) -> AuthData:
        token, _ = create_access_token(user.id)
        return AuthData(
            user=UserRead.model_validate(user),
            token=TokenData(
                access_token=token,
                expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            ),
        )

    def register(self, data: RegisterRequest) -> AuthData:
        if self.users.get_by_email(data.email):
            raise ConflictError("An account with this email already exists")

        try:
            user = self.users.create(
                email=data.email,
                full_name=data.full_name,
                hashed_password=hash_password(data.password),
            )
            self.db.commit()
        except IntegrityError:
            # Two simultaneous registrations passed the check above;
            # the unique constraint is the real guard.
            self.db.rollback()
            raise ConflictError("An account with this email already exists")

        logger.info("User registered: id=%s", user.id)
        return self._auth_data(user)

    def login(self, data: LoginRequest) -> AuthData:
        user = self.users.get_by_email(data.email)
        password_ok = verify_password(
            data.password, user.hashed_password if user else _DUMMY_HASH
        )
        if user is None or not password_ok:
            logger.info("Failed login attempt")
            raise UnauthorizedError("Invalid email or password")
        if not user.is_active:
            raise ForbiddenError("Your account is inactive")

        logger.info("User logged in: id=%s", user.id)
        return self._auth_data(user)

    def authenticate(self, token: str) -> tuple[User, TokenPayload]:
        """Used by the auth dependency on every protected request."""
        try:
            payload = decode_access_token(token)
        except InvalidTokenError:
            raise UnauthorizedError("Invalid or expired token")

        if self.tokens.is_blocked(payload.jti):
            raise UnauthorizedError("Token has been revoked")

        user = self.users.get_by_id(payload.user_id)
        if user is None or not user.is_active:
            raise UnauthorizedError("User not found or inactive")
        return user, payload

    def logout(self, payload: TokenPayload) -> None:
        self.tokens.add(payload.jti, payload.expires_at)
        self.db.commit()
        logger.info("User logged out: id=%s", payload.user_id)