from fastapi import APIRouter

from app.api.deps import AuthServiceDep, CurrentAuth, CurrentUser
from app.api.responses import ok
from app.schemas.auth import AuthData, LoginRequest, RegisterRequest
from app.schemas.common import ApiResponse
from app.schemas.user import UserRead

router = APIRouter()


@router.post(
    "/register",
    response_model=ApiResponse[AuthData],
    status_code=201,
    summary="Register a new user",
    responses={409: {"description": "Email already registered"}},
)
def register(data: RegisterRequest, service: AuthServiceDep):
    return ok(service.register(data), "Registration successful")


@router.post(
    "/login",
    response_model=ApiResponse[AuthData],
    summary="Log in and receive an access token",
    responses={401: {"description": "Invalid credentials"}},
)
def login(data: LoginRequest, service: AuthServiceDep):
    return ok(service.login(data), "Login successful")


@router.post(
    "/logout",
    response_model=ApiResponse[None],
    summary="Revoke the current access token",
)
def logout(auth: CurrentAuth, service: AuthServiceDep):
    _, payload = auth
    service.logout(payload)
    return ok(None, "Logged out successfully")


@router.get("/me", response_model=ApiResponse[UserRead], summary="Current user")
def me(user: CurrentUser):
    return ok(UserRead.model_validate(user))