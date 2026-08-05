"""Report-type classification and section detection."""

from __future__ import annotations

import re
from typing import Dict, List


REPORT_TYPE_KEYWORDS: dict[str, tuple[str, ...]] = {
    "CBC": (
        "complete blood count",
        "cbc",
        "hemoglobin",
        "haemoglobin",
        "wbc",
        "rbc",
        "platelet",
        "hematocrit",
        "mchc",
        "mcv",
    ),
    "Liver Function Test": (
        "liver function",
        "lft",
        "sgpt",
        "sgot",
        "alt",
        "ast",
        "bilirubin",
        "alkaline phosphatase",
        "albumin",
    ),
    "Kidney Function Test": (
        "kidney function",
        "renal function",
        "kft",
        "rft",
        "creatinine",
        "urea",
        "bun",
        "egfr",
        "uric acid",
    ),
    "Thyroid Profile": (
        "thyroid",
        "tsh",
        "t3",
        "t4",
        "free t3",
        "free t4",
    ),
    "Lipid Profile": (
        "lipid",
        "cholesterol",
        "ldl",
        "hdl",
        "triglyceride",
        "vldl",
    ),
    "Diabetes Profile": (
        "diabetes",
        "glucose",
        "hba1c",
        "glycated",
        "fasting blood sugar",
        "fbs",
        "ppbs",
        "ogtt",
    ),
    "Urine Analysis": (
        "urine",
        "urinalysis",
        "routine examination of urine",
        "pus cells",
        "urine culture",
    ),
    "Radiology Report": (
        "radiology",
        "x-ray",
        "x ray",
        "ultrasound",
        "sonography",
        "ct scan",
        "mri",
        "impression:",
        "radiograph",
    ),
    "Discharge Summary": (
        "discharge summary",
        "discharged on",
        "admission date",
        "hospital course",
    ),
    "Prescription": (
        "prescription",
        "rx",
        "sig:",
        "take one tablet",
        "mg tablet",
        "capsule",
    ),
}


SECTION_HEADERS: dict[str, tuple[str, ...]] = {
    "Patient Information": ("patient information", "patient name", "patient details"),
    "Test Results": ("test results", "investigation", "laboratory results", "result"),
    "Findings": ("findings", "observation"),
    "Impression": ("impression", "conclusion"),
    "Diagnosis": ("diagnosis", "provisional diagnosis"),
    "Medication": ("medication", "medicines", "drugs prescribed", "prescription"),
    "Advice": ("advice", "recommendation", "follow up", "follow-up"),
    "Medical History": ("medical history", "past history", "history of"),
    "Reference Ranges": ("reference range", "biological reference", "normal range"),
}


def classify_report_types(text: str) -> List[str]:
    lower = text.lower()
    found: list[str] = []
    for label, keys in REPORT_TYPE_KEYWORDS.items():
        score = sum(1 for k in keys if k in lower)
        # Require stronger signal than a single weak token for some types
        threshold = 2 if label in {"CBC", "Liver Function Test", "Kidney Function Test"} else 1
        if score >= threshold:
            found.append(label)
    return found or ["Other"]


def detect_sections(text: str) -> Dict[str, str]:
    """Return mapping of section name → body text (best-effort)."""
    lines = text.split("\n")
    sections: dict[str, list[str]] = {}
    current: str | None = None

    header_patterns = []
    for name, aliases in SECTION_HEADERS.items():
        for alias in aliases:
            header_patterns.append((name, re.compile(rf"^\s*{re.escape(alias)}\s*:?\s*$", re.I)))

    for line in lines:
        matched = None
        for name, pat in header_patterns:
            if pat.match(line.strip()) or re.match(
                rf"^\s*{re.escape(name)}\s*:?\s*$", line.strip(), re.I
            ):
                matched = name
                break
        if matched:
            current = matched
            sections.setdefault(current, [])
            continue
        if current:
            sections[current].append(line)

    return {k: "\n".join(v).strip() for k, v in sections.items() if "".join(v).strip()}
