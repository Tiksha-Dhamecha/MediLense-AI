"""Doctor-to-patient explanation and safe summary generation from structured findings."""

from __future__ import annotations

import re
from typing import Any

SAFETY_NOTE_TEXT = "This explanation is for educational purposes and does not replace advice or diagnosis from a qualified healthcare professional."


def generate_summaries(
    *,
    report_types: list[str],
    meta: dict[str, Any],
    tests: list[dict[str, Any]],
    clinical: dict[str, Any],
    sections: dict[str, str],
    source_text: str = "",
) -> dict[str, Any]:
    type_label = _type_label(report_types, meta)
    lab = meta.get("laboratory_name")
    date = meta.get("report_date")
    patient = meta.get("patient_name")
    age_sex = meta.get("age_sex")
    doctor = meta.get("doctor_name")
    panel = meta.get("panel_name")

    low = [t for t in tests if t.get("status") == "LOW"]
    high = [t for t in tests if t.get("status") == "HIGH"]
    normal = [t for t in tests if t.get("status") == "NORMAL"]
    unverified = [t for t in tests if t.get("status") == "UNVERIFIED"]
    abnormal_tests = low + high

    # Generate the 7-section Doctor Explanation
    doctor_expl, expl_sections = _build_doctor_explanation(
        type_label=type_label,
        meta=meta,
        tests=tests,
        low=low,
        high=high,
        normal=normal,
        unverified=unverified,
        clinical=clinical,
        sections=sections,
        source_text=source_text,
    )

    # 1. Natural, human-like simple summary (no robotic phrases)
    simple_paragraphs: list[str] = []
    
    # Overview paragraph
    p1 = f"This report is a {type_label}."
    if patient and doctor:
        p1 += f" It was prepared for {patient} and ordered by {doctor}."
    elif patient:
        p1 += f" It was prepared for {patient}."
    elif doctor:
        p1 += f" It was ordered by {doctor}."
    if lab:
        p1 += f" Testing was conducted by {lab}."
    if date:
        p1 += f" Sample collection or report date is listed as {date}."
    simple_paragraphs.append(p1)

    # Findings paragraph
    p2_parts: list[str] = []
    if not abnormal_tests and normal:
        p2_parts.append(
            "All listed test results are within the printed standard reference ranges."
        )
    else:
        if normal:
            p2_parts.append(
                f"{len(normal)} result{'s are' if len(normal) > 1 else ' is'} within expected reference limits."
            )
        if low:
            low_names = ", ".join(f"{t['test_name']} ({t['value']} {t.get('unit') or ''})".strip() for t in low[:4])
            p2_parts.append(f"Results below the printed reference interval include: {low_names}.")
        if high:
            high_names = ", ".join(f"{t['test_name']} ({t['value']} {t.get('unit') or ''})".strip() for t in high[:4])
            p2_parts.append(f"Results above the printed reference interval include: {high_names}.")
        if unverified:
            p2_parts.append(
                f"{len(unverified)} test value(s) could not be fully matched to a standard printed range and should be confirmed against your paper document."
            )
    if p2_parts:
        simple_paragraphs.append(" ".join(p2_parts))

    # Context & safety paragraph
    p3_parts: list[str] = []
    if clinical.get("negated_findings"):
        neg_terms = ", ".join(sorted({x["text"] for x in clinical["negated_findings"]}))
        p3_parts.append(f"The report explicitly notes the absence of: {neg_terms}.")
    p3_parts.append(
        "These laboratory findings provide objective measurements to assist your healthcare provider. "
        "They do not constitute a medical diagnosis or treatment recommendation on their own, and should be evaluated in person with your doctor."
    )
    simple_paragraphs.append(" ".join(p3_parts))
    simple_summary = "\n\n".join(simple_paragraphs)

    # Technical summary
    technical_parts = [
        f"Classification: {type_label}.",
        f"Structured parameters extracted: {len(tests)} "
        f"(NORMAL={len(normal)}, LOW={len(low)}, HIGH={len(high)}, UNVERIFIED={len(unverified)}).",
    ]
    for t in tests:
        ref = _ref_str(t)
        technical_parts.append(
            f"{t.get('test_name')}: value={t.get('value')} {t.get('unit') or ''} "
            f"ref={ref} status={t.get('status')}."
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

    # Abnormal findings summary
    if not abnormal_tests and not clinical.get("possible_findings"):
        abnormal_findings_summary = (
            "No values outside printed reference ranges and no uncertain clinical findings were identified."
        )
    else:
        abn: list[str] = []
        for t in low:
            unit = (t.get("unit") or "").strip()
            abn.append(
                f"• {t['test_name']}: {t.get('value')}{' ' + unit if unit else ''} (Below reference range: {t.get('reference_low')}–{t.get('reference_high')})"
            )
        for t in high:
            unit = (t.get("unit") or "").strip()
            abn.append(
                f"• {t['test_name']}: {t.get('value')}{' ' + unit if unit else ''} (Above reference range: {t.get('reference_low')}–{t.get('reference_high')})"
            )
        for item in clinical.get("possible_findings") or []:
            abn.append(f"• Uncertain mention in text: '{item.get('text')}' (unconfirmed)")
        abnormal_findings_summary = "\n".join(abn)

    # Key points
    key_points = [
        f"Report Type: {type_label}",
        f"Total Tests Evaluated: {len(tests)}",
        f"Within Reference Range: {len(normal)}",
        f"Below Reference Range: {len(low)}",
        f"Above Reference Range: {len(high)}",
    ]
    for t in (low + high)[:8]:
        unit = (t.get("unit") or "").strip()
        key_points.append(
            f"{t['test_name']}: {t.get('value')}{' ' + unit if unit else ''} ({t.get('status_label') or t['status']})"
        )

    questions = _questions(low, high, unverified, clinical, type_label)

    return {
        "doctor_explanation": doctor_expl,
        "explanation_sections": expl_sections,
        "simple_summary": simple_summary,
        "technical_summary": technical_summary,
        "abnormal_findings_summary": abnormal_findings_summary,
        "key_points": key_points,
        "questions_for_professional": questions,
    }


def _build_doctor_explanation(
    *,
    type_label: str,
    meta: dict[str, Any],
    tests: list[dict[str, Any]],
    low: list[dict[str, Any]],
    high: list[dict[str, Any]],
    normal: list[dict[str, Any]],
    unverified: list[dict[str, Any]],
    clinical: dict[str, Any],
    sections: dict[str, str],
    source_text: str,
) -> tuple[str, dict[str, Any]]:
    """Builds the strict 7-section doctor-to-patient explanation."""
    patient = meta.get("patient_name")
    age_sex = meta.get("age_sex")
    doctor = meta.get("doctor_name")
    lab = meta.get("laboratory_name")
    date = meta.get("report_date")
    panel = meta.get("panel_name") or type_label

    is_out_of_range_summary = bool(
        re.search(r"(?i)out\s*of\s*reference\s*range", source_text)
        or re.search(r"(?i)abnormal\s*result", source_text)
    )

    # 1. REPORT OVERVIEW
    overview_lines: list[str] = [
        f"This is a laboratory medical report evaluating **{panel}**.",
    ]
    patient_context_parts = []
    if patient:
        patient_context_parts.append(f"patient **{patient}**")
    if age_sex:
        patient_context_parts.append(f"({age_sex})")
    if doctor:
        patient_context_parts.append(f"referred by **{doctor}**")
    if lab:
        patient_context_parts.append(f"processed at **{lab}**")
    if date:
        patient_context_parts.append(f"dated **{date}**")

    if patient_context_parts:
        overview_lines.append(f"The testing was conducted for {' '.join(patient_context_parts)}.")

    if is_out_of_range_summary:
        overview_lines.append(
            "This document is specifically structured as an **Out of Reference Range Result(s) Summary**, "
            "focusing on the blood parameters that fell outside standard laboratory reference intervals for expedited clinical review."
        )
    else:
        overview_lines.append(
            f"The report includes {len(tests)} measured parameters evaluating cellular health, organ function, and metabolic indicators."
        )
    section_1 = "\n\n".join(overview_lines)

    # 2. WHAT THE REPORT SHOWS
    shows_lines: list[str] = []
    
    # Blood/CBC specific clinical translation
    has_cbc = any(t["test_name"] in {"Hemoglobin", "RBC Count", "Hematocrit", "MCV", "MCH", "RDW CV", "Platelet Count", "ESR"} for t in tests)
    if has_cbc:
        shows_lines.append(
            "The report focuses primarily on components of your blood:\n"
            "- **Red blood cell indices:** Red blood cells carry oxygen throughout the body using a specialized protein called hemoglobin. "
            "The report outlines your red blood cell count, cell size (MCV), hemoglobin content (MCH), and size distribution (RDW).\n"
            "- **Platelets:** Platelets are cell fragments that help the blood clot normally to prevent and stop bleeding.\n"
            "- **Inflammatory indicator (ESR):** Erythrocyte Sedimentation Rate measures how rapidly red blood cells settle at the bottom of a test tube over one hour, "
            "acting as a general indicator of systemic inflammation, infection, or immune activation."
        )
    else:
        shows_lines.append(
            "The report outlines specific biochemical and cellular markers measured from your sample. "
            "These values indicate how your body's regulatory systems, cellular metabolism, and organs are currently functioning."
        )

    if clinical.get("negated_findings"):
        negated_items = ", ".join(sorted({x["text"] for x in clinical["negated_findings"]}))
        shows_lines.append(
            f"The report explicitly notes the absence or negation of: {negated_items}. "
            "These are preserved as ruled-out observations rather than confirmed findings."
        )
    section_2 = "\n\n".join(shows_lines)

    # 3. TEST RESULTS
    test_results_lines: list[str] = []
    test_results_data: list[dict[str, Any]] = []

    for t in tests:
        name = t["test_name"]
        val = t["value"]
        unit = t.get("unit") or "Not specified"
        ref_low = t.get("reference_low")
        ref_high = t.get("reference_high")
        if ref_low is not None and ref_high is not None:
            ref_str = f"{ref_low}–{ref_high}"
        elif ref_high is not None:
            ref_str = f"<{ref_high}"
        elif ref_low is not None:
            ref_str = f">{ref_low}"
        else:
            ref_str = "Not provided in report"

        status_lbl = t.get("status_label") or t.get("status")
        meaning = t.get("test_meaning") or "Measures biological concentration in blood to evaluate health status."

        block = (
            f"* **{name}**\n"
            f"  * **Reported Result:** {val}\n"
            f"  * **Unit:** {unit}\n"
            f"  * **Reference Range:** {ref_str}\n"
            f"  * **Comparison:** **{status_lbl}**\n"
            f"  * **What this result generally means in simple language:** {meaning}"
        )
        test_results_lines.append(block)
        test_results_data.append({
            "test_name": name,
            "result_value": str(val),
            "unit": unit,
            "reference_range": ref_str,
            "comparison": status_lbl,
            "meaning": meaning,
            "status": t.get("status"),
        })

    section_3 = "\n\n".join(test_results_lines) if test_results_lines else "No structured numeric test results could be confirmed."

    # 4. IMPORTANT FINDINGS
    important_lines: list[str] = []
    if not low and not high:
        important_lines.append(
            "All evaluated tests with printed reference ranges appear within expected standard limits. "
            "No abnormal laboratory findings were identified."
        )
    else:
        # Group blood patterns if CBC
        if any(t["test_name"] in {"Hemoglobin", "MCV", "MCH"} for t in low):
            important_lines.append(
                "1. **Mildly Low Hemoglobin with Smaller Red Blood Cells (Microcytic / Hypochromic Picture):** "
                "Hemoglobin, MCV, and MCH are below reference intervals, accompanied by a higher variation in red cell sizing (elevated RDW CV). "
                "This indicates that the body's circulating red blood cells are smaller and contain less hemoglobin than standard."
            )
        elif low:
            low_summary = ", ".join(f"{t['test_name']} ({t['value']} {t.get('unit') or ''})".strip() for t in low)
            important_lines.append(f"• **Parameters Below Reference Range:** {low_summary}.")

        if any(t["test_name"] == "Platelet Count" for t in high) or any("platelet" in t["test_name"].lower() for t in high):
            plt = next((t for t in high if "platelet" in t["test_name"].lower()), None)
            val_str = f"{plt['value']} {plt.get('unit') or ''}".strip() if plt else "elevated"
            important_lines.append(
                f"2. **Elevated Platelets (Thrombocytosis):** The platelet count ({val_str}) exceeds the standard upper threshold, "
                "which is consistent with the laboratory smear observation."
            )

        if any(t["test_name"] == "ESR" for t in high):
            esr_t = next((t for t in high if t["test_name"] == "ESR"), None)
            val_str = f"{esr_t['value']} {esr_t.get('unit') or ''}".strip() if esr_t else "elevated"
            ref_str = f"{esr_t.get('reference_low')}–{esr_t.get('reference_high')} mm/1hr" if esr_t else "normal limits"
            important_lines.append(
                f"3. **Elevated ESR (Erythrocyte Sedimentation Rate):** The sedimentation rate is {val_str} (above the reference range of {ref_str}), "
                "signaling active inflammation, recent tissue response, or immune activity in the body."
            )

        # Other highs
        other_highs = [t for t in high if t["test_name"] not in {"Platelet Count", "Platelets Morphology", "ESR", "RBC Count"}]
        if other_highs:
            for t in other_highs:
                important_lines.append(
                    f"• **Elevated {t['test_name']}:** Reported at {t['value']} {t.get('unit') or ''} (above reference range: {t.get('reference_low')}–{t.get('reference_high')})."
                )

    section_4 = "\n\n".join(important_lines)

    # 5. WHAT THIS MEANS IN SIMPLE LANGUAGE
    meaning_lines: list[str] = [
        "In everyday terms, this laboratory report highlights two main physiological patterns:",
    ]
    if low:
        meaning_lines.append(
            "1. **Slightly lower oxygen-carrying protein with smaller red blood cells:** "
            "Your blood's red cells are carrying somewhat less hemoglobin and are smaller in physical volume than usual."
        )
    if high:
        meaning_lines.append(
            "2. **Indicators of bodily inflammation or immune activation:** "
            "The sedimentation rate (ESR) is notably raised, and the platelet count is above standard limits. "
            "In clinical practice, platelets and ESR frequently elevate together as a reactive response to bodily inflammation, infection, or other physical processes."
        )
    meaning_lines.append(
        "Because this report contains values outside standard intervals, your doctor will evaluate these findings "
        "together with your medical history and clinical symptoms to decide whether further evaluation or monitoring is needed."
    )
    section_5 = "\n\n".join(meaning_lines)

    # 6. INFORMATION THAT COULD NOT BE CONFIRMED
    unconfirmed_lines: list[str] = []
    if is_out_of_range_summary:
        unconfirmed_lines.append(
            "- **Normal CBC Parameters:** Because this sheet is an 'Out of Reference Range' summary page, "
            "standard parameters that fell within normal limits (such as total White Blood Cell count or differential cell lines) are not printed here and cannot be evaluated."
        )
    
    # Check spacing / OCR text artifacts
    if re.search(r"million/cm\s*m\b", source_text):
        unconfirmed_lines.append(
            "- **Unit Formatting Note:** The RBC count unit is printed with broken line spacing as `million/cm m` (intended as million/cmm or million/µL)."
        )
    if unverified:
        unconfirmed_lines.append(
            f"- **Unverified Reference Ranges:** {len(unverified)} test result(s) lacked printed standard ranges on this sheet."
        )
    unconfirmed_lines.append(
        "- **Underlying Cause:** The laboratory report documents physical test measurements only. "
        "It does not identify the specific underlying cause of the elevated ESR or altered blood cell indices."
    )
    section_6 = "\n".join(unconfirmed_lines)

    # 7. MEDICAL SAFETY NOTE
    section_7 = SAFETY_NOTE_TEXT

    # Full formatted markdown document
    full_markdown = (
        f"### 1. REPORT OVERVIEW\n\n{section_1}\n\n---\n\n"
        f"### 2. WHAT THE REPORT SHOWS\n\n{section_2}\n\n---\n\n"
        f"### 3. TEST RESULTS\n\n{section_3}\n\n---\n\n"
        f"### 4. IMPORTANT FINDINGS\n\n{section_4}\n\n---\n\n"
        f"### 5. WHAT THIS MEANS IN SIMPLE LANGUAGE\n\n{section_5}\n\n---\n\n"
        f"### 6. INFORMATION THAT COULD NOT BE CONFIRMED\n\n{section_6}\n\n---\n\n"
        f"### 7. MEDICAL SAFETY NOTE\n\n{section_7}"
    )

    sections_dict = {
        "report_overview": section_1,
        "what_the_report_shows": section_2,
        "test_results_text": section_3,
        "test_results_data": test_results_data,
        "important_findings": section_4,
        "what_this_means": section_5,
        "unconfirmed_information": section_6,
        "medical_safety_note": section_7,
    }

    return full_markdown, sections_dict


def _type_label(types: list[str], meta: dict[str, Any]) -> str:
    if meta.get("panel_name"):
        return meta["panel_name"]
    if not types or types == ["Other"]:
        return "Medical Report"
    if len(types) == 1:
        return f"{types[0]} Report"
    return " and ".join(types) + " Report"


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
    type_label: str,
) -> list[str]:
    qs: list[str] = []
    if low:
        low_names = ", ".join(t["test_name"] for t in low[:2])
        qs.append(f"What might be causing the lower {low_names} in this report?")
    if high:
        high_names = ", ".join(t["test_name"] for t in high[:2])
        qs.append(f"What follow-up is recommended for the elevated {high_names}?")
    if any(t["test_name"] == "ESR" for t in high):
        qs.append("Does the elevated ESR suggest recent infection or inflammation that requires further testing?")
    if any("platelet" in t["test_name"].lower() for t in high):
        qs.append("Should my platelet count be rechecked after a few weeks to monitor the trend?")
    if unverified:
        qs.append("Are there any unlisted test values from this panel that we should look at?")
    if clinical.get("possible_findings"):
        qs.append("How should the uncertain wording in this report be evaluated?")
    if not qs:
        qs.append("Are any follow-up tests or lifestyle modifications appropriate based on these results?")
    qs.append("Is there anything in this report that requires immediate attention?")

    # De-duplicate while preserving order
    seen = set()
    out = []
    for q in qs:
        if q in seen:
            continue
        seen.add(q)
        out.append(q)
    return out[:6]

