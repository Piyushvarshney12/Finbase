from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.logging import get_logger

logger = get_logger(__name__)


# ---------- Domain exceptions ----------

class AppException(Exception):
    status_code: int = 500
    code: str = "internal_error"
    message: str = "Internal server error"

    def __init__(self, message: str | None = None, details: Any = None):
        self.message = message or self.message
        self.details = details
        super().__init__(self.message)


class BadRequestError(AppException):
    status_code = 400
    code = "bad_request"
    message = "Bad request"


class UnauthorizedError(AppException):
    status_code = 401
    code = "unauthorized"
    message = "Authentication required"


class ForbiddenError(AppException):
    """Raised by the PBAC layer when a policy denies an action."""
    status_code = 403
    code = "forbidden"
    message = "You are not allowed to perform this action"


class NotFoundError(AppException):
    status_code = 404
    code = "not_found"
    message = "Resource not found"


class ConflictError(AppException):
    status_code = 409
    code = "conflict"
    message = "Resource already exists"


class UnprocessableError(AppException):
    """Request is well-formed but violates a business rule."""
    status_code = 422
    code = "unprocessable"
    message = "Request cannot be processed"


# ---------- Response helper ----------

def _error_response(
    status_code: int,
    code: str,
    message: str,
    details: Any = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    body: dict[str, Any] = {
        "success": False,
        "error": {"code": code, "message": message},
    }
    if details is not None:
        body["error"]["details"] = details
    return JSONResponse(status_code=status_code, content=body, headers=headers)


# ---------- Handlers ----------

async def app_exception_handler(_: Request, exc: AppException) -> JSONResponse:
    headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
    if exc.status_code >= 500:
        logger.error("AppException: %s", exc.message)
    else:
        logger.info("%s: %s", exc.code, exc.message)
    return _error_response(exc.status_code, exc.code, exc.message, exc.details, headers)


async def validation_exception_handler(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    # Built manually: raw exc.errors() can contain non-JSON-serializable objects
    details = [
        {
            "field": ".".join(str(p) for p in err["loc"] if p not in ("body", "query", "path")),
            "message": err["msg"],
        }
        for err in exc.errors()
    ]
    return _error_response(422, "validation_error", "Invalid input", details)


async def http_exception_handler(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    # Covers framework-raised errors (404 for unknown routes, 405, etc.)
    return _error_response(
        exc.status_code,
        "http_error",
        str(exc.detail),
        headers=getattr(exc, "headers", None),
    )


async def integrity_error_handler(_: Request, exc: IntegrityError) -> JSONResponse:
    # Safety net for races that slip past service-level checks (e.g. duplicate email)
    logger.warning("IntegrityError: %s", exc.orig)
    return _error_response(
        409, "conflict", "The request conflicts with existing data"
    )


async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled exception")
    # Never leak internals to the client
    return _error_response(500, "internal_error", "Internal server error")


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppException, app_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)
    app.add_exception_handler(IntegrityError, integrity_error_handler)
    app.add_exception_handler(Exception, unhandled_exception_handler)