"""Safe summary generation from structured findings only."""

from __future__ import annotations

from typing import Any


def generate_summaries(
    *,
    report_types: list[str],
    meta: dict[str, Any],
    tests: list[dict[str, Any]],
    clinical: dict[str, Any],
    sections: dict[str, str],
) -> dict[str, Any]:
    type_label = _type_label(report_types)
    lab = meta.get("laboratory_name")
    date = meta.get("report_date")

    low = [t for t in tests if t.get("status") == "LOW"]
    high = [t for t in tests if t.get("status") == "HIGH"]
    normal = [t for t in tests if t.get("status") == "NORMAL"]
    unverified = [t for t in tests if t.get("status") == "UNVERIFIED"]

    # Optional generative polish (must still be validated later)
    generative = None
    try:
        from app.services.nlp.models_loader import maybe_generate_summary

        generative = maybe_generate_summary(
            report_types=report_types,
            tests=tests,
            clinical=clinical,
        )
    except Exception:  # noqa: BLE001
        generative = None

    simple_parts = [
        f"This appears to be a {type_label} report.",
    ]
    if lab:
        simple_parts.append(f"The document mentions {lab}.")
    if date:
        simple_parts.append(f"A report date of {date} was detected.")
    if tests:
        simple_parts.append(f"The system detected {len(tests)} test result(s) in the text.")
        if normal and not low and not high:
            simple_parts.append(
                "The listed results with printed ranges appear within those ranges."
            )
        else:
            if normal:
                simple_parts.append(
                    f"{len(normal)} result(s) appear within the ranges printed in the report."
                )
            for t in low[:5]:
                simple_parts.append(
                    f"{t['test_name']} is below the reference range printed in the report."
                )
            for t in high[:5]:
                simple_parts.append(
                    f"{t['test_name']} is above the reference range printed in the report."
                )
        if unverified:
            simple_parts.append(
                f"{len(unverified)} value(s) could not be fully verified and should be checked "
                "against the original report."
            )
    else:
        simple_parts.append("No numeric laboratory values with clear units were confidently extracted.")

    if clinical.get("negated_findings"):
        terms = ", ".join(sorted({x["text"] for x in clinical["negated_findings"]}))
        simple_parts.append(
            f"The report includes negated wording related to: {terms}. "
            "These are not treated as confirmed findings."
        )
    if clinical.get("possible_findings"):
        terms = ", ".join(sorted({x["text"] for x in clinical["possible_findings"]}))
        simple_parts.append(
            f"Some wording suggests possible or uncertain findings related to: {terms}."
        )
    if clinical.get("historical_findings"):
        terms = ", ".join(sorted({x["text"] for x in clinical["historical_findings"]}))
        simple_parts.append(
            f"Historical mentions were detected related to: {terms}. "
            "These are not treated as new diagnoses."
        )
    if clinical.get("medications"):
        meds = ", ".join(sorted({x["text"] for x in clinical["medications"]}))
        simple_parts.append(f"Medication-related text detected: {meds}.")

    simple_parts.append(
        "The report does not confirm a diagnosis. "
        "These findings can be discussed with a qualified healthcare professional."
    )

    simple_summary = " ".join(simple_parts)
    if generative and generative.get("simple_summary"):
        # Prefer generative only as a rewrite candidate; validation will scrub
        simple_summary = generative["simple_summary"]

    technical_parts = [
        f"Document classification: {', '.join(report_types)}.",
        f"Sections detected: {', '.join(sections.keys()) or 'none'}."
        if sections
        else "No explicit section headers were detected.",
        f"Structured tests extracted: {len(tests)} "
        f"(NORMAL={len(normal)}, LOW={len(low)}, HIGH={len(high)}, UNVERIFIED={len(unverified)}).",
    ]
    for t in tests:
        ref = _ref_str(t)
        technical_parts.append(
            f"{t.get('test_name')}: value={t.get('value')} {t.get('unit') or ''} "
            f"ref={ref} status={t.get('status')} confidence={t.get('confidence')}."
        )
    for bucket, label in (
        ("negated_findings", "Negated"),
        ("possible_findings", "Uncertain"),
        ("historical_findings", "Historical"),
        ("conditions", "Affirmed conditions"),
        ("medications", "Medications"),
        ("procedures", "Procedures"),
    ):
        items = clinical.get(bucket) or []
        if items:
            technical_parts.append(
                f"{label}: " + "; ".join(f"{i.get('text')} [{i.get('context')}]" for i in items)
            )
    technical_summary = " ".join(technical_parts)

    if not low and not high and not clinical.get("possible_findings"):
        abnormal_findings_summary = (
            "No values outside printed reference ranges and no uncertain clinical findings "
            "were confidently identified."
        )
    else:
        abn: list[str] = []
        for t in low + high:
            unit = (t.get("unit") or "").strip()
            val = t.get("value")
            abn.append(
                f"{t['test_name']} ({val}{' ' + unit if unit else ''}) — {t['status']}: "
                f"{t.get('simple_explanation')}"
            )
        for item in clinical.get("possible_findings") or []:
            abn.append(
                f"Uncertain mention of '{item.get('text')}' in source text "
                f"(not treated as confirmed)."
            )
        abnormal_findings_summary = " ".join(abn)

    key_points = [
        f"Report type: {type_label}",
        f"Total tests detected: {len(tests)}",
        f"Results within printed range: {len(normal)}",
        f"Results below printed range: {len(low)}",
        f"Results above printed range: {len(high)}",
    ]
    if unverified:
        key_points.append(f"Unverified results: {len(unverified)}")
    for t in (low + high)[:8]:
        unit = (t.get("unit") or "").strip()
        key_points.append(
            f"{t['test_name']}: {t.get('value')}{' ' + unit if unit else ''} — {t['status'].title()}"
        )
    if not clinical.get("medications"):
        key_points.append("No medication information confidently detected")
    if low or high or unverified:
        key_points.append(
            f"{len(low) + len(high) + len(unverified)} value(s) may require professional review"
        )

    questions = _questions(low, high, unverified, clinical)

    return {
        "simple_summary": simple_summary,
        "technical_summary": technical_summary,
        "abnormal_findings_summary": abnormal_findings_summary,
        "key_points": key_points,
        "questions_for_professional": questions,
    }


def _type_label(types: list[str]) -> str:
    if not types or types == ["Other"]:
        return "medical"
    if len(types) == 1:
        return types[0]
    return " and ".join(types)


def _ref_str(t: dict[str, Any]) -> str:
    low, high = t.get("reference_low"), t.get("reference_high")
    if low is not None and high is not None:
        return f"{low}-{high}"
    if high is not None:
        return f"<{high}"
    if low is not None:
        return f">{low}"
    return "n/a"


def _questions(
    low: list[dict[str, Any]],
    high: list[dict[str, Any]],
    unverified: list[dict[str, Any]],
    clinical: dict[str, Any],
) -> list[str]:
    qs: list[str] = []
    for t in low[:3]:
        qs.append(f"Could you explain the lower {t['test_name']} value in this report?")
    for t in high[:3]:
        qs.append(f"Should the higher {t['test_name']} result be reviewed with earlier reports?")
    if unverified:
        qs.append("Which of these values should be double-checked against the printed original?")
    if clinical.get("possible_findings"):
        qs.append("How should the uncertain wording in this report be interpreted?")
    if clinical.get("historical_findings"):
        qs.append("Which findings are historical and which are new based on this report?")
    if not qs:
        qs.append("Are any follow-up tests appropriate based on these results?")
    qs.append("Is there anything in this report that needs urgent clinical attention?")
    # De-dupe preserve order
    seen = set()
    out = []
    for q in qs:
        if q in seen:
            continue
        seen.add(q)
        out.append(q)
    return out[:8]
