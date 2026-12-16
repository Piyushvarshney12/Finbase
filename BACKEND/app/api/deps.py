from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import UnauthorizedError
from app.core.security import TokenPayload
from app.db.session import get_db
from app.models.user import User
from app.services import AuthService, DashboardService, ProjectService, TaskService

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

def get_current_auth(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    auth_service: AuthServiceDep,
) -> tuple[User, TokenPayload]:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Authentication required")
    return auth_service.authenticate(credentials.credentials)


def get_current_user(
    auth: Annotated[tuple[User, TokenPayload], Depends(get_current_auth)],
) -> User:
    return auth[0]


CurrentAuth = Annotated[tuple[User, TokenPayload], Depends(get_current_auth)]
CurrentUser = Annotated[User, Depends(get_current_user)]