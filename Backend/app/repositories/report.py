from uuid import UUID

from sqlalchemy.orm import Session

from app.models.report import MedicalReport, ReportStatus


class ReportRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, report: MedicalReport) -> MedicalReport:
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return report

    def get_by_id(self, report_id: UUID) -> MedicalReport | None:
        return self.db.query(MedicalReport).filter(MedicalReport.id == report_id).first()

    def get_owned(self, report_id: UUID, user_id: UUID) -> MedicalReport | None:
        return (
            self.db.query(MedicalReport)
            .filter(MedicalReport.id == report_id, MedicalReport.user_id == user_id)
            .first()
        )

    def list_for_user(
        self, user_id: UUID, *, skip: int = 0, limit: int = 50
    ) -> list[MedicalReport]:
        return (
            self.db.query(MedicalReport)
            .filter(MedicalReport.user_id == user_id)
            .order_by(MedicalReport.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def update(self, report: MedicalReport, **fields) -> MedicalReport:
        for key, value in fields.items():
            if value is not None or key in {"extracted_text", "error_message", "title"}:
                setattr(report, key, value)
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return report

    def update_progress(
        self,
        report: MedicalReport,
        *,
        status: ReportStatus | None = None,
        progress_percent: int | None = None,
        progress_message: str | None = None,
        error_message: str | None = None,
    ) -> MedicalReport:
        if status is not None:
            report.status = status
        if progress_percent is not None:
            report.progress_percent = progress_percent
        if progress_message is not None:
            report.progress_message = progress_message
        if error_message is not None:
            report.error_message = error_message
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return report

    def delete(self, report: MedicalReport) -> None:
        self.db.delete(report)
        self.db.commit()
