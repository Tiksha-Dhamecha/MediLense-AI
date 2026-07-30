import React, { useState } from 'react';
import { BarChart2, TrendingUp, Calendar, Info, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { HISTORICAL_TRENDS, SAFETY_DISCLAIMER } from '../data/mockData';

export default function HealthTrends() {
  const [selectedMetric, setSelectedMetric] = useState(HISTORICAL_TRENDS[0].metric);

  const activeTrend = HISTORICAL_TRENDS.find(t => t.metric === selectedMetric) || HISTORICAL_TRENDS[0];

  // Calculate max for bar height scaling
  const maxValue = Math.max(...activeTrend.dataPoints.map(d => d.value)) * 1.25;

  return (
    <div className="space-y-8 pb-16">
      
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold">
          <BarChart2 className="w-3.5 h-3.5" />
          <span>Longitudinal Biomarker Tracker</span>
        </div>

        <h1 className="text-3xl font-extrabold font-heading text-slate-900 dark:text-slate-100">
          Health Trends Over Time
        </h1>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
          Track historical values across multiple checkups to visualize long-term wellness patterns.
        </p>
      </div>

      {/* Metric Switcher Pills */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        {HISTORICAL_TRENDS.map((t) => (
          <button
            key={t.metric}
            onClick={() => setSelectedMetric(t.metric)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all shadow-sm ${
              selectedMetric === t.metric
                ? 'bg-teal-600 text-white shadow-teal-600/30'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            {t.metric}
          </button>
        ))}
      </div>

      {/* Chart Display Card */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm space-y-8">
        
        {/* Metric Info Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-4">
          <div>
            <h2 className="text-xl font-bold font-heading text-slate-900 dark:text-slate-100">{activeTrend.metric}</h2>
            <p className="text-xs text-slate-500">Target Range: <span className="font-semibold text-teal-600 dark:text-teal-400">{activeTrend.targetRange}</span></p>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-semibold">
            Unit of Measurement: {activeTrend.unit}
          </div>
        </div>

        {/* Visual Bar Chart Rendering */}
        <div className="space-y-4 pt-4">
          <div className="h-64 flex items-end justify-between gap-4 sm:gap-8 px-4 sm:px-12 pb-6 border-b border-slate-200 dark:border-slate-700 relative">
            
            {/* Background reference lines */}
            <div className="absolute inset-x-0 top-1/3 border-b border-dashed border-slate-200 dark:border-slate-700 text-[10px] text-slate-400 pl-2">
              Printed Limit Threshold
            </div>

            {activeTrend.dataPoints.map((dp, idx) => {
              const heightPercent = Math.min(100, Math.max(15, (dp.value / maxValue) * 100));
              const isAbnormal = dp.status === 'Outside Range';

              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 group relative z-10 h-full justify-end">
                  
                  {/* Tooltip on hover */}
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg absolute -top-8 whitespace-nowrap shadow-md pointer-events-none">
                    {dp.value} {activeTrend.unit} ({dp.status})
                  </div>

                  {/* Bar value label */}
                  <span className={`text-xs font-bold ${isAbnormal ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-slate-200'}`}>
                    {dp.value}
                  </span>

                  {/* Colored Bar */}
                  <div
                    className={`w-full max-w-[48px] rounded-t-xl transition-all duration-500 ${
                      isAbnormal
                        ? 'bg-gradient-to-t from-amber-500 to-amber-400 group-hover:brightness-110'
                        : 'bg-gradient-to-t from-teal-600 to-teal-400 group-hover:brightness-110'
                    }`}
                    style={{ height: `${heightPercent}%` }}
                  />

                  {/* Period label */}
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {dp.period}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-6 text-xs text-slate-500 dark:text-slate-400 pt-2">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-teal-500"></span> Within Normal Range
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-md bg-amber-500"></span> Outside Printed Range
            </span>
          </div>

        </div>

      </div>

      {/* Medical Context Box */}
      <div className="p-6 rounded-3xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <Info className="w-4 h-4 text-teal-600" />
          <span>Patient Guidance Note</span>
        </h4>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
          Trends provide useful historical context for your physician. Single laboratory readings can be influenced by temporary factors such as hydration, stress, recent meals, or time of day.
        </p>
      </div>

    </div>
  );
}
