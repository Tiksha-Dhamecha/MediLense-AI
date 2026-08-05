"""OCR text cleaning — preserves medical meaning."""

from __future__ import annotations

import re


_UNIT_FIXES = {
    r"\bmg\s*/\s*dl\b": "mg/dL",
    r"\bg\s*/\s*dl\b": "g/dL",
    r"\bµiu\s*/\s*ml\b": "µIU/mL",
    r"\buiu\s*/\s*ml\b": "µIU/mL",
    r"\biu\s*/\s*ml\b": "IU/mL",
    r"\bcells\s*/\s*µl\b": "cells/µL",
    r"\bcells\s*/\s*ul\b": "cells/µL",
    r"\bmm\s*/\s*hr\b": "mm/hr",
    r"\bmmol\s*/\s*l\b": "mmol/L",
    r"\bng\s*/\s*ml\b": "ng/mL",
    r"\bpg\s*/\s*ml\b": "pg/mL",
}

_OCR_CHAR_FIXES = (
    (r"(?<=\d)O(?=\d)", "0"),
    (r"(?<=\d)l(?=\d)", "1"),
    (r"(?<=\d)I(?=\d)", "1"),
    (r"≤", "<="),
    (r"≥", ">="),
)


def clean_ocr_text(raw: str) -> str:
    if not raw:
        return ""

    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\u00a0", " ").replace("\t", " ")

    # Drop obvious page markers / repeated form-feed noise
    lines = []
    seen_headers: dict[str, int] = {}
    for line in text.split("\n"):
        stripped = line.strip()
        if not stripped:
            lines.append("")
            continue
        if re.fullmatch(r"(?i)page\s*\d+(\s*(of|/)\s*\d+)?", stripped):
            continue
        if re.fullmatch(r"-+\s*\d+\s*-+", stripped):
            continue
        key = re.sub(r"\s+", " ", stripped.lower())
        if len(key) >= 12:
            seen_headers[key] = seen_headers.get(key, 0) + 1
            # Drop heavily repeated headers/footers (appear 4+ times)
            if seen_headers[key] >= 4:
                continue
        lines.append(stripped)

    text = "\n".join(lines)

    # Join hyphenated line breaks: "hemo-\nglobin" → "hemoglobin"
    text = re.sub(r"(\w)-\n(\w)", r"\1\2", text)
    # Soft-join broken sentences that wrap mid-phrase (letter-newline-letter)
    text = re.sub(r"(?<=[A-Za-z])\n(?=[a-z])", " ", text)

    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)

    for pattern, repl in _OCR_CHAR_FIXES:
        text = re.sub(pattern, repl, text)

    for pattern, repl in _UNIT_FIXES.items():
        text = re.sub(pattern, repl, text, flags=re.IGNORECASE)

    # Normalize common en/em dashes in ranges
    text = text.replace("–", "-").replace("—", "-")
    return text.strip()
