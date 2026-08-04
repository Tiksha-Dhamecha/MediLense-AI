"""Shared pytest fixtures — rebind DB engine after env overrides."""

from __future__ import annotations

import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = tmp_path / "medilens_test.db"
    upload_dir = tmp_path / "uploads"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("SECRET_KEY", "test-secret-key-medilens")
    monkeypatch.setenv("UPLOAD_DIR", str(upload_dir))
    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("DEBUG", "true")
    monkeypatch.setenv("ENABLE_PADDLE_OCR", "true")

    from app.config import get_settings
    from app.services import ocr_service

    get_settings.cache_clear()
    ocr_service._paddle_instance = None
    ocr_service._paddle_init_error = None
    ocr_service._paddle_init_attempted = False

    settings = get_settings()
    database_url = settings.database_url
    engine = create_engine(database_url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _fk(dbapi_connection, _):  # noqa: ANN001
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    import app.database as dbmod
    import app.main as mainmod

    dbmod.engine = engine
    dbmod.SessionLocal = SessionLocal
    dbmod.database_url = database_url
    mainmod.engine = engine
    mainmod.settings = settings

    from app.database import Base

    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    from app.main import app
    from fastapi.testclient import TestClient

    with TestClient(app) as c:
        yield c

    get_settings.cache_clear()
