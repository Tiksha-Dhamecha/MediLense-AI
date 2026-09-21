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
    r"|cells/µL|cells/uL|mm/1hr|mm/hr|/cmm|/c\.mm|million/cmm|million/cm\s*m"
    r"|/µL|/uL|fL|pg|U/L|IU/L"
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

_KNOWN_TESTS = {
    "hemoglobin": "Hemoglobin",
    "haemoglobin": "Hemoglobin",
    "hb": "Hemoglobin",
    "wbc": "WBC Count",
    "wbc count": "WBC Count",
    "total leucocyte count": "WBC Count",
    "tlc": "WBC Count",
    "rbc": "RBC Count",
    "rbc count": "RBC Count",
    "red blood cell count": "RBC Count",
    "red blood cells": "RBC Count",
    "platelet": "Platelet Count",
    "platelets": "Platelet Count",
    "platelet count": "Platelet Count",
    "total platelets": "Platelet Count",
    "platelets morphology": "Platelets Morphology",
    "platelet morphology": "Platelets Morphology",
    "hematocrit": "Hematocrit",
    "pcv": "Hematocrit",
    "mcv": "MCV",
    "mch": "MCH",
    "mchc": "MCHC",
    "rdw": "RDW CV",
    "rdw cv": "RDW CV",
    "rdw-cv": "RDW CV",
    "rdw sd": "RDW SD",
    "esr": "ESR",
    "erythrocyte sedimentation rate": "ESR",
    "neutrophils": "Neutrophils",
    "lymphocytes": "Lymphocytes",
    "monocytes": "Monocytes",
    "eosinophils": "Eosinophils",
    "basophils": "Basophils",
    "tsh": "TSH",
    "t3": "T3",
    "t4": "T4",
    "free t3": "Free T3",
    "free t4": "Free T4",
    "glucose": "Glucose",
    "fasting blood glucose": "Fasting Blood Glucose",
    "fasting glucose": "Fasting Blood Glucose",
    "fbs": "Fasting Blood Glucose",
    "rbs": "Random Blood Sugar",
    "ppbs": "Postprandial Blood Sugar",
    "hba1c": "HbA1c",
    "creatinine": "Creatinine",
    "serum creatinine": "Creatinine",
    "urea": "Urea",
    "blood urea": "Urea",
    "bun": "BUN",
    "uric acid": "Uric Acid",
    "sgpt": "SGPT (ALT)",
    "sgot": "SGOT (AST)",
    "alt": "SGPT (ALT)",
    "ast": "SGOT (AST)",
    "bilirubin": "Total Bilirubin",
    "total bilirubin": "Total Bilirubin",
    "direct bilirubin": "Direct Bilirubin",
    "indirect bilirubin": "Indirect Bilirubin",
    "alkaline phosphatase": "Alkaline Phosphatase",
    "alp": "Alkaline Phosphatase",
    "albumin": "Albumin",
    "globulin": "Globulin",
    "total protein": "Total Protein",
    "total cholesterol": "Total Cholesterol",
    "cholesterol": "Total Cholesterol",
    "ldl": "LDL Cholesterol",
    "ldl cholesterol": "LDL Cholesterol",
    "hdl": "HDL Cholesterol",
    "hdl cholesterol": "HDL Cholesterol",
    "triglycerides": "Triglycerides",
    "triglyceride": "Triglycerides",
    "vldl": "VLDL Cholesterol",
}

_METADATA_IGNORE = re.compile(
    r"^(passport|laboratory\s*testreport|patient\s*info|sample\s*info|"
    r"client/location|registration|collected|approved|printed|sample\s*type|"
    r"process\s*at|out\s*of\s*reference|test\s*name|result\s*value|"
    r"reference\s*range|unit|abnormal\s*result|note:|nate:|this\s*summary|"
    r"dr\.|dr\s|ref\.?by|ret\.?by|status:|status\s*final)",
    re.IGNORECASE,
)

_UNIT_LINE_PATTERN = re.compile(
    r"^(g/dL|mg/dL|%|fL|fl|pg|mm/1hr|mm/hr|/cmm|/c\.mm|million/cm\s*m?|cells/µL|cells/uL|uIU/mL|µIU/mL|IU/L|U/L)$",
    re.IGNORECASE,
)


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
        if alias == key or key.startswith(alias + " ") or key.endswith(" " + alias):
            return canonical
    return re.sub(r"\s+", " ", name).strip().title()[:80]


def _parse_line(line: str) -> dict[str, Any] | None:
    # Skip date or registration patterns
    if re.search(r"\b\d{1,2}-[A-Za-z]{3}-\d{4}\b", line) or _METADATA_IGNORE.search(line):
        return None

    m = _TEST_LINE.search(line)
    if not m:
        return None
    name = _normalize_test_name(m.group("name"))
    if len(name) < 2 or name.lower() in {"page", "date", "age", "sex", "ref", "result", "jun", "jul", "aug", "sep"}:
        return None
    value = _to_float(m.group("value"))
    if value is None:
        return None

    unit = m.group("unit")
    if unit and "million/cm" in unit.lower():
        unit = "million/cmm"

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


def extract_document_meta(text: str) -> dict[str, Any]:
    meta: dict[str, Any] = {
        "title": None,
        "report_date": None,
        "laboratory_name": None,
        "patient_name": None,
        "age_sex": None,
        "doctor_name": None,
        "panel_name": None,
    }

    lines = [l.strip() for l in text.splitlines() if l.strip()]
    for i, line in enumerate(lines):
        # Patient name
        if re.match(r"^(?:patient\s*name|name)$", line, re.IGNORECASE) and i + 1 < len(lines):
            cand = lines[i + 1]
            if not re.match(r"^(lab\s*id|client|sample|age|sex|passport)", cand, re.IGNORECASE):
                meta["patient_name"] = cand
        elif not meta["patient_name"]:
            pm = re.search(r"(?i)(?:patient\s*name|name\s*of\s*patient)\s*[:\-]\s*([A-Za-z .]{2,60})", line)
            if pm:
                meta["patient_name"] = pm.group(1).strip()

        # Doctor
        if re.search(r"(?:ret\.?\s*by|ref\.?\s*by|doctor|physician)", line, re.IGNORECASE):
            if i + 1 < len(lines) and re.match(r"^(?:dr\.?|[A-Za-z .]{3,40})", lines[i + 1], re.IGNORECASE):
                meta["doctor_name"] = lines[i + 1]
            else:
                m = re.search(r"(?:ret\.?\s*by|ref\.?\s*by|doctor)\s*[:\-]?\s*([A-Za-z .]{3,40})", line, re.IGNORECASE)
                if m:
                    meta["doctor_name"] = m.group(1).strip()

        # Age/sex
        m_as = re.search(r"(?:sex\s*/\s*age|age\s*/\s*sex)\s*[:\-]?\s*([A-Za-z0-9/ ]+)", line, re.IGNORECASE)
        if m_as:
            meta["age_sex"] = m_as.group(1).strip()

        # Lab name (ignore 'TESTREPORT' or document title)
        if re.search(r"(?:cl[ie]nt\s*name|laboratory|lab\s*name)", line, re.IGNORECASE) and i + 1 < len(lines):
            cand = lines[i + 1]
            if not re.search(r"test\s*report|information|client", cand, re.IGNORECASE) and len(cand) > 3:
                meta["laboratory_name"] = cand
        elif not meta["laboratory_name"]:
            lab = re.search(
                r"(?i)(?:laboratory|hospital|diagnostics|centre|center)\s*[:\-]?\s*([A-Za-z0-9 &.\-]{3,80})",
                line,
            )
            if lab and not re.search(r"(?i)test\s*report", lab.group(1)):
                meta["laboratory_name"] = lab.group(1).strip(" :-")

        # Specific panel or test profile header
        if re.search(r"^(cbc[\-\s]*esr|complete blood count|lipid profile|liver function|renal function|thyroid profile)", line, re.IGNORECASE):
            meta["panel_name"] = line

    # Date
    m_date = re.search(r"(\d{1,2}[\-\/][A-Za-z]{3,9}[\-\/]\d{2,4}|\d{4}[\-\/]\d{1,2}[\-\/]\d{1,2})", text)
    if m_date:
        meta["report_date"] = m_date.group(1)

    if meta["panel_name"]:
        meta["title"] = f"{meta['panel_name']} Report"

    return meta


def extract_lab_tests(
    text: str,
    *,
    layout_boxes: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Extract lab tests from cleaned text.

    Supports:
    1. Multi-line columnar table layouts (test name -> value -> unit -> range).
    2. Single-line formats (test name value unit range).
    3. Qualitative findings (e.g. Platelets Morphology).
    """
    tests: list[dict[str, Any]] = []
    seen: set[str] = set()

    # Try layout boxes if available
    if layout_boxes:
        for row_text in _rows_from_boxes(layout_boxes):
            parsed = _parse_line(row_text)
            if parsed and parsed["test_name"].lower() not in seen:
                seen.add(parsed["test_name"].lower())
                tests.append(parsed)

    lines = [l.strip() for l in text.splitlines() if l.strip()]

    # First pass: Multi-line sequential blocks
    i = 0
    while i < len(lines):
        line = lines[i]
        if _METADATA_IGNORE.search(line) or len(line) < 2:
            i += 1
            continue

        clean_key = re.sub(r"[^a-z0-9\s\-]", "", line.lower()).strip()
        matched_name = None
        if clean_key in _KNOWN_TESTS:
            matched_name = _KNOWN_TESTS[clean_key]
        else:
            for k, v in _KNOWN_TESTS.items():
                if clean_key == k or clean_key.startswith(k + " ") or clean_key.endswith(" " + k):
                    matched_name = v
                    break

        if matched_name and matched_name.lower() not in seen:
            val = None
            unit = None
            ref_l = None
            ref_h = None
            qual = []
            span_parts = [line]

            j = i + 1
            while j < min(i + 7, len(lines)):
                next_l = lines[j]
                if _METADATA_IGNORE.search(next_l):
                    break
                # If next line is another recognized test name, stop looking ahead
                next_key = re.sub(r"[^a-z0-9\s\-]", "", next_l.lower()).strip()
                if next_key in _KNOWN_TESTS and j > i + 1:
                    break

                # Check float value
                num_m = re.fullmatch(r"(\d+(?:[.,]\d+)?)", next_l)
                if num_m and val is None and ref_l is None:
                    val = float(num_m.group(1).replace(",", "."))
                    span_parts.append(next_l)
                    j += 1
                    continue

                # Check reference range
                rng_m = _REF_RANGE.search(next_l)
                if rng_m:
                    if rng_m.group("ref_low") and rng_m.group("ref_high"):
                        ref_l = _to_float(rng_m.group("ref_low"))
                        ref_h = _to_float(rng_m.group("ref_high"))
                    elif rng_m.group("ref_max"):
                        ref_h = _to_float(rng_m.group("ref_max"))
                    elif rng_m.group("ref_min"):
                        ref_l = _to_float(rng_m.group("ref_min"))
                    span_parts.append(next_l)
                    j += 1
                    continue

                # Check unit
                u_m = _UNIT_LINE_PATTERN.search(next_l)
                if u_m:
                    unit = next_l
                    if "million/cm" in unit.lower():
                        unit = "million/cmm"
                    span_parts.append(next_l)
                    j += 1
                    continue
                elif next_l.lower() == "m" and unit and "million/cm" in unit.lower():
                    unit = "million/cmm"
                    span_parts.append(next_l)
                    j += 1
                    continue

                # Check qualitative observation
                if val is None:
                    qual.append(next_l)
                    span_parts.append(next_l)
                j += 1

            if val is not None or qual:
                seen.add(matched_name.lower())
                tests.append({
                    "test_name": matched_name,
                    "value": val if val is not None else " ".join(qual),
                    "unit": unit,
                    "reference_low": ref_l,
                    "reference_high": ref_h,
                    "source_text": " ".join(span_parts),
                    "raw_line": " ".join(span_parts),
                    "qualitative": bool(qual and val is None),
                })
                i = j
                continue

        i += 1

    # Second pass: Standard single-line fallback for lines not captured
    for line in lines:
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
