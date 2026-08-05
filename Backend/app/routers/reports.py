from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, File, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.report import (
    AnalysisStatusResponse,
    CorrectionsRequest,
    ExtractedTextResponse,
    InterpretationResponse,
    ReportCreateResponse,
    ReportDetail,
    ReportListItem,
    ReportStatusResponse,
    ReportUpdate,
)
from app.services.report_service import (
    ReportService,
    process_interpretation_job,
    process_report_job,
)

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.post(
    "/upload",
    response_model=ReportCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a medical report (PDF, PNG, JPG, TXT)",
)
async def upload_report(
    file: UploadFile = File(..., description="Medical report file"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReportCreateResponse:
    return await ReportService(db).upload(current_user, file)


@router.get(
    "",
    response_model=list[ReportListItem],
    summary="List the current user's medical reports",
)
def list_reports(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ReportListItem]:
    return ReportService(db).list_reports(current_user, skip=skip, limit=limit)


@router.get(
    "/{report_id}",
    response_model=ReportDetail,
    summary="Get report metadata (owner-only)",
)
def get_report(
    report_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReportDetail:
    return ReportService(db).get_report(current_user, report_id)


@router.patch(
    "/{report_id}",
    response_model=ReportDetail,
    summary="Update report metadata",
)
def update_report(
    report_id: UUID,
    payload: ReportUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReportDetail:
    return ReportService(db).update_report(current_user, report_id, payload)


@router.delete(
    "/{report_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete a report and its stored file",
)
def delete_report(
    report_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return ReportService(db).delete_report(current_user, report_id)


@router.post(
    "/{report_id}/analyze",
    response_model=ReportStatusResponse,
    summary="Start OCR / text extraction for a report",
)
def analyze_report(
    report_id: UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReportStatusResponse:
    status_resp = ReportService(db).start_analysis(current_user, report_id)
    background_tasks.add_task(process_report_job, report_id)
    return status_resp


@router.get(
    "/{report_id}/status",
    response_model=ReportStatusResponse,
    summary="Poll report processing progress",
)
def report_status(
    report_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReportStatusResponse:
    return ReportService(db).get_status(current_user, report_id)


@router.get(
    "/{report_id}/extracted-text",
    response_model=ExtractedTextResponse,
    summary="Return extracted OCR / PDF text",
)
def extracted_text(
    report_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExtractedTextResponse:
    return ReportService(db).get_extracted_text(current_user, report_id)


@router.post(
    "/{report_id}/interpret",
    response_model=AnalysisStatusResponse,
    summary="Start or retry NLP interpretation of OCR text",
)
def interpret_report(
    report_id: UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisStatusResponse:
    status_resp = ReportService(db).start_interpretation(current_user, report_id)
    background_tasks.add_task(process_interpretation_job, report_id)
    return status_resp


@router.get(
    "/{report_id}/interpretation",
    response_model=InterpretationResponse,
    summary="Return structured NLP interpretation",
)
def get_interpretation(
    report_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterpretationResponse:
    return ReportService(db).get_interpretation(current_user, report_id)


@router.get(
    "/{report_id}/analysis-status",
    response_model=AnalysisStatusResponse,
    summary="Poll NLP interpretation progress",
)
def analysis_status(
    report_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisStatusResponse:
    return ReportService(db).get_analysis_status(current_user, report_id)


@router.post(
    "/{report_id}/corrections",
    response_model=InterpretationResponse,
    summary="Apply user corrections to extracted test values",
)
def apply_corrections(
    report_id: UUID,
    payload: CorrectionsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterpretationResponse:
    return ReportService(db).apply_corrections(current_user, report_id, payload)
