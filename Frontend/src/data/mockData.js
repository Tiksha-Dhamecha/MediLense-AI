export const SAFETY_DISCLAIMER = "MediLens AI extracts and summarizes information from medical reports. It may make errors and does not replace professional medical advice.";

export const SAFE_WORDING = {
  OUTSIDE_RANGE: "This value is outside the range printed in the report.",
  VERIFY_ORIGINAL: "Please verify this result against the original report.",
  DISCUSS_DOCTOR: "Consider discussing this result with a qualified healthcare professional.",
  NON_DIAGNOSTIC_NOTE: "MediLens AI provides information for discussion with your doctor. It does not provide a diagnosis, prescribe medication, or alter treatments."
};

export const PROVENANCE_TYPES = {
  EXTRACTED: {
    label: "Extracted Report Info",
    badgeBg: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-900/40 dark:text-sky-300 dark:border-sky-700",
    dotColor: "bg-sky-500",
    description: "Exact text digitised directly from your uploaded document."
  },
  AI_EXPLAINED: {
    label: "AI-Generated Explanation",
    badgeBg: "bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-900/40 dark:text-purple-300 dark:border-purple-700",
    dotColor: "bg-purple-500",
    description: "Plain-language context synthesized by MediLens AI for patient clarity."
  },
  USER_CORRECTED: {
    label: "User-Corrected Information",
    badgeBg: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700",
    dotColor: "bg-amber-500",
    description: "Value modified by you to match your original printed lab slip."
  }
};

export const SAMPLE_REPORTS = [
  {
    id: "rep-2026-07",
    title: "Comprehensive Metabolic & Lipid Panel",
    laboratory: "Apex Diagnostics Lab",
    date: "July 24, 2026",
    patientName: "Alex Morgan",
    status: "Completed",
    totalBiomarkers: 14,
    abnormalCount: 2,
    summaryText: "Your metabolic panel overall indicates steady kidney and liver biomarker readings. Two values (Fasting Glucose and LDL Cholesterol) are slightly outside the laboratory reference ranges printed on your sheet.",
    doctorQuestions: [
      "Could my recent diet or fasting hours before the test have influenced my fasting glucose reading?",
      "Are there lifestyle adjustments you recommend to support healthy cholesterol levels over time?",
      "Should we recheck these specific markers during my next routine checkup in 6 months?"
    ],
    biomarkers: [
      {
        id: "bm-1",
        name: "Fasting Blood Glucose",
        category: "Metabolic",
        value: "108",
        unit: "mg/dL",
        referenceRange: "70 - 99",
        isOutsideRange: true,
        source: "EXTRACTED",
        aiExplanation: "Glucose is the main sugar in your blood. It gives your body energy. A reading of 108 mg/dL is slightly higher than the printed reference range of 70 - 99 mg/dL. This can be affected by what you ate the night before or stress.",
        safeWarning: SAFE_WORDING.OUTSIDE_RANGE,
        recommendation: SAFE_WORDING.DISCUSS_DOCTOR,
        history: [
          { date: "Jul 2025", value: 94 },
          { date: "Jan 2026", value: 99 },
          { date: "Jul 2026", value: 108 }
        ]
      },
      {
        id: "bm-2",
        name: "LDL Cholesterol",
        category: "Lipids",
        value: "135",
        unit: "mg/dL",
        referenceRange: "0 - 99",
        isOutsideRange: true,
        source: "EXTRACTED",
        aiExplanation: "LDL is often called 'carrier cholesterol' because it moves lipids through the bloodstream. A value of 135 mg/dL is above the target reference limit printed on this test strip. Diet, hydration, and family history can influence LDL levels.",
        safeWarning: SAFE_WORDING.OUTSIDE_RANGE,
        recommendation: SAFE_WORDING.DISCUSS_DOCTOR,
        history: [
          { date: "Jul 2025", value: 110 },
          { date: "Jan 2026", value: 122 },
          { date: "Jul 2026", value: 135 }
        ]
      },
      {
        id: "bm-3",
        name: "HDL Cholesterol",
        category: "Lipids",
        value: "58",
        unit: "mg/dL",
        referenceRange: "> 40",
        isOutsideRange: false,
        source: "EXTRACTED",
        aiExplanation: "HDL is known as protective cholesterol. Your level of 58 mg/dL falls comfortably within the healthy range printed on your lab slip.",
        safeWarning: null,
        recommendation: "Maintain your regular healthy physical activity routine.",
        history: [
          { date: "Jul 2025", value: 55 },
          { date: "Jan 2026", value: 56 },
          { date: "Jul 2026", value: 58 }
        ]
      },
      {
        id: "bm-4",
        name: "Hemoglobin A1c",
        category: "Metabolic",
        value: "5.4",
        unit: "%",
        referenceRange: "< 5.7",
        isOutsideRange: false,
        source: "EXTRACTED",
        aiExplanation: "HbA1c shows average blood sugar over the last 2 to 3 months. Your reading of 5.4% is within the normal printed reference range.",
        safeWarning: null,
        recommendation: "Continue balanced meals.",
        history: [
          { date: "Jul 2025", value: 5.3 },
          { date: "Jan 2026", value: 5.4 },
          { date: "Jul 2026", value: 5.4 }
        ]
      },
      {
        id: "bm-5",
        name: "Serum Creatinine",
        category: "Kidney Function",
        value: "0.9",
        unit: "mg/dL",
        referenceRange: "0.6 - 1.2",
        isOutsideRange: false,
        source: "EXTRACTED",
        aiExplanation: "Creatinine is a natural waste product cleared by healthy kidneys. Your value of 0.9 mg/dL is within normal limits.",
        safeWarning: null,
        recommendation: "Maintain normal fluid hydration.",
        history: [
          { date: "Jul 2025", value: 0.8 },
          { date: "Jan 2026", value: 0.9 },
          { date: "Jul 2026", value: 0.9 }
        ]
      },
      {
        id: "bm-6",
        name: "Vitamin D (25-Hydroxy)",
        category: "Vitamins",
        value: "38",
        unit: "ng/mL",
        referenceRange: "30 - 100",
        isOutsideRange: false,
        source: "EXTRACTED",
        aiExplanation: "Vitamin D supports bone strength and immune function. Your level of 38 ng/mL is within the normal printed range.",
        safeWarning: null,
        recommendation: "Sun exposure or diet is maintaining steady levels.",
        history: [
          { date: "Jul 2025", value: 28 },
          { date: "Jan 2026", value: 34 },
          { date: "Jul 2026", value: 38 }
        ]
      }
    ]
  },
  {
    id: "rep-2026-01",
    title: "Routine Blood & Thyroid Check",
    laboratory: "MetroCare Clinical Lab",
    date: "January 15, 2026",
    patientName: "Alex Morgan",
    status: "Completed",
    totalBiomarkers: 10,
    abnormalCount: 1,
    summaryText: "Your mid-year wellness lab shows stable red and white blood cell counts. Thyroid Stimulating Hormone (TSH) was normal.",
    doctorQuestions: [
      "How often should Vitamin D be monitored given the steady improvement?"
    ],
    biomarkers: [
      {
        id: "bm-101",
        name: "TSH (Thyroid Stimulating Hormone)",
        category: "Thyroid",
        value: "2.1",
        unit: "mIU/L",
        referenceRange: "0.4 - 4.0",
        isOutsideRange: false,
        source: "EXTRACTED",
        aiExplanation: "TSH reflects how your pituitary gland signals your thyroid. 2.1 mIU/L is well within normal limits.",
        safeWarning: null,
        recommendation: null,
        history: [
          { date: "Jan 2025", value: 2.3 },
          { date: "Jan 2026", value: 2.1 }
        ]
      }
    ]
  }
];

export const HISTORICAL_TRENDS = [
  {
    metric: "Fasting Blood Glucose",
    unit: "mg/dL",
    targetRange: "70 - 99 mg/dL",
    dataPoints: [
      { period: "Jul 2024", value: 92, status: "Normal" },
      { period: "Jan 2025", value: 95, status: "Normal" },
      { period: "Jul 2025", value: 94, status: "Normal" },
      { period: "Jan 2026", value: 99, status: "Normal" },
      { period: "Jul 2026", value: 108, status: "Outside Range" }
    ]
  },
  {
    metric: "LDL Cholesterol",
    unit: "mg/dL",
    targetRange: "< 100 mg/dL",
    dataPoints: [
      { period: "Jul 2024", value: 105, status: "Outside Range" },
      { period: "Jan 2025", value: 112, status: "Outside Range" },
      { period: "Jul 2025", value: 110, status: "Outside Range" },
      { period: "Jan 2026", value: 122, status: "Outside Range" },
      { period: "Jul 2026", value: 135, status: "Outside Range" }
    ]
  },
  {
    metric: "Vitamin D (25-Hydroxy)",
    unit: "ng/mL",
    targetRange: "30 - 100 ng/mL",
    dataPoints: [
      { period: "Jul 2024", value: 22, status: "Outside Range" },
      { period: "Jan 2025", value: 26, status: "Outside Range" },
      { period: "Jul 2025", value: 28, status: "Outside Range" },
      { period: "Jan 2026", value: 34, status: "Normal" },
      { period: "Jul 2026", value: 38, status: "Normal" }
    ]
  }
];

export const PROCESSING_STEPS = [
  { step: 1, title: "Scanning Document", desc: "Checking file format, layout structure, and document readability." },
  { step: 2, title: "Extracting Lab Data", desc: "Digitizing test names, result values, and laboratory reference ranges." },
  { step: 3, title: "Verifying Ranges", desc: "Comparing values strictly against printed ranges on your report sheet." },
  { step: 4, title: "Synthesizing Insights", desc: "Formulating clear, patient-friendly explanations without medical jargon." }
];
