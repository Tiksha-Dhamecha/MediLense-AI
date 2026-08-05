from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.report import ReportStatus


class ReportUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)


class ReportCreateResponse(BaseModel):
    id: UUID
    original_filename: str
    file_type: str
    file_size: int
    status: ReportStatus
    title: str | None = None
    created_at: datetime
    message: str = "Report uploaded successfully"

    model_config = ConfigDict(from_attributes=True)


class ReportListItem(BaseModel):
    id: UUID
    title: str | None
    original_filename: str
    file_type: str
    file_size: int
    status: ReportStatus
    progress_percent: int
    created_at: datetime
    processed_at: datetime | None
    page_count: int | None
    is_scanned: bool
    interpretation_status: str | None = None

    model_config = ConfigDict(from_attributes=True)


class ReportDetail(BaseModel):
    id: UUID
    title: str | None
    original_filename: str
    file_type: str
    mime_type: str
    file_size: int
    status: ReportStatus
    progress_percent: int
    progress_message: str | None
    page_count: int | None
    is_scanned: bool
    ocr_engine: str | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime
    processed_at: datetime | None
    has_extracted_text: bool = False
    interpretation_status: str | None = None
    interpretation_progress: int = 0
    interpretation_confidence: float | None = None
    has_interpretation: bool = False

    model_config = ConfigDict(from_attributes=True)


class ReportStatusResponse(BaseModel):
    id: UUID
    status: ReportStatus
    progress_percent: int
    progress_message: str | None
    error_message: str | None
    processed_at: datetime | None
    interpretation_status: str | None = None
    interpretation_progress: int = 0
    interpretation_message: str | None = None

    model_config = ConfigDict(from_attributes=True)


class ExtractedTextResponse(BaseModel):
    id: UUID
    status: ReportStatus
    extracted_text: str | None
    cleaned_text: str | None = None
    page_count: int | None
    is_scanned: bool
    ocr_engine: str | None
    character_count: int = 0
    error_message: str | None = None

    model_config = ConfigDict(from_attributes=True)


class AnalysisStatusResponse(BaseModel):
    id: UUID
    ocr_status: ReportStatus
    interpretation_status: str | None = None
    interpretation_progress: int = 0
    interpretation_message: str | None = None
    interpretation_error: str | None = None
    overall_confidence: float | None = None


class InterpretationResponse(BaseModel):
    id: UUID
    interpretation_status: str | None
    interpretation_progress: int = 0
    interpretation_message: str | None = None
    interpretation_error: str | None = None
    overall_confidence: float | None = None
    original_ocr_text: str | None = None
    cleaned_text: str | None = None
    interpretation: dict[str, Any] | None = None
    disclaimer: str = (
        "MediLens AI extracts and summarizes information from medical reports. "
        "It may make errors and does not provide a diagnosis or replace professional medical advice."
    )


class CorrectionItem(BaseModel):
    test_name: str = Field(min_length=1, max_length=120)
    value: float | None = None
    unit: str | None = Field(default=None, max_length=40)
    reference_low: float | None = None
    reference_high: float | None = None
    status: str | None = Field(default=None, max_length=20)
    source_text: str | None = None


class CorrectionsRequest(BaseModel):
    corrections: list[CorrectionItem] = Field(min_length=1)
    note: str | None = Field(default=None, max_length=500)
