import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings
from app.database import Base, engine
from app.routers import auth, reports
from app.schema_patch import ensure_report_columns
from app.services.ocr_service import ensure_paddle_initialized, get_ocr_health
from app.utils.exceptions import AppError

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("medilens")
settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Ensure upload directory exists
    settings.upload_path
    # Create tables if migrations have not been run yet (dev convenience)
    Base.metadata.create_all(bind=engine)
    ensure_report_columns(engine)
    # Warm OCR engine once at startup (non-fatal if unavailable)
    ensure_paddle_initialized(settings)
    yield


app = FastAPI(
    title=settings.app_name,
    description=(
        "MediLens AI — Medical Report Analyzer API. "
        "Handles authentication, secure report upload, and OCR text extraction. "
        "Does not provide medical diagnosis."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(_: Request, exc: AppError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    logger.info("Malformed request validation_error=%s", exc.errors())
    return JSONResponse(
        status_code=422,
        content={
            "detail": {
                "message": "Request validation failed",
                "code": "VALIDATION_ERROR",
                "errors": exc.errors(),
            }
        },
    )


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(_: Request, exc: SQLAlchemyError):
    logger.exception("Database error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={
            "detail": {
                "message": "A database error occurred",
                "code": "DATABASE_ERROR",
            }
        },
    )


@app.get("/", tags=["Health"])
def root():
    return {
        "app": settings.app_name,
        "status": "ok",
        "docs": "/docs",
        "api_prefix": settings.api_prefix,
    }


@app.get("/health", tags=["Health"])
def health():
    return {"status": "healthy"}


@app.get("/health/ocr", tags=["Health"])
def health_ocr():
    """Development diagnostic for OCR engine readiness."""
    if settings.app_env not in {"development", "dev", "test"} and not settings.debug:
        return JSONResponse(
            status_code=404,
            content={"detail": {"message": "Not found", "code": "NOT_FOUND"}},
        )
    return get_ocr_health(settings)


app.include_router(auth.router, prefix=settings.api_prefix)
app.include_router(reports.router, prefix=settings.api_prefix)
