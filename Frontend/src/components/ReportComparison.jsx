import React, { useState } from 'react';
import { GitCompare, Calendar, ArrowRight, ArrowUpRight, ArrowDownRight, Minus, AlertCircle, Info } from 'lucide-react';
import { SAMPLE_REPORTS, SAFETY_DISCLAIMER } from '../data/mockData';

export default function ReportComparison() {
  const [reportAId, setReportAId] = useState('rep-2026-01'); // Earlier
  const [reportBId, setReportBId] = useState('rep-2026-07'); // Later

  const reportA = SAMPLE_REPORTS.find(r => r.id === reportAId) || SAMPLE_REPORTS[1];
  const reportB = SAMPLE_REPORTS.find(r => r.id === reportBId) || SAMPLE_REPORTS[0];

  // Compare overlapping biomarkers
  const comparisons = [
    {
      name: "Fasting Blood Glucose",
      unit: "mg/dL",
      valA: "99",
      valB: "108",
      change: "+9 mg/dL",
      direction: "UP",
      range: "70 - 99 mg/dL",
      note: "Increased slightly from normal to outside printed range. Discuss dietary factors with your physician."
    },
    {
      name: "LDL Cholesterol",
      unit: "mg/dL",
      valA: "122",
      valB: "135",
      change: "+13 mg/dL",
      direction: "UP",
      range: "0 - 99 mg/dL",
      note: "Remains above target range. Trend shows steady increase over 6 months."
    },
    {
      name: "HDL Cholesterol",
      unit: "mg/dL",
      valA: "56",
      valB: "58",
      change: "+2 mg/dL",
      direction: "STABLE",
      range: "> 40 mg/dL",
      note: "Protective HDL cholesterol remains strong and within target range."
    },
    {
      name: "Vitamin D (25-Hydroxy)",
      unit: "ng/mL",
      valA: "34",
      valB: "38",
      change: "+4 ng/mL",
      direction: "UP",
      range: "30 - 100 ng/mL",
      note: "Positive upward trend moving deeper into healthy normal range."
    }
  ];

  return (
    <div className="space-y-8 pb-16">
      
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold">
          <GitCompare className="w-3.5 h-3.5" />
          <span>Multi-Report Timeline Analyzer</span>
        </div>

        <h1 className="text-3xl font-extrabold font-heading text-slate-900 dark:text-slate-100">
          Side-by-Side Lab Report Comparison
        </h1>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
          Compare biomarker shifts across different lab dates to observe progress and prepare for medical consultations.
        </p>
      </div>

      {/* Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
        
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            Baseline Report (Earlier)
          </label>
          <select
            value={reportAId}
            onChange={(e) => setReportAId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
          >
            {SAMPLE_REPORTS.map(r => (
              <option key={r.id} value={r.id}>{r.title} ({r.date})</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
            Comparison Report (Recent)
          </label>
          <select
            value={reportBId}
            onChange={(e) => setReportBId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-none"
          >
            {SAMPLE_REPORTS.map(r => (
              <option key={r.id} value={r.id}>{r.title} ({r.date})</option>
            ))}
          </select>
        </div>

      </div>

      {/* Comparison Grid Matrix */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
        
        <div className="grid grid-cols-12 bg-slate-100 dark:bg-slate-900/80 p-4 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
          <div className="col-span-4">Biomarker</div>
          <div className="col-span-2 text-center">{reportA.date}</div>
          <div className="col-span-2 text-center">{reportB.date}</div>
          <div className="col-span-4">Observed Shift & Plain Language Context</div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
          {comparisons.map((item, idx) => (
            <div key={idx} className="grid grid-cols-12 p-4 text-xs items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
              
              <div className="col-span-4 space-y-0.5">
                <span className="font-bold text-slate-900 dark:text-slate-100 block">{item.name}</span>
                <span className="text-[10px] text-slate-400">Target: {item.range}</span>
              </div>

              <div className="col-span-2 text-center font-bold text-slate-700 dark:text-slate-300">
                {item.valA} <span className="text-[10px] font-normal text-slate-400">{item.unit}</span>
              </div>

              <div className="col-span-2 text-center font-bold text-slate-900 dark:text-slate-100">
                {item.valB} <span className="text-[10px] font-normal text-slate-400">{item.unit}</span>
              </div>

              <div className="col-span-4 space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  {item.direction === 'UP' && (
                    <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded">
                      <ArrowUpRight className="w-3.5 h-3.5" /> {item.change}
                    </span>
                  )}
                  {item.direction === 'STABLE' && (
                    <span className="inline-flex items-center gap-0.5 text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 px-2 py-0.5 rounded">
                      <Minus className="w-3.5 h-3.5" /> Stable
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed font-normal">
                  {item.note}
                </p>
              </div>

            </div>
          ))}
        </div>

      </div>

      {/* Safety Notice */}
      <div className="p-4 rounded-2xl bg-teal-50 dark:bg-slate-800/80 border border-teal-200 dark:border-slate-700 text-center text-xs text-teal-900 dark:text-teal-200 flex items-center justify-center gap-2">
        <Info className="w-4 h-4 text-teal-600 shrink-0" />
        <span>Biomarker fluctuations occur naturally. Always consult your healthcare provider to interpret trends accurately.</span>
      </div>

    </div>
  );
}
