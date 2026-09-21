"""Medical report NLP post-processing pipeline.

Flow:
  OCR text → cleaning → section detection → report-type classification
  → entity/value extraction → reference-range comparison
  → negation/uncertainty → structured findings → summaries → validation

Deep-learning backends (Transformers / spaCy) are optional. Deterministic
rule-based extraction is always used for numeric values and ranges so
results stay faithful to the printed report.
"""

from __future__ import annotations

import logging
import re
import time
from dataclasses import asdict, dataclass, field
from datetime import datetime
from typing import Any

from app.services.nlp.cleaning import clean_ocr_text
from app.services.nlp.classification import classify_report_types, detect_sections
from app.services.nlp.context import analyze_clinical_context
from app.services.nlp.extraction import extract_document_meta, extract_lab_tests
from app.services.nlp.ranges import evaluate_test_status
from app.services.nlp.summarization import generate_summaries
from app.services.nlp.validation import validate_interpretation

logger = logging.getLogger(__name__)

DISCLAIMER = (
    "MediLens AI extracts and summarizes information from medical reports. "
    "It may make errors and does not provide a diagnosis or replace professional medical advice."
)


@dataclass
class PipelineProgress:
    stage: str
    percent: int
    message: str


class NLPInterpretationService:
    """Orchestrates NLP stages for one OCR document."""

    STAGES = (
        ("PENDING", 0, "Queued for NLP interpretation"),
        ("CLEANING_TEXT", 15, "Cleaning OCR text"),
        ("EXTRACTING_ENTITIES", 35, "Extracting medical entities and values"),
        ("ANALYZING_VALUES", 55, "Comparing values to printed reference ranges"),
        ("GENERATING_SUMMARY", 75, "Generating plain-language summaries"),
        ("VALIDATING_SUMMARY", 90, "Validating factual consistency"),
        ("COMPLETED", 100, "Interpretation completed"),
    )

    def interpret(
        self,
        raw_ocr_text: str,
        *,
        ocr_confidence: float | None = None,
        layout_boxes: list[dict[str, Any]] | None = None,
        on_progress: Any | None = None,
    ) -> dict[str, Any]:
        started = time.perf_counter()
        warnings: list[str] = []

        def progress(stage: str, percent: int, message: str) -> None:
            if on_progress:
                on_progress(stage, percent, message)

        if not (raw_ocr_text or "").strip():
            progress("FAILED", 100, "No OCR text available for interpretation")
            return self._empty_failure("OCR text is empty — cannot run NLP interpretation.")

        # 1. Cleaning
        progress("CLEANING_TEXT", 15, "Cleaning OCR text")
        cleaned = clean_ocr_text(raw_ocr_text)
        if len(cleaned) < 20:
            warnings.append("Cleaned text is very short; results may be incomplete.")

        # 2. Document understanding
        progress("EXTRACTING_ENTITIES", 30, "Detecting report type and sections")
        report_types = classify_report_types(cleaned)
        sections = detect_sections(cleaned)
        meta = extract_document_meta(cleaned)

        # 3. Lab value + entity extraction
        progress("EXTRACTING_ENTITIES", 40, "Extracting tests and clinical entities")
        tests_raw = extract_lab_tests(cleaned, layout_boxes=layout_boxes)
        clinical = analyze_clinical_context(cleaned)

        # Optional DL enrichment (non-fatal)
        try:
            from app.services.nlp.models_loader import enrich_with_optional_models

            enrich_with_optional_models(cleaned, tests_raw, clinical, warnings)
        except Exception as exc:  # noqa: BLE001
            logger.info("Optional NLP models skipped: %s", exc)
            warnings.append("Deep-learning NLP models were unavailable; rule-based extraction was used.")

        # 4. Reference-range comparison (deterministic)
        progress("ANALYZING_VALUES", 55, "Comparing values to printed reference ranges")
        tests: list[dict[str, Any]] = []
        for t in tests_raw:
            evaluated = evaluate_test_status(t, default_confidence=ocr_confidence)
            tests.append(evaluated)

        low = sum(1 for t in tests if t.get("status") == "LOW")
        high = sum(1 for t in tests if t.get("status") == "HIGH")
        normal = sum(1 for t in tests if t.get("status") == "NORMAL")
        unverified = sum(1 for t in tests if t.get("status") == "UNVERIFIED")

        # 5. Summaries from structured findings only
        progress("GENERATING_SUMMARY", 75, "Generating plain-language summaries")
        summaries = generate_summaries(
            report_types=report_types,
            meta=meta,
            tests=tests,
            clinical=clinical,
            sections=sections,
            source_text=cleaned,
        )

        result = {
            "report_type": report_types,
            "document_overview": {
                "title": meta.get("title")
                or self._title_from_types(report_types),
                "report_date": meta.get("report_date"),
                "laboratory_name": meta.get("laboratory_name"),
                "patient_name": meta.get("patient_name"),
                "age_sex": meta.get("age_sex"),
                "doctor_name": meta.get("doctor_name"),
                "panel_name": meta.get("panel_name"),
            },
            "sections_detected": list(sections.keys()),
            "cleaned_text": cleaned,
            "doctor_explanation": summaries["doctor_explanation"],
            "explanation_sections": summaries["explanation_sections"],
            "key_points": summaries["key_points"],
            "tests": tests,
            "clinical_entities": clinical,
            "simple_summary": summaries["simple_summary"],
            "technical_summary": summaries["technical_summary"],
            "abnormal_findings_summary": summaries["abnormal_findings_summary"],
            "questions_for_professional": summaries["questions_for_professional"],
            "warnings": warnings,
            "stats": {
                "total_tests": len(tests),
                "within_range": normal,
                "below_range": low,
                "above_range": high,
                "unverified": unverified,
            },
            "disclaimer": DISCLAIMER,
            "pipeline": {
                "engine": "medilens-nlp-v1",
                "used_layoutlm": bool(layout_boxes),
            },
            "overall_confidence": self._overall_confidence(tests, ocr_confidence, warnings),
        }

        # 6. Factual validation
        progress("VALIDATING_SUMMARY", 90, "Validating factual consistency")
        result = validate_interpretation(result, source_text=cleaned)

        needs_review = (
            unverified > 0
            or result["overall_confidence"] < 0.7
            or any("low confidence" in w.lower() for w in result.get("warnings", []))
        )
        result["interpretation_status"] = "NEEDS_REVIEW" if needs_review else "COMPLETED"
        result["processing_ms"] = int((time.perf_counter() - started) * 1000)

        progress(
            result["interpretation_status"],
            100,
            "Interpretation needs review" if needs_review else "Interpretation completed",
        )
        logger.info(
            "NLP done types=%s tests=%s low=%s high=%s unverified=%s conf=%.2f ms=%s",
            report_types,
            len(tests),
            low,
            high,
            unverified,
            result["overall_confidence"],
            result["processing_ms"],
        )
        return result

    @staticmethod
    def _title_from_types(types: list[str]) -> str:
        if not types or types == ["Other"]:
            return "Medical Report"
        return " and ".join(types) + " Report"

    @staticmethod
    def _overall_confidence(
        tests: list[dict[str, Any]],
        ocr_confidence: float | None,
        warnings: list[str],
    ) -> float:
        if not tests:
            base = 0.55
        else:
            confs = [float(t.get("confidence") or 0.7) for t in tests]
            base = sum(confs) / len(confs)
        if ocr_confidence is not None:
            base = min(base, max(0.4, float(ocr_confidence)))
        if warnings:
            base = max(0.4, base - 0.05 * min(len(warnings), 3))
        return round(base, 3)

    @staticmethod
    def _empty_failure(message: str) -> dict[str, Any]:
        return {
            "report_type": ["Other"],
            "document_overview": {
                "title": "Medical Report",
                "report_date": None,
                "laboratory_name": None,
                "patient_name": None,
            },
            "sections_detected": [],
            "cleaned_text": "",
            "key_points": [],
            "tests": [],
            "clinical_entities": {
                "conditions": [],
                "symptoms": [],
                "medications": [],
                "procedures": [],
                "negated_findings": [],
                "possible_findings": [],
                "historical_findings": [],
            },
            "simple_summary": (
                "The system could not interpret this document because no usable OCR text was available. "
                "Please verify the original report and consider re-uploading a clearer copy."
            ),
            "technical_summary": message,
            "abnormal_findings_summary": "No findings could be analyzed.",
            "questions_for_professional": [
                "Could you help me review this report manually against the printed original?"
            ],
            "warnings": [message],
            "stats": {
                "total_tests": 0,
                "within_range": 0,
                "below_range": 0,
                "above_range": 0,
                "unverified": 0,
            },
            "disclaimer": DISCLAIMER,
            "pipeline": {"engine": "medilens-nlp-v1", "used_layoutlm": False},
            "overall_confidence": 0.0,
            "interpretation_status": "FAILED",
            "processing_ms": 0,
        }
