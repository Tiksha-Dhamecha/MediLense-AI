from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID
import json
import logging

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.models.report import InterpretationStatus, MedicalReport, ReportStatus
from app.models.user import User
from app.repositories.report import ReportRepository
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
from app.services.file_service import FileService
from app.services.nlp import DISCLAIMER, NLPInterpretationService
from app.services.nlp.ranges import evaluate_test_status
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
        self.nlp = NLPInterpretationService()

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
        detail.has_interpretation = bool(report.interpretation_json)
        return detail

    def update_report(self, user: User, report_id: UUID, payload: ReportUpdate) -> ReportDetail:
        report = self._get_owned(user, report_id)
        report = self.reports.update(report, title=payload.title)
        detail = ReportDetail.model_validate(report)
        detail.has_extracted_text = bool(report.extracted_text)
        detail.has_interpretation = bool(report.interpretation_json)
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
            cleaned_text=report.cleaned_text,
            page_count=report.page_count,
            is_scanned=report.is_scanned,
            ocr_engine=report.ocr_engine,
            character_count=len(text) if text else 0,
            error_message=report.error_message,
        )

    def get_analysis_status(self, user: User, report_id: UUID) -> AnalysisStatusResponse:
        report = self._get_owned(user, report_id)
        return AnalysisStatusResponse(
            id=report.id,
            ocr_status=report.status,
            interpretation_status=report.interpretation_status,
            interpretation_progress=report.interpretation_progress or 0,
            interpretation_message=report.interpretation_message,
            interpretation_error=report.interpretation_error,
            overall_confidence=report.interpretation_confidence,
        )

    def get_interpretation(self, user: User, report_id: UUID) -> InterpretationResponse:
        report = self._get_owned(user, report_id)
        payload = None
        if report.interpretation_json:
            try:
                payload = json.loads(report.interpretation_json)
            except json.JSONDecodeError:
                payload = None
        return InterpretationResponse(
            id=report.id,
            interpretation_status=report.interpretation_status,
            interpretation_progress=report.interpretation_progress or 0,
            interpretation_message=report.interpretation_message,
            interpretation_error=report.interpretation_error,
            overall_confidence=report.interpretation_confidence,
            original_ocr_text=report.extracted_text,
            cleaned_text=report.cleaned_text,
            interpretation=payload,
            disclaimer=DISCLAIMER,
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
        report.cleaned_text = None
        report.ocr_engine = None
        report.interpretation_json = None
        report.interpretation_error = None
        report.interpretation_status = InterpretationStatus.PENDING.value
        report.interpretation_progress = 0
        report.interpretation_message = "Waiting for OCR"
        report.interpretation_confidence = None
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return ReportStatusResponse.model_validate(report)

    def start_interpretation(self, user: User, report_id: UUID) -> AnalysisStatusResponse:
        report = self._get_owned(user, report_id)
        if not report.extracted_text:
            raise BadRequestError(
                "OCR text is required before interpretation",
                code="OCR_REQUIRED",
            )
        if report.interpretation_status in {
            InterpretationStatus.CLEANING_TEXT.value,
            InterpretationStatus.EXTRACTING_ENTITIES.value,
            InterpretationStatus.ANALYZING_VALUES.value,
            InterpretationStatus.GENERATING_SUMMARY.value,
            InterpretationStatus.VALIDATING_SUMMARY.value,
        }:
            raise BadRequestError("Interpretation already in progress", code="ALREADY_INTERPRETING")

        report.interpretation_status = InterpretationStatus.PENDING.value
        report.interpretation_progress = 0
        report.interpretation_message = "Queued for NLP interpretation"
        report.interpretation_error = None
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return self.get_analysis_status(user, report_id)

    def apply_corrections(
        self, user: User, report_id: UUID, payload: CorrectionsRequest
    ) -> InterpretationResponse:
        report = self._get_owned(user, report_id)
        if not report.interpretation_json:
            raise BadRequestError("No interpretation to correct", code="NO_INTERPRETATION")

        data = json.loads(report.interpretation_json)
        tests = data.get("tests") or []
        by_name = {str(t.get("test_name", "")).lower(): t for t in tests}

        for corr in payload.corrections:
            key = corr.test_name.lower()
            existing = by_name.get(key)
            base = existing or {
                "test_name": corr.test_name,
                "source_text": corr.source_text,
            }
            if corr.value is not None:
                base["value"] = corr.value
            if corr.unit is not None:
                base["unit"] = corr.unit
            if corr.reference_low is not None:
                base["reference_low"] = corr.reference_low
            if corr.reference_high is not None:
                base["reference_high"] = corr.reference_high
            if corr.source_text:
                base["source_text"] = corr.source_text

            evaluated = evaluate_test_status(base)
            evaluated["user_corrected"] = True
            evaluated["provenance"] = "USER_CORRECTED"
            if corr.status:
                evaluated["status"] = corr.status.upper()
            by_name[key] = evaluated

        data["tests"] = list(by_name.values())
        data.setdefault("warnings", []).append("One or more values were corrected by the user.")
        if payload.note:
            data.setdefault("warnings", []).append(f"User note: {payload.note}")

        # Refresh key points / abnormal summary lightly
        low = [t for t in data["tests"] if t.get("status") == "LOW"]
        high = [t for t in data["tests"] if t.get("status") == "HIGH"]
        normal = [t for t in data["tests"] if t.get("status") == "NORMAL"]
        data["stats"] = {
            "total_tests": len(data["tests"]),
            "within_range": len(normal),
            "below_range": len(low),
            "above_range": len(high),
            "unverified": sum(1 for t in data["tests"] if t.get("status") == "UNVERIFIED"),
        }
        data["key_points"] = [
            f"Report type: {', '.join(data.get('report_type') or ['Other'])}",
            f"Total tests detected: {len(data['tests'])}",
            f"Results within printed range: {len(normal)}",
            f"Results below printed range: {len(low)}",
            f"Results above printed range: {len(high)}",
            "Includes user-corrected information",
        ]

        report.interpretation_json = json.dumps(data)
        report.interpretation_status = InterpretationStatus.NEEDS_REVIEW.value
        report.interpretation_message = "Updated with user corrections — please review"
        self.db.add(report)
        self.db.commit()
        return self.get_interpretation(user, report_id)

    def _get_owned(self, user: User, report_id: UUID) -> MedicalReport:
        report = self.reports.get_by_id(report_id)
        if not report:
            raise NotFoundError("Report not found", code="REPORT_NOT_FOUND")
        if report.user_id != user.id:
            raise ForbiddenError("You do not have access to this report", code="REPORT_FORBIDDEN")
        return report


def _set_interpretation_progress(
    db: Session,
    report: MedicalReport,
    *,
    stage: str,
    percent: int,
    message: str,
) -> None:
    report.interpretation_status = stage
    report.interpretation_progress = percent
    report.interpretation_message = message
    db.add(report)
    db.commit()
    db.refresh(report)


def process_interpretation_job(report_id: UUID) -> None:
    from app.database import SessionLocal

    db = SessionLocal()
    try:
        repo = ReportRepository(db)
        report = repo.get_by_id(report_id)
        if not report or not report.extracted_text:
            return

        nlp = NLPInterpretationService()

        def on_progress(stage: str, percent: int, message: str) -> None:
            current = repo.get_by_id(report_id)
            if current:
                _set_interpretation_progress(
                    db, current, stage=stage, percent=percent, message=message
                )

        try:
            result = nlp.interpret(
                report.extracted_text,
                ocr_confidence=None,
                on_progress=on_progress,
            )
            report = repo.get_by_id(report_id)
            if not report:
                return
            report.cleaned_text = result.get("cleaned_text")
            report.interpretation_json = json.dumps(result)
            report.interpretation_confidence = result.get("overall_confidence")
            report.interpretation_status = result.get("interpretation_status") or (
                InterpretationStatus.COMPLETED.value
            )
            report.interpretation_progress = 100
            report.interpretation_message = (
                "Interpretation needs review"
                if report.interpretation_status == InterpretationStatus.NEEDS_REVIEW.value
                else "Interpretation completed"
            )
            report.interpretation_error = None
            db.add(report)
            db.commit()
        except Exception as exc:  # noqa: BLE001
            logger.exception("NLP job failed report_id=%s", report_id)
            report = repo.get_by_id(report_id)
            if report:
                report.interpretation_status = InterpretationStatus.FAILED.value
                report.interpretation_progress = 100
                report.interpretation_message = "Interpretation failed"
                report.interpretation_error = str(exc)
                db.add(report)
                db.commit()
    finally:
        db.close()


def process_report_job(report_id: UUID) -> None:
    """Background job: OCR then automatic NLP interpretation."""
    from app.database import SessionLocal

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
                progress_percent=70,
                progress_message="Saving extracted text",
            )

            if not text:
                raise OCREngineError("Extraction returned zero characters")

            if result.needs_review:
                final_status = ReportStatus.NEEDS_REVIEW
                message = "Extraction finished — please review low-confidence text"
            else:
                final_status = ReportStatus.COMPLETED
                message = "Extraction completed — starting NLP interpretation"

            report.extracted_text = text
            report.page_count = result.page_count
            report.is_scanned = result.is_scanned
            report.ocr_engine = result.ocr_engine
            report.status = final_status
            report.progress_percent = 80
            report.progress_message = message
            report.error_message = None
            report.processed_at = datetime.now(timezone.utc)
            report.interpretation_status = InterpretationStatus.PENDING.value
            report.interpretation_progress = 0
            report.interpretation_message = "Queued for NLP interpretation"
            db.add(report)
            db.commit()
            logger.info(
                "OCR job success report_id=%s status=%s engine=%s chars=%s",
                report_id,
                final_status.value,
                result.ocr_engine,
                len(text),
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
                report.extracted_text = None
                report.interpretation_status = InterpretationStatus.FAILED.value
                report.interpretation_error = "OCR failed before interpretation"
                db.add(report)
                db.commit()
            return
    finally:
        db.close()

    # Run NLP in the same worker after OCR commit
    process_interpretation_job(report_id)

    # Finalize OCR progress percent
    db = SessionLocal()
    try:
        report = ReportRepository(db).get_by_id(report_id)
        if report and report.status in {ReportStatus.COMPLETED, ReportStatus.NEEDS_REVIEW}:
            report.progress_percent = 100
            if report.interpretation_status in {
                InterpretationStatus.COMPLETED.value,
                InterpretationStatus.NEEDS_REVIEW.value,
            }:
                report.progress_message = "OCR and NLP interpretation completed"
            db.add(report)
            db.commit()
    finally:
        db.close()
