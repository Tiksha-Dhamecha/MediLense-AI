"""Deterministic reference-range comparison."""

from __future__ import annotations

from typing import Any


SAFE_LOW = "This value is below the reference range printed in the report."
SAFE_HIGH = "This value is above the reference range printed in the report."
SAFE_NORMAL = "This value is within the reference range printed in the report."
SAFE_UNVERIFIED = (
    "This value could not be fully verified against a printed reference range. "
    "Please verify against the original report."
)


def evaluate_test_status(
    test: dict[str, Any],
    *,
    default_confidence: float | None = None,
) -> dict[str, Any]:
    value = test.get("value")
    low = test.get("reference_low")
    high = test.get("reference_high")
    unit = test.get("unit")

    conf = float(default_confidence) if default_confidence is not None else 0.9
    # Lower confidence when unit or range missing
    if unit is None:
        conf = min(conf, 0.75)
    if low is None and high is None:
        conf = min(conf, 0.55)

    status = "UNVERIFIED"
    explanation = SAFE_UNVERIFIED

    if isinstance(value, (int, float)):
        if low is not None and high is not None:
            if value < low:
                status = "LOW"
                explanation = SAFE_LOW
            elif value > high:
                status = "HIGH"
                explanation = SAFE_HIGH
            else:
                status = "NORMAL"
                explanation = SAFE_NORMAL
            conf = max(conf, 0.85)
        elif high is not None and low is None:
            # e.g. < 100
            if value > high:
                status = "HIGH"
                explanation = SAFE_HIGH
            else:
                status = "NORMAL"
                explanation = SAFE_NORMAL
        elif low is not None and high is None:
            if value < low:
                status = "LOW"
                explanation = SAFE_LOW
            else:
                status = "NORMAL"
                explanation = SAFE_NORMAL

    if conf < 0.6 and status != "UNVERIFIED":
        # Keep computed direction but flag review
        pass

    out = {
        "test_name": test.get("test_name"),
        "value": value,
        "unit": unit,
        "reference_low": low,
        "reference_high": high,
        "status": status,
        "confidence": round(conf, 3),
        "simple_explanation": explanation,
        "source_text": test.get("source_text") or test.get("raw_line"),
        "verified": status != "UNVERIFIED",
    }
    return out
