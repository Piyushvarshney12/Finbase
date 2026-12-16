from fastapi import APIRouter

from app.api.v1 import auth, dashboard, projects, tasks

api_router = APIRouter()

_unauthorized = {401: {"description": "Missing, invalid, expired or revoked token"}}
_not_found = {404: {"description": "Resource not found (or not visible to you)"}}

api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(
    projects.router,
    prefix="/projects",
    tags=["Projects"],
    responses={**_unauthorized, **_not_found},
)
api_router.include_router(
    tasks.router,
    prefix="/projects/{project_id}/tasks",
    tags=["Tasks"],
    responses={**_unauthorized, **_not_found},
)
api_router.include_router(
    dashboard.router,
    prefix="/dashboard",
    tags=["Dashboard"],
    responses=_unauthorized,
)