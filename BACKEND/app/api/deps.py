from typing import Annotated
from urllib.parse import urlparse

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import TokenPayload
from app.db.session import get_db
from app.models.user import User
from app.services import AuthService, DashboardService, ProjectService, TaskService

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}

# auto_error=False so a missing header goes through OUR exception handler
# and returns the standard error envelope instead of FastAPI's default body.
bearer_scheme = HTTPBearer(auto_error=False, description="Paste the access token")

DbSession = Annotated[Session, Depends(get_db)]


# ---------- service providers ----------
# get_db is resolved once per request, so every service in a request
# shares the same session (and therefore the same transaction).

def get_auth_service(db: DbSession) -> AuthService:
    return AuthService(db)


def get_project_service(db: DbSession) -> ProjectService:
    return ProjectService(db)


def get_task_service(db: DbSession) -> TaskService:
    return TaskService(db)


def get_dashboard_service(db: DbSession) -> DashboardService:
    return DashboardService(db)


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]
ProjectServiceDep = Annotated[ProjectService, Depends(get_project_service)]
TaskServiceDep = Annotated[TaskService, Depends(get_task_service)]
DashboardServiceDep = Annotated[DashboardService, Depends(get_dashboard_service)]


# ---------- authentication ----------

def _verify_origin(request: Request) -> None:
    """CSRF defense for cookie-authenticated, state-changing requests: the browser
    always sends Origin (or at least Referer) on these, and a cross-site attacker
    cannot forge it."""
    origin = request.headers.get("origin")
    if not origin:
        referer = request.headers.get("referer")
        if referer:
            parsed = urlparse(referer)
            origin = f"{parsed.scheme}://{parsed.netloc}"

    own_origin = f"{request.url.scheme}://{request.url.netloc}"  # e.g. Swagger UI
    if not origin or (origin != own_origin and origin not in settings.CORS_ORIGINS):
        raise ForbiddenError("Request origin is not allowed")

def get_current_auth(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    auth_service: AuthServiceDep,
) -> tuple[User, TokenPayload]:
    token: str | None = None
    via_cookie = False

    if credentials is not None and credentials.scheme.lower() == "bearer":
        token = credentials.credentials
    else:
        token = request.cookies.get(settings.COOKIE_NAME)
        via_cookie = token is not None

    if not token:
        raise UnauthorizedError("Authentication required")
    if via_cookie and request.method not in SAFE_METHODS:
        _verify_origin(request)
    return auth_service.authenticate(token)


def get_current_user(
    auth: Annotated[tuple[User, TokenPayload], Depends(get_current_auth)],
) -> User:
    return auth[0]


CurrentAuth = Annotated[tuple[User, TokenPayload], Depends(get_current_auth)]
CurrentUser = Annotated[User, Depends(get_current_user)]