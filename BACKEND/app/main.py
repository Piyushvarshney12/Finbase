import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.deps import DbSession
from app.api.v1.router import api_router
from app.authorization.engine import get_engine
from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import get_logger, setup_logging
from app.db.session import engine

setup_logging()
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Fail fast: a malformed policies.yaml stops startup instead of
    # surfacing as a 500 on the first request.
    get_engine()
    logger.info("Policies loaded. Starting %s (%s)", settings.APP_NAME, settings.APP_ENV)
    yield
    engine.dispose()
    logger.info("Shutdown complete")


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description=(
            "Project management API with JWT authentication and "
            "policy-based access control (PBAC)."
        ),
        openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # Bearer tokens travel in a header, not cookies, so credentials mode stays off
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
        started = time.perf_counter()
        response: Response = await call_next(request)
        elapsed_ms = (time.perf_counter() - started) * 1000
        response.headers["X-Request-ID"] = request_id
        logger.info(
            "%s %s -> %s (%.1f ms) [%s]",
            request.method, request.url.path, response.status_code, elapsed_ms, request_id,
        )
        return response

    register_exception_handlers(app)
    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    @app.get("/health", tags=["Health"], summary="Liveness probe")
    def health():
        return {"status": "ok"}

    @app.get("/health/ready", tags=["Health"], summary="Readiness probe (checks the database)")
    def ready(db: DbSession, response: Response):
        try:
            db.execute(text("SELECT 1"))
            return {"status": "ready", "database": "up"}
        except Exception:
            logger.exception("Readiness check failed")
            response.status_code = 503
            return {"status": "unavailable", "database": "down"}

    return app


app = create_app()