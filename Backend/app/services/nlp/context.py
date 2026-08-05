"""Negation, uncertainty, and historical context detection."""

from __future__ import annotations

import re
from typing import Any


NEGATION_CUES = (
    r"no evidence of",
    r"no signs? of",
    r"negative for",
    r"ruled out",
    r"without",
    r"denies",
    r"absent",
    r"\bno\b",
    r"not seen",
    r"free of",
)

UNCERTAIN_CUES = (
    r"possible",
    r"possibly",
    r"probable",
    r"likely",
    r"may be",
    r"might be",
    r"suggestive of",
    r"cannot exclude",
    r"suspicious for",
    r"appear(?:s|ed)? to",
)

HISTORICAL_CUES = (
    r"history of",
    r"h/o",
    r"past history",
    r"previously diagnosed",
    r"known case of",
    r"prior",
)

CONDITIONAL_CUES = (
    r"if ",
    r"should there be",
    r"in case of",
)

CONDITION_TERMS = (
    "pneumonia",
    "diabetes",
    "hypertension",
    "anemia",
    "anaemia",
    "infection",
    "thyroid",
    "hypothyroidism",
    "hyperthyroidism",
    "fracture",
    "inflammation",
    "fever",
    "cough",
    "pain",
)

MEDICATION_PATTERNS = (
    r"(?i)\b([A-Z][a-z]+(?:mycin|cillin|pril|sartan|statin|azole|olol|pine|mab))\b"
    r"(?:\s+\d+\s*mg)?",
    r"(?i)\b(metformin|insulin|thyroxine|atorvastatin|amoxicillin|paracetamol|ibuprofen)\b"
    r"(?:\s+\d+\s*mg)?",
)

PROCEDURE_TERMS = (
    "ultrasound",
    "x-ray",
    "ct scan",
    "mri",
    "biopsy",
    "ecg",
    "ekg",
    "endoscopy",
)


def analyze_clinical_context(text: str) -> dict[str, Any]:
    lower = text.lower()
    sentences = re.split(r"(?<=[.!?\n])\s+", text)

    negated: list[dict[str, str]] = []
    possible: list[dict[str, str]] = []
    historical: list[dict[str, str]] = []
    present_conditions: list[dict[str, str]] = []
    symptoms: list[dict[str, str]] = []

    for sent in sentences:
        s = sent.strip()
        if len(s) < 4:
            continue
        sl = s.lower()
        for term in CONDITION_TERMS:
            if term not in sl:
                continue
            entry = {"text": term, "source_text": s, "context": "present"}
            if _has_cue(sl, NEGATION_CUES):
                entry["context"] = "absent"
                negated.append(entry)
            elif _has_cue(sl, HISTORICAL_CUES):
                entry["context"] = "historical"
                historical.append(entry)
            elif _has_cue(sl, UNCERTAIN_CUES):
                entry["context"] = "possible"
                possible.append(entry)
            elif _has_cue(sl, CONDITIONAL_CUES):
                entry["context"] = "conditional"
                possible.append(entry)
            else:
                # Only keep as present if phrasing looks affirmative
                if re.search(rf"(?i)\b(diagnosed with|shows|reveals|consistent with)\b.*\b{re.escape(term)}\b", s):
                    present_conditions.append(entry)

        for sym in ("fever", "cough", "pain", "fatigue", "nausea"):
            if sym in sl and not _has_cue(sl, NEGATION_CUES):
                symptoms.append({"text": sym, "source_text": s, "context": "present"})

    medications = []
    for pat in MEDICATION_PATTERNS:
        for m in re.finditer(pat, text):
            medications.append(
                {"text": m.group(0).strip(), "source_text": m.group(0).strip(), "context": "present"}
            )

    procedures = []
    for term in PROCEDURE_TERMS:
        if term in lower:
            procedures.append({"text": term, "source_text": term, "context": "present"})

    return {
        "conditions": _dedupe(present_conditions),
        "symptoms": _dedupe(symptoms),
        "medications": _dedupe(medications),
        "procedures": _dedupe(procedures),
        "negated_findings": _dedupe(negated),
        "possible_findings": _dedupe(possible),
        "historical_findings": _dedupe(historical),
    }


def _has_cue(text: str, cues: tuple[str, ...]) -> bool:
    return any(re.search(c, text, re.I) for c in cues)


def _dedupe(items: list[dict[str, str]]) -> list[dict[str, str]]:
    seen: set[str] = set()
    out = []
    for it in items:
        key = f"{it.get('text','').lower()}|{it.get('context','')}"
        if key in seen:
            continue
        seen.add(key)
        out.append(it)
    return out
