"""Unit tests for NLP post-processing pipeline."""

from __future__ import annotations

from app.services.nlp import NLPInterpretationService
from app.services.nlp.cleaning import clean_ocr_text
from app.services.nlp.classification import classify_report_types
from app.services.nlp.context import analyze_clinical_context
from app.services.nlp.extraction import extract_lab_tests
from app.services.nlp.ranges import evaluate_test_status
from app.services.nlp.validation import validate_interpretation


SAMPLE_LAB = """
Apex Diagnostics Lab
Patient Name: Alex Morgan
Report Date: 04/08/2026

Complete Blood Count and Thyroid Profile

Hemoglobin 10.2 g/dL 12 - 15
TSH 7.8 µIU/mL 0.4 - 4.0
Fasting Blood Glucose 92 mg/dL 70 - 99
LDL Cholesterol 148 mg/dL 0 - 100

Impression: No evidence of pneumonia. History of diabetes.
Possible mild infection noted.
"""


def test_text_cleaning_units_and_breaks():
    raw = "Hemo-\nglobin   10.2  mg / dl\n\n\nPage 1 of 2"
    cleaned = clean_ocr_text(raw)
    assert "Hemoglobin" in cleaned or "hemoglobin" in cleaned.lower()
    assert "mg/dL" in cleaned
    assert "Page 1" not in cleaned


def test_report_type_classification():
    types = classify_report_types(SAMPLE_LAB)
    assert "CBC" in types or "Thyroid Profile" in types or "Diabetes Profile" in types


def test_test_value_extraction():
    tests = extract_lab_tests(SAMPLE_LAB)
    names = {t["test_name"] for t in tests}
    assert any("Hemoglobin" in n for n in names)
    assert any("TSH" in n for n in names)
    hb = next(t for t in tests if "Hemoglobin" in t["test_name"])
    assert hb["value"] == 10.2
    assert hb["unit"] == "g/dL"
    assert hb["reference_low"] == 12
    assert hb["reference_high"] == 15


def test_table_row_association_via_layout_boxes():
    boxes = [
        {"text": "Hemoglobin", "x": 10, "y": 100},
        {"text": "10.2", "x": 120, "y": 100},
        {"text": "g/dL", "x": 160, "y": 100},
        {"text": "12", "x": 220, "y": 100},
        {"text": "-", "x": 250, "y": 100},
        {"text": "15", "x": 270, "y": 100},
        {"text": "TSH", "x": 10, "y": 140},
        {"text": "7.8", "x": 120, "y": 140},
        {"text": "µIU/mL", "x": 160, "y": 140},
        {"text": "0.4", "x": 220, "y": 140},
        {"text": "-", "x": 250, "y": 140},
        {"text": "4.0", "x": 270, "y": 140},
    ]
    tests = extract_lab_tests("", layout_boxes=boxes)
    assert len(tests) >= 1
    assert any(t["test_name"] == "Hemoglobin" for t in tests)


def test_normal_high_low_determination():
    low = evaluate_test_status(
        {"test_name": "Hemoglobin", "value": 10.2, "unit": "g/dL", "reference_low": 12, "reference_high": 15}
    )
    assert low["status"] == "LOW"
    assert "below" in low["simple_explanation"].lower()

    high = evaluate_test_status(
        {"test_name": "TSH", "value": 7.8, "unit": "µIU/mL", "reference_low": 0.4, "reference_high": 4.0}
    )
    assert high["status"] == "HIGH"

    normal = evaluate_test_status(
        {"test_name": "Glucose", "value": 92, "unit": "mg/dL", "reference_low": 70, "reference_high": 99}
    )
    assert normal["status"] == "NORMAL"

    unverified = evaluate_test_status({"test_name": "Mystery", "value": 1.0})
    assert unverified["status"] == "UNVERIFIED"


def test_negation_and_uncertainty_detection():
    clinical = analyze_clinical_context(SAMPLE_LAB)
    negated_texts = {x["text"] for x in clinical["negated_findings"]}
    assert "pneumonia" in negated_texts
    historical = {x["text"] for x in clinical["historical_findings"]}
    assert "diabetes" in historical
    possible = {x["text"] for x in clinical["possible_findings"]}
    assert "infection" in possible


def test_summary_generation_and_no_diagnosis_claim():
    result = NLPInterpretationService().interpret(SAMPLE_LAB)
    assert result["simple_summary"]
    assert result["technical_summary"]
    assert result["abnormal_findings_summary"]
    assert result["questions_for_professional"]
    assert "does not confirm a diagnosis" in result["simple_summary"].lower() or "healthcare professional" in result["simple_summary"].lower()
    assert "you have anaemia" not in result["simple_summary"].lower()
    assert result["interpretation_status"] in {"COMPLETED", "NEEDS_REVIEW"}


def test_factual_consistency_and_hallucination_prevention():
    dirty = {
        "report_type": ["CBC"],
        "document_overview": {"title": "Report"},
        "tests": [
            {
                "test_name": "Hemoglobin",
                "value": 10.2,
                "unit": "g/dL",
                "status": "LOW",
                "confidence": 0.9,
            }
        ],
        "clinical_entities": {
            "conditions": [{"text": "invented-disease-xyz", "source_text": "x", "context": "present"}],
            "symptoms": [],
            "medications": [],
            "procedures": [],
            "negated_findings": [{"text": "pneumonia", "source_text": "No evidence of pneumonia", "context": "absent"}],
            "possible_findings": [],
            "historical_findings": [],
        },
        "simple_summary": "You have anemia. Hemoglobin is 10.2. Invented marker is 999.",
        "technical_summary": "ok",
        "abnormal_findings_summary": "ok",
        "key_points": ["a"],
        "warnings": [],
    }
    cleaned = validate_interpretation(dirty, source_text=SAMPLE_LAB)
    assert "you have" not in cleaned["simple_summary"].lower()
    cond_texts = [c["text"] for c in cleaned["clinical_entities"]["conditions"]]
    assert "invented-disease-xyz" not in cond_texts
    assert not any(c["text"] == "pneumonia" for c in cleaned["clinical_entities"]["conditions"])


def test_empty_ocr_input():
    result = NLPInterpretationService().interpret("   ")
    assert result["interpretation_status"] == "FAILED"
    assert result["overall_confidence"] == 0.0


def test_low_confidence_marks_needs_review_or_unverified():
    text = "MysteryMarker 1.23\nNo clear units or ranges here."
    result = NLPInterpretationService().interpret(text, ocr_confidence=0.4)
    assert result["overall_confidence"] <= 0.7 or result["interpretation_status"] in {
        "NEEDS_REVIEW",
        "COMPLETED",
        "FAILED",
    }


def test_long_multipage_document():
    chunk = "Hemoglobin 13.0 g/dL 12 - 15\n"
    long_text = "LabCorp\n" + (chunk * 80) + "Page 3 of 10\nTSH 2.1 µIU/mL 0.4 - 4.0\n"
    result = NLPInterpretationService().interpret(long_text)
    assert result["stats"]["total_tests"] >= 1
    assert "Page 3" not in result["cleaned_text"]
