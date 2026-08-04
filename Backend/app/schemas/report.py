from datetime import datetime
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

    model_config = ConfigDict(from_attributes=True)


class ReportStatusResponse(BaseModel):
    id: UUID
    status: ReportStatus
    progress_percent: int
    progress_message: str | None
    error_message: str | None
    processed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class ExtractedTextResponse(BaseModel):
    id: UUID
    status: ReportStatus
    extracted_text: str | None
    page_count: int | None
    is_scanned: bool
    ocr_engine: str | None
    character_count: int = 0
    error_message: str | None = None

    model_config = ConfigDict(from_attributes=True)
