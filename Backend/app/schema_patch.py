"""SQLite-friendly additive schema patches for local development."""

from __future__ import annotations

import logging

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

logger = logging.getLogger(__name__)

_REPORT_COLUMNS: dict[str, str] = {
    "cleaned_text": "TEXT",
    "interpretation_status": "VARCHAR(40)",
    "interpretation_progress": "INTEGER DEFAULT 0",
    "interpretation_message": "VARCHAR(255)",
    "interpretation_json": "TEXT",
    "interpretation_error": "TEXT",
    "interpretation_confidence": "FLOAT",
}


def ensure_report_columns(engine: Engine) -> None:
    """Add missing medical_reports columns (SQLite create_all does not alter)."""
    try:
        insp = inspect(engine)
        if "medical_reports" not in insp.get_table_names():
            return
        existing = {c["name"] for c in insp.get_columns("medical_reports")}
        with engine.begin() as conn:
            for name, ddl in _REPORT_COLUMNS.items():
                if name in existing:
                    continue
                conn.execute(text(f"ALTER TABLE medical_reports ADD COLUMN {name} {ddl}"))
                logger.info("Added column medical_reports.%s", name)
    except Exception:  # noqa: BLE001
        logger.exception("Failed to ensure report columns")
