from fastapi import APIRouter , Response

from app.api.deps import AuthServiceDep, CurrentAuth, CurrentUser
from app.api.responses import ok
from app.schemas.auth import AuthData, LoginRequest, RegisterRequest
from app.schemas.common import ApiResponse
from app.schemas.user import UserRead
from app.api.cookies import clear_auth_cookie, set_auth_cookie

router = APIRouter()


@router.post(
    "/register",
    response_model=ApiResponse[AuthData],
    status_code=201,
    summary="Register a new user",
    responses={409: {"description": "Email already registered"}},
)
def register(data: RegisterRequest, response: Response, service: AuthServiceDep):
    auth = service.register(data)
    set_auth_cookie(response, auth.token.access_token, auth.token.expires_in)
    return ok(auth, "Registration successful")


@router.post(
    "/login",
    response_model=ApiResponse[AuthData],
    summary="Log in and receive an access token",
    responses={401: {"description": "Invalid credentials"}},
)
def login(data: LoginRequest, response: Response, service: AuthServiceDep):
    auth = service.login(data)
    set_auth_cookie(response, auth.token.access_token, auth.token.expires_in)
    return ok(auth, "Login successful")


@router.post(
    "/logout",
    response_model=ApiResponse[None],
    summary="Revoke the current access token",
)
def logout(auth: CurrentAuth, response: Response, service: AuthServiceDep):
    _, payload = auth
    service.logout(payload)
    clear_auth_cookie(response)
    return ok(None, "Logged out successfully")


@router.get("/me", response_model=ApiResponse[UserRead], summary="Current user")
def me(user: CurrentUser):
    return ok(UserRead.model_validate(user))