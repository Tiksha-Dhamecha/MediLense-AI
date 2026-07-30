import React, { useEffect, useState } from 'react';
import { Activity, CheckCircle2, ShieldCheck, Sparkles, Loader2, ArrowRight } from 'lucide-react';
import { PROCESSING_STEPS } from '../data/mockData';

export default function AIProcessingStage({ fileName, onComplete }) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentStepIndex((prev) => {
        if (prev < PROCESSING_STEPS.length - 1) {
          return prev + 1;
        } else {
          clearInterval(timer);
          setTimeout(() => {
            onComplete();
          }, 1200);
          return prev;
        }
      });
    }, 1200);

    return () => clearInterval(timer);
  }, [onComplete]);

  const progressPercent = Math.round(((currentStepIndex + 1) / PROCESSING_STEPS.length) * 100);

  return (
    <div className="max-w-3xl mx-auto py-12 px-4 space-y-8">
      
      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5 animate-spin text-teal-600" />
          <span>AI Extraction Engine Active</span>
        </div>

        <h1 className="text-3xl font-extrabold font-heading text-slate-900 dark:text-slate-100">
          Analyzing "{fileName || 'Uploaded_Medical_Report.pdf'}"
        </h1>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
          MediLens AI is converting your laboratory values into clear, plain-language patient insights. Please hold on a moment.
        </p>
      </div>

      {/* Progress Card */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 border border-slate-200 dark:border-slate-700 shadow-lg space-y-6">
        
        {/* Animated Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>Stage {currentStepIndex + 1} of {PROCESSING_STEPS.length}</span>
            <span className="text-teal-600 dark:text-teal-400">{progressPercent}%</span>
          </div>

          <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Steps List */}
        <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-700">
          {PROCESSING_STEPS.map((step, idx) => {
            const isFinished = idx < currentStepIndex;
            const isCurrent = idx === currentStepIndex;
            const isPending = idx > currentStepIndex;

            return (
              <div
                key={step.step}
                className={`p-4 rounded-2xl border transition-all duration-300 flex items-start gap-4 ${
                  isCurrent
                    ? 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-300 dark:border-teal-700 shadow-sm'
                    : isFinished
                    ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-500'
                    : 'bg-white dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 text-slate-400 opacity-60'
                }`}
              >
                <div className="shrink-0 mt-0.5">
                  {isFinished && (
                    <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  )}
                  {isCurrent && (
                    <div className="w-6 h-6 rounded-full bg-teal-600 text-white flex items-center justify-center">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  )}
                  {isPending && (
                    <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-500 flex items-center justify-center text-xs font-bold">
                      {step.step}
                    </div>
                  )}
                </div>

                <div className="space-y-0.5">
                  <h4 className={`text-xs font-bold ${isCurrent ? 'text-teal-950 dark:text-teal-100' : 'text-slate-800 dark:text-slate-200'}`}>
                    {step.title}
                  </h4>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {step.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Safety Note */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-600" />
          <span>Strict non-diagnostic verification rule applied automatically.</span>
        </div>

      </div>

    </div>
  );
}
