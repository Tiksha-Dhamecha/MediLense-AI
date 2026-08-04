from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID
import logging

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.models.report import MedicalReport, ReportStatus
from app.models.user import User
from app.repositories.report import ReportRepository
from app.schemas.report import (
    ExtractedTextResponse,
    ReportCreateResponse,
    ReportDetail,
    ReportListItem,
    ReportStatusResponse,
    ReportUpdate,
)
from app.services.file_service import FileService
from app.services.ocr_service import OCREngineError, OCRService
from app.utils.exceptions import BadRequestError, ForbiddenError, NotFoundError

logger = logging.getLogger(__name__)


class ReportService:
    def __init__(self, db: Session, settings: Settings | None = None):
        self.db = db
        self.settings = settings or get_settings()
        self.reports = ReportRepository(db)
        self.files = FileService(self.settings)
        self.ocr = OCRService(self.settings)

    async def upload(self, user: User, file: UploadFile) -> ReportCreateResponse:
        content = await file.read()
        file_type, mime_type = self.files.validate_upload(file, content)
        stored_filename, file_path, _ = self.files.save_user_file(
            user_id=user.id,
            original_filename=file.filename or f"report.{file_type}",
            content=content,
            ext=file_type,
        )

        title = Path(file.filename or "Medical Report").stem.replace("_", " ").strip() or "Medical Report"
        report = MedicalReport(
            user_id=user.id,
            original_filename=file.filename or stored_filename,
            stored_filename=stored_filename,
            file_path=file_path,
            file_type=file_type,
            mime_type=mime_type,
            file_size=len(content),
            title=title[:255],
            status=ReportStatus.UPLOADED,
            progress_percent=0,
            progress_message="Upload complete — ready to analyze",
        )
        report = self.reports.create(report)
        logger.info(
            "Report uploaded id=%s user_id=%s mime=%s type=%s path=%s size=%s",
            report.id,
            user.id,
            mime_type,
            file_type,
            file_path,
            len(content),
        )
        return ReportCreateResponse.model_validate(report)

    def list_reports(
        self, user: User, *, skip: int = 0, limit: int = 50
    ) -> list[ReportListItem]:
        items = self.reports.list_for_user(user.id, skip=skip, limit=min(limit, 100))
        return [ReportListItem.model_validate(r) for r in items]

    def get_report(self, user: User, report_id: UUID) -> ReportDetail:
        report = self._get_owned(user, report_id)
        detail = ReportDetail.model_validate(report)
        detail.has_extracted_text = bool(report.extracted_text)
        return detail

    def update_report(self, user: User, report_id: UUID, payload: ReportUpdate) -> ReportDetail:
        report = self._get_owned(user, report_id)
        report = self.reports.update(report, title=payload.title)
        detail = ReportDetail.model_validate(report)
        detail.has_extracted_text = bool(report.extracted_text)
        return detail

    def delete_report(self, user: User, report_id: UUID) -> dict:
        report = self._get_owned(user, report_id)
        file_path = report.file_path
        self.reports.delete(report)
        try:
            self.files.delete_file(file_path)
        except Exception:  # noqa: BLE001
            pass
        return {"message": "Report deleted successfully", "id": str(report_id)}

    def get_status(self, user: User, report_id: UUID) -> ReportStatusResponse:
        report = self._get_owned(user, report_id)
        return ReportStatusResponse.model_validate(report)

    def get_extracted_text(self, user: User, report_id: UUID) -> ExtractedTextResponse:
        report = self._get_owned(user, report_id)
        if report.status == ReportStatus.PROCESSING:
            raise BadRequestError(
                "Report is still processing",
                code="STILL_PROCESSING",
            )
        text = report.extracted_text
        return ExtractedTextResponse(
            id=report.id,
            status=report.status,
            extracted_text=text,
            page_count=report.page_count,
            is_scanned=report.is_scanned,
            ocr_engine=report.ocr_engine,
            character_count=len(text) if text else 0,
            error_message=report.error_message,
        )

    def start_analysis(self, user: User, report_id: UUID) -> ReportStatusResponse:
        report = self._get_owned(user, report_id)
        if report.status == ReportStatus.PROCESSING:
            raise BadRequestError("Analysis already in progress", code="ALREADY_PROCESSING")

        self.files.assert_owned_path(report.file_path, user.id)

        report = self.reports.update_progress(
            report,
            status=ReportStatus.PROCESSING,
            progress_percent=5,
            progress_message="Queued for OCR extraction",
        )
        report.error_message = None
        report.extracted_text = None
        report.ocr_engine = None
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return ReportStatusResponse.model_validate(report)

    def _get_owned(self, user: User, report_id: UUID) -> MedicalReport:
        report = self.reports.get_by_id(report_id)
        if not report:
            raise NotFoundError("Report not found", code="REPORT_NOT_FOUND")
        if report.user_id != user.id:
            raise ForbiddenError("You do not have access to this report", code="REPORT_FORBIDDEN")
        return report


def process_report_job(report_id: UUID) -> None:
    """Background job: run OCR pipeline and update report status."""
    from app.database import SessionLocal  # resolve at call time (tests rebind engine)

    settings = get_settings()
    db = SessionLocal()
    try:
        repo = ReportRepository(db)
        ocr = OCRService(settings)
        report = repo.get_by_id(report_id)
        if not report:
            return

        try:
            repo.update_progress(
                report,
                status=ReportStatus.PROCESSING,
                progress_percent=20,
                progress_message="Reading document",
            )

            repo.update_progress(
                report,
                progress_percent=45,
                progress_message="Running OCR / text extraction",
            )

            logger.info(
                "OCR job start report_id=%s path=%s mime=%s file_type=%s",
                report_id,
                report.file_path,
                report.mime_type,
                report.file_type,
            )

            result = ocr.extract(report.file_path, report.file_type)
            text = (result.text or "").strip()

            repo.update_progress(
                report,
                progress_percent=85,
                progress_message="Saving extracted text",
            )

            # Never mark completed/needs_review when zero characters were extracted
            if not text:
                raise OCREngineError("Extraction returned zero characters")

            if result.needs_review:
                final_status = ReportStatus.NEEDS_REVIEW
                message = "Extraction finished — please review low-confidence text"
            else:
                final_status = ReportStatus.COMPLETED
                message = "Extraction completed successfully"

            report.extracted_text = text
            report.page_count = result.page_count
            report.is_scanned = result.is_scanned
            report.ocr_engine = result.ocr_engine
            report.status = final_status
            report.progress_percent = 100
            report.progress_message = message
            report.error_message = None
            report.processed_at = datetime.now(timezone.utc)
            db.add(report)
            db.commit()
            logger.info(
                "OCR job success report_id=%s status=%s engine=%s chars=%s confidence=%s",
                report_id,
                final_status.value,
                result.ocr_engine,
                len(text),
                result.confidence,
            )
        except Exception as exc:  # noqa: BLE001
            logger.exception("OCR job failed report_id=%s error=%s", report_id, exc)
            report = repo.get_by_id(report_id)
            if report:
                repo.update_progress(
                    report,
                    status=ReportStatus.FAILED,
                    progress_percent=100,
                    progress_message="Extraction failed",
                    error_message=str(exc),
                )
                report.ocr_engine = report.ocr_engine  # preserve if any
                report.extracted_text = None
                db.add(report)
                db.commit()
    finally:
        db.close()
