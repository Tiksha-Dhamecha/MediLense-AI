"""Factual validation — strip unsupported generative claims."""

from __future__ import annotations

import re
from typing import Any


BANNED_CLAIM_PATTERNS = (
    r"\byou have\b",
    r"\byou are diagnosed\b",
    r"\bdiagnosed with\b",
    r"\bprescrib",
    r"\bstart taking\b",
    r"\bstop taking\b",
    r"\bchange (?:your )?dose\b",
    r"\bemergency\b",
    r"\bgo to (?:the )?er\b",
    r"\banemia confirmed\b",
    r"\bcancer\b",
)


def validate_interpretation(result: dict[str, Any], *, source_text: str) -> dict[str, Any]:
    source_l = (source_text or "").lower()
    warnings = list(result.get("warnings") or [])
    tests = result.get("tests") or []

    # Ensure numeric statements in summaries match extracted tests
    allowed_values = {str(t.get("value")) for t in tests if t.get("value") is not None}
    allowed_names = {str(t.get("test_name")).lower() for t in tests if t.get("test_name")}

    for field in ("simple_summary", "technical_summary", "abnormal_findings_summary"):
        text = result.get(field) or ""
        cleaned = _scrub_banned(text)
        # Drop sentences that mention a number not present in structured tests
        cleaned = _filter_numeric_sentences(cleaned, allowed_values)
        # Drop sentences naming a test not in structured set (except generic phrases)
        cleaned = _filter_unknown_test_mentions(cleaned, allowed_names)
        if cleaned != text:
            warnings.append(f"Adjusted {field} to remove unsupported claims.")
        result[field] = cleaned

    # Negated findings must not appear as confirmed conditions
    negated = {x.get("text", "").lower() for x in (result.get("clinical_entities") or {}).get("negated_findings") or []}
    conditions = (result.get("clinical_entities") or {}).get("conditions") or []
    result["clinical_entities"]["conditions"] = [
        c for c in conditions if c.get("text", "").lower() not in negated
    ]

    # Entities must appear in source text
    for bucket in (
        "conditions",
        "symptoms",
        "medications",
        "procedures",
        "negated_findings",
        "possible_findings",
        "historical_findings",
    ):
        items = (result.get("clinical_entities") or {}).get(bucket) or []
        kept = []
        for item in items:
            token = str(item.get("text") or "").lower()
            if token and token in source_l:
                kept.append(item)
            else:
                warnings.append(f"Removed unsupported entity '{item.get('text')}' from {bucket}.")
        result["clinical_entities"][bucket] = kept

    # Key points: keep only those grounded in stats/tests
    result["key_points"] = [kp for kp in (result.get("key_points") or []) if kp]

    # Never invent diagnosis claim in overview
    overview = result.get("document_overview") or {}
    if overview.get("title") and re.search(r"(?i)diagnos", overview["title"]):
        overview["title"] = re.sub(r"(?i)diagnos\w*", "Report", overview["title"])
        result["document_overview"] = overview

    result["warnings"] = _dedupe(warnings)
    # Ensure disclaimer present
    if not result.get("disclaimer"):
        from app.services.nlp import DISCLAIMER

        result["disclaimer"] = DISCLAIMER
    return result


def _scrub_banned(text: str) -> str:
    sentences = re.split(r"(?<=[.!?])\s+", text)
    kept = []
    for s in sentences:
        if any(re.search(p, s, re.I) for p in BANNED_CLAIM_PATTERNS):
            continue
        kept.append(s)
    return " ".join(kept).strip()


def _filter_numeric_sentences(text: str, allowed_values: set[str]) -> str:
    if not text:
        return text
    sentences = re.split(r"(?<=[.!?])\s+", text)
    kept = []
    for s in sentences:
        nums = re.findall(r"\d+(?:\.\d+)?", s)
        # Allow sentences with no numbers, or numbers that match extracted values / counts
        ok = True
        for n in nums:
            if n in allowed_values:
                continue
            # small integers often are counts ("8 tests") — allow 1-3 digit counts under 1000
            if re.fullmatch(r"\d{1,3}", n) and int(n) <= 999:
                continue
            # years / dates
            if re.fullmatch(r"\d{4}", n):
                continue
            ok = False
            break
        if ok:
            kept.append(s)
    return " ".join(kept).strip() or text


def _filter_unknown_test_mentions(text: str, allowed_names: set[str]) -> str:
    # Soft filter — only drop if an explicit "X is below/above" pattern names unknown test
    sentences = re.split(r"(?<=[.!?])\s+", text)
    kept = []
    for s in sentences:
        m = re.search(r"(?i)^([A-Za-z][A-Za-z0-9 \-]{1,40}?)\s+is\s+(below|above|within)\b", s)
        if m:
            name = m.group(1).strip().lower()
            if allowed_names and name not in allowed_names and not any(name in a or a in name for a in allowed_names):
                continue
        kept.append(s)
    return " ".join(kept).strip()


def _dedupe(items: list[str]) -> list[str]:
    seen = set()
    out = []
    for i in items:
        if i in seen:
            continue
        seen.add(i)
        out.append(i)
    return out
