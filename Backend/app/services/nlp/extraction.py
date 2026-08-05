"""Lab-test and document metadata extraction."""

from __future__ import annotations

import re
from typing import Any


# name ... value unit ... ref low - high  (flexible OCR layouts)
_TEST_LINE = re.compile(
    r"(?P<name>[A-Za-z][A-Za-z0-9\s\-\(\)/%]{1,60}?)"
    r"[\s:=\-]+"
    r"(?P<value>\d+(?:[.,]\d+)?)"
    r"\s*"
    r"(?P<unit>"
    r"mg/dL|g/dL|µIU/mL|uIU/mL|IU/mL|mmol/L|ng/mL|pg/mL|%"
    r"|cells/µL|cells/uL|mm/hr|/µL|/uL|fL|pg|U/L|IU/L"
    r")?",
    re.IGNORECASE,
)

_REF_RANGE = re.compile(
    r"(?P<ref_low>\d+(?:[.,]\d+)?)\s*(?:[-–]|to)\s*(?P<ref_high>\d+(?:[.,]\d+)?)"
    r"|"
    r"<\s*(?P<ref_max>\d+(?:[.,]\d+)?)"
    r"|"
    r">\s*(?P<ref_min>\d+(?:[.,]\d+)?)",
    re.IGNORECASE,
)


def _parse_line(line: str) -> dict[str, Any] | None:
    m = _TEST_LINE.search(line)
    if not m:
        return None
    name = _normalize_test_name(m.group("name"))
    if len(name) < 2 or name.lower() in {"page", "date", "age", "sex", "ref", "result"}:
        return None
    value = _to_float(m.group("value"))
    if value is None:
        return None

    unit = m.group("unit")
    remainder = line[m.end() :]
    ref_low = ref_high = None
    rm = _REF_RANGE.search(remainder) or _REF_RANGE.search(line)
    if rm:
        ref_low = _to_float(rm.group("ref_low"))
        ref_high = _to_float(rm.group("ref_high"))
        ref_max = _to_float(rm.group("ref_max"))
        ref_min = _to_float(rm.group("ref_min"))
        if ref_low is None and ref_max is not None:
            ref_low, ref_high = None, ref_max
        if ref_high is None and ref_min is not None:
            ref_low, ref_high = ref_min, None

    source_span = line.strip()
    return {
        "test_name": name,
        "value": value,
        "unit": unit,
        "reference_low": ref_low,
        "reference_high": ref_high,
        "source_text": source_span,
        "raw_line": line,
    }

_KNOWN_TESTS = {
    "hemoglobin": "Hemoglobin",
    "haemoglobin": "Hemoglobin",
    "hb": "Hemoglobin",
    "wbc": "WBC",
    "rbc": "RBC",
    "platelet": "Platelet Count",
    "platelets": "Platelet Count",
    "hematocrit": "Hematocrit",
    "pcv": "Hematocrit",
    "mcv": "MCV",
    "mch": "MCH",
    "mchc": "MCHC",
    "tsh": "TSH",
    "t3": "T3",
    "t4": "T4",
    "free t3": "Free T3",
    "free t4": "Free T4",
    "glucose": "Glucose",
    "fasting blood glucose": "Fasting Blood Glucose",
    "fasting glucose": "Fasting Blood Glucose",
    "fbs": "Fasting Blood Glucose",
    "hba1c": "HbA1c",
    "creatinine": "Creatinine",
    "urea": "Urea",
    "bun": "BUN",
    "uric acid": "Uric Acid",
    "sgpt": "SGPT (ALT)",
    "sgot": "SGOT (AST)",
    "alt": "ALT",
    "ast": "AST",
    "bilirubin": "Bilirubin",
    "total bilirubin": "Total Bilirubin",
    "alkaline phosphatase": "Alkaline Phosphatase",
    "alp": "Alkaline Phosphatase",
    "albumin": "Albumin",
    "total cholesterol": "Total Cholesterol",
    "cholesterol": "Total Cholesterol",
    "ldl": "LDL Cholesterol",
    "ldl cholesterol": "LDL Cholesterol",
    "hdl": "HDL Cholesterol",
    "hdl cholesterol": "HDL Cholesterol",
    "triglycerides": "Triglycerides",
    "triglyceride": "Triglycerides",
    "vldl": "VLDL",
}


def _to_float(raw: str | None) -> float | None:
    if raw is None:
        return None
    try:
        return float(raw.replace(",", "."))
    except ValueError:
        return None


def _normalize_test_name(name: str) -> str:
    key = re.sub(r"\s+", " ", name.strip().lower())
    key = re.sub(r"[^a-z0-9\s\-]", "", key).strip()
    if key in _KNOWN_TESTS:
        return _KNOWN_TESTS[key]
    for alias, canonical in _KNOWN_TESTS.items():
        if alias in key or key in alias:
            return canonical
    # Title-case fallback
    return re.sub(r"\s+", " ", name).strip().title()[:80]


def extract_document_meta(text: str) -> dict[str, Any]:
    meta: dict[str, Any] = {
        "title": None,
        "report_date": None,
        "laboratory_name": None,
        "patient_name": None,
    }

    lab = re.search(
        r"(?i)(?:laboratory|lab|hospital|diagnostics|centre|center)\s*[:\-]?\s*([A-Za-z0-9 &.\-]{3,80})",
        text,
    )
    if lab:
        meta["laboratory_name"] = lab.group(1).strip(" :-")

    # Standalone lab-like first line
    first = text.split("\n", 1)[0].strip()
    if re.search(r"(?i)lab|diagnostic|hospital|clinic", first) and len(first) < 80:
        meta["laboratory_name"] = meta["laboratory_name"] or first

    patient = re.search(
        r"(?i)(?:patient\s*name|name\s*of\s*patient|patient)\s*[:\-]\s*([A-Za-z .]{2,60})",
        text,
    )
    if patient:
        meta["patient_name"] = patient.group(1).strip()

    date = re.search(
        r"(?i)(?:report\s*date|date\s*of\s*report|collected|sample\s*date|date)\s*[:\-]?\s*"
        r"(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})",
        text,
    )
    if date:
        meta["report_date"] = date.group(1).strip()

    return meta


def extract_lab_tests(
    text: str,
    *,
    layout_boxes: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Extract lab tests from cleaned text.

    When layout_boxes are provided (OCR word boxes), attempt simple row grouping
    by similar Y coordinates before regex fallback.
    """
    tests: list[dict[str, Any]] = []
    seen: set[str] = set()

    if layout_boxes:
        for row_text in _rows_from_boxes(layout_boxes):
            parsed = _parse_line(row_text)
            if parsed and parsed["test_name"].lower() not in seen:
                seen.add(parsed["test_name"].lower())
                tests.append(parsed)

    for line in text.split("\n"):
        line = line.strip()
        if len(line) < 5:
            continue
        parsed = _parse_line(line)
        if not parsed:
            continue
        key = parsed["test_name"].lower()
        if key in seen:
            continue
        seen.add(key)
        tests.append(parsed)

    return tests


def _rows_from_boxes(boxes: list[dict[str, Any]]) -> list[str]:
    """Group OCR tokens into approximate table rows by Y center."""
    tokens = []
    for b in boxes:
        t = str(b.get("text") or "").strip()
        if not t:
            continue
        y = b.get("y")
        x = b.get("x", 0)
        if y is None and b.get("bbox"):
            bb = b["bbox"]
            try:
                y = (float(bb[0][1]) + float(bb[2][1])) / 2
                x = float(bb[0][0])
            except Exception:  # noqa: BLE001
                continue
        if y is None:
            continue
        tokens.append((float(y), float(x), t))
    if not tokens:
        return []
    tokens.sort(key=lambda z: (z[0], z[1]))
    rows: list[list[tuple[float, float, str]]] = []
    for tok in tokens:
        if not rows or abs(tok[0] - rows[-1][0][0]) > 12:
            rows.append([tok])
        else:
            rows[-1].append(tok)
    return [" ".join(t[2] for t in sorted(r, key=lambda z: z[1])) for r in rows]
