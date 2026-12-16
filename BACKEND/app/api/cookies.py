from fastapi import Response

from app.core.config import settings


def set_auth_cookie(response: Response, token: str, max_age: int) -> None:
    response.set_cookie(
        key=settings.COOKIE_NAME,
        value=token,
        max_age=max_age,
        httponly=True,                     # not readable from JavaScript
        secure=settings.COOKIE_SECURE,     # HTTPS only when enabled
        samesite=settings.COOKIE_SAMESITE,
        path=settings.API_V1_PREFIX,       # only sent to API routes
    )


def clear_auth_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.COOKIE_NAME,
        path=settings.API_V1_PREFIX,
        secure=settings.COOKIE_SECURE,
        httponly=True,
        samesite=settings.COOKIE_SAMESITE,
    )