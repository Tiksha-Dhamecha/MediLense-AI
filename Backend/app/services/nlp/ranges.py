"""Deterministic reference-range comparison and biomarker explanations."""

from __future__ import annotations

import re
from typing import Any

SAFE_LOW = "This result is below the reference range printed in the report."
SAFE_HIGH = "This result is above the reference range printed in the report."
SAFE_NORMAL = "This result is within the reference range printed in the report."
SAFE_UNVERIFIED = (
    "This value could not be fully verified against a printed reference range. "
    "Please verify against the original report."
)

TEST_DESCRIPTIONS: dict[str, str] = {
    "Hemoglobin": "Hemoglobin is the iron-containing protein inside red blood cells responsible for carrying oxygen from the lungs to the rest of the body.",
    "RBC Count": "Red Blood Cells (erythrocytes) carry oxygen from your lungs to tissues throughout your body and remove carbon dioxide.",
    "Hematocrit": "Hematocrit measures the percentage of total blood volume made up of red blood cells.",
    "MCV": "MCV (Mean Corpuscular Volume) measures the average physical size of your individual red blood cells.",
    "MCH": "MCH (Mean Corpuscular Hemoglobin) reflects the average amount of hemoglobin contained within each red blood cell.",
    "MCHC": "MCHC reflects the average concentration of hemoglobin packed inside a given volume of red blood cells.",
    "RDW CV": "RDW (Red Cell Distribution Width) measures how much your individual red blood cells vary in size.",
    "RDW SD": "RDW-SD measures the spread of red blood cell sizes across the blood sample.",
    "Platelet Count": "Platelets are essential cell fragments that cluster together to help blood clot and prevent bleeding.",
    "Platelets Morphology": "A microscopic evaluation of the physical appearance, quantity, and distribution of platelets on a blood smear.",
    "ESR": "Erythrocyte Sedimentation Rate measures how quickly red blood cells settle in a tube over one hour, serving as an indicator of inflammation or immune activity.",
    "WBC Count": "White blood cells are the body's primary immune cells responsible for defending against infections and inflammation.",
    "Neutrophils": "The most abundant white blood cells, serving as the first line of defense against acute bacterial infections.",
    "Lymphocytes": "Immune cells vital for producing antibodies and fighting viral infections.",
    "Monocytes": "White blood cells that help engulf bacteria and clear dead tissue.",
    "Eosinophils": "White blood cells that typically respond to allergic reactions and parasitic infections.",
    "Basophils": "White blood cells involved in early inflammatory and allergic responses.",
    "Glucose": "Blood sugar providing essential energy to body cells, regulated by insulin.",
    "Fasting Blood Glucose": "Blood sugar level measured after an overnight fast to evaluate glucose metabolism.",
    "Random Blood Sugar": "Blood glucose measured at any time to evaluate active sugar levels.",
    "Postprandial Blood Sugar": "Blood glucose measured after a meal to evaluate how effectively the body handles sugar.",
    "HbA1c": "Reflects your average blood glucose levels over the preceding 2 to 3 months.",
    "Creatinine": "A waste product from normal muscle breakdown filtered by the kidneys, used to check kidney function.",
    "Urea": "A nitrogen waste product formed when the body breaks down protein, cleared by the kidneys.",
    "BUN": "Blood Urea Nitrogen measures the amount of nitrogen in the blood from urea, reflecting kidney and hydration status.",
    "Uric Acid": "A byproduct of purine metabolism; elevated levels can lead to crystal deposits in joints.",
    "SGPT (ALT)": "An enzyme found predominantly in liver cells, released when liver cells experience stress or irritation.",
    "SGOT (AST)": "An enzyme found in liver, heart, and muscle cells that enters circulation during cellular injury.",
    "Total Bilirubin": "A yellow-orange pigment created during the normal breakdown of red blood cells, processed by the liver.",
    "Direct Bilirubin": "Conjugated bilirubin processed by the liver ready to be excreted in bile.",
    "Indirect Bilirubin": "Unconjugated bilirubin traveling in the bloodstream to the liver.",
    "Alkaline Phosphatase": "An enzyme linked to the liver's bile ducts and bone remodeling.",
    "Albumin": "The primary protein made by the liver, keeping fluid from leaking out of blood vessels into tissues.",
    "Total Protein": "The combined measurement of albumin and globulin proteins circulating in your blood.",
    "Total Cholesterol": "The overall measurement of cholesterol compounds circulating in your blood.",
    "LDL Cholesterol": "Low-density lipoprotein ('bad cholesterol') that can contribute to plaque accumulation in arteries.",
    "HDL Cholesterol": "High-density lipoprotein ('good cholesterol') that helps transport excess cholesterol to the liver for clearance.",
    "Triglycerides": "The primary storage form of fats in the body, utilized between meals for energy.",
    "VLDL Cholesterol": "Very low-density lipoprotein that carries triglycerides through the bloodstream.",
    "TSH": "Thyroid Stimulating Hormone produced by the pituitary gland to regulate thyroid hormone production.",
    "Free T3": "The active form of triiodothyronine hormone regulating your metabolic rate.",
    "Free T4": "The active form of thyroxine hormone that influences body metabolism and energy.",
}


def evaluate_test_status(
    test: dict[str, Any],
    *,
    default_confidence: float | None = None,
) -> dict[str, Any]:
    value = test.get("value")
    low = test.get("reference_low")
    high = test.get("reference_high")
    unit = test.get("unit")
    name = test.get("test_name") or "Test"

    conf = float(default_confidence) if default_confidence is not None else 0.9
    if unit is None:
        conf = min(conf, 0.75)
    if low is None and high is None:
        conf = min(conf, 0.65)

    status = "UNVERIFIED"
    explanation = SAFE_UNVERIFIED
    status_label = "Unverified against printed range"

    # Qualitative finding check
    if isinstance(value, str) and not re.match(r"^\d+(?:[.,]\d+)?$", value.strip()):
        status = "OBSERVATION"
        val_lower = value.lower()
        if any(w in val_lower for w in ("increased", "elevated", "high", "abnormal", "positive", "present")):
            status = "HIGH"
            status_label = "Increased on examination"
            explanation = f"Microscopic evaluation noted: {value}."
        elif any(w in val_lower for w in ("decreased", "low", "reduced")):
            status = "LOW"
            status_label = "Decreased on examination"
            explanation = f"Microscopic evaluation noted: {value}."
        elif any(w in val_lower for w in ("normal", "adequate", "negative", "nil")):
            status = "NORMAL"
            status_label = "Normal on examination"
            explanation = f"Microscopic evaluation noted: {value}."
        else:
            status_label = "Qualitative observation"
            explanation = f"Observation: {value}."
        conf = max(conf, 0.85)

    elif isinstance(value, (int, float)):
        if low is not None and high is not None:
            if value < low:
                status = "LOW"
                status_label = "Below reference range"
                explanation = SAFE_LOW
            elif value > high:
                status = "HIGH"
                status_label = "Above reference range"
                explanation = SAFE_HIGH
            else:
                status = "NORMAL"
                status_label = "Within reference range"
                explanation = SAFE_NORMAL
            conf = max(conf, 0.90)
        elif high is not None and low is None:
            if value > high:
                status = "HIGH"
                status_label = "Above reference range"
                explanation = SAFE_HIGH
            else:
                status = "NORMAL"
                status_label = "Within reference range"
                explanation = SAFE_NORMAL
            conf = max(conf, 0.85)
        elif low is not None and high is None:
            if value < low:
                status = "LOW"
                status_label = "Below reference range"
                explanation = SAFE_LOW
            else:
                status = "NORMAL"
                status_label = "Within reference range"
                explanation = SAFE_NORMAL
            conf = max(conf, 0.85)

    test_meaning = TEST_DESCRIPTIONS.get(
        name,
        f"Measures the level or concentration of {name} in the body to evaluate organ function and overall health."
    )

    out = {
        "test_name": name,
        "value": value,
        "unit": unit,
        "reference_low": low,
        "reference_high": high,
        "status": status,
        "status_label": status_label,
        "confidence": round(conf, 3),
        "simple_explanation": explanation,
        "test_meaning": test_meaning,
        "source_text": test.get("source_text") or test.get("raw_line"),
        "verified": status != "UNVERIFIED",
    }
    return out
