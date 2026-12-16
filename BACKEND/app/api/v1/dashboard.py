from fastapi import APIRouter

from app.api.deps import CurrentUser, DashboardServiceDep
from app.api.responses import ok
from app.schemas.common import ApiResponse
from app.schemas.dashboard import DashboardStats

router = APIRouter()


@router.get(
    "/stats",
    response_model=ApiResponse[DashboardStats],
    summary="Dashboard statistics for the current user",
)
def dashboard_stats(user: CurrentUser, service: DashboardServiceDep):
    return ok(service.get_stats(user))