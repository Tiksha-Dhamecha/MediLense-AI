"""Add NLP interpretation columns to medical_reports.

Revision ID: 002_nlp_interpretation
Revises: 001_initial
Create Date: 2026-08-04
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "002_nlp_interpretation"
down_revision: Union[str, None] = "001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("medical_reports", sa.Column("cleaned_text", sa.Text(), nullable=True))
    op.add_column("medical_reports", sa.Column("interpretation_status", sa.String(length=40), nullable=True))
    op.add_column(
        "medical_reports",
        sa.Column("interpretation_progress", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column("medical_reports", sa.Column("interpretation_message", sa.String(length=255), nullable=True))
    op.add_column("medical_reports", sa.Column("interpretation_json", sa.Text(), nullable=True))
    op.add_column("medical_reports", sa.Column("interpretation_error", sa.Text(), nullable=True))
    op.add_column("medical_reports", sa.Column("interpretation_confidence", sa.Float(), nullable=True))


def downgrade() -> None:
    op.drop_column("medical_reports", "interpretation_confidence")
    op.drop_column("medical_reports", "interpretation_error")
    op.drop_column("medical_reports", "interpretation_json")
    op.drop_column("medical_reports", "interpretation_message")
    op.drop_column("medical_reports", "interpretation_progress")
    op.drop_column("medical_reports", "interpretation_status")
    op.drop_column("medical_reports", "cleaned_text")
