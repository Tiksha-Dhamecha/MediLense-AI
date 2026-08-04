from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import BACKEND_ROOT, get_settings

settings = get_settings()

database_url = settings.database_url
if database_url.startswith("sqlite:///./"):
    db_file = BACKEND_ROOT / database_url.replace("sqlite:///./", "", 1)
    database_url = f"sqlite:///{db_file.as_posix()}"

connect_args = {}
engine_kwargs: dict = {"pool_pre_ping": True}

if database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
    engine_kwargs = {"pool_pre_ping": True, "connect_args": connect_args}
else:
    engine_kwargs.update({"pool_size": 5, "max_overflow": 10})

engine = create_engine(database_url, **engine_kwargs)

# Enable SQLite foreign keys
if database_url.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, _connection_record):  # noqa: ANN001
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
