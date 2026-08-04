import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Sparkles,
  Loader2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { PROCESSING_STEPS } from '../data/mockData';

/**
 * Shows processing progress. When `liveStatus` is provided (API poll),
 * it drives the progress bar; otherwise falls back to timed demo steps.
 */
export default function AIProcessingStage({
  fileName,
  onComplete,
  onError,
  liveStatus,
  errorMessage,
}) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const isLive = Boolean(liveStatus);

  useEffect(() => {
    if (isLive) return undefined;

    const timer = setInterval(() => {
      setCurrentStepIndex((prev) => {
        if (prev < PROCESSING_STEPS.length - 1) {
          return prev + 1;
        }
        clearInterval(timer);
        setTimeout(() => onComplete?.(), 1200);
        return prev;
      });
    }, 1200);

    return () => clearInterval(timer);
  }, [isLive, onComplete]);

  useEffect(() => {
    if (!isLive || !liveStatus) return;
    const pct = liveStatus.progress_percent ?? 0;
    const idx = Math.min(
      PROCESSING_STEPS.length - 1,
      Math.floor((pct / 100) * PROCESSING_STEPS.length)
    );
    setCurrentStepIndex(Math.max(0, idx));

    if (['completed', 'needs_review'].includes(liveStatus.status)) {
      const t = setTimeout(() => onComplete?.(liveStatus), 600);
      return () => clearTimeout(t);
    }
    if (liveStatus.status === 'failed') {
      onError?.(liveStatus.error_message || 'Processing failed');
      const t = setTimeout(() => onComplete?.(liveStatus), 900);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [isLive, liveStatus, onComplete, onError]);

  const progressPercent = isLive
    ? Math.min(100, liveStatus?.progress_percent ?? 0)
    : Math.round(((currentStepIndex + 1) / PROCESSING_STEPS.length) * 100);

  return (
    <div className="max-w-3xl mx-auto py-12 px-4 space-y-8">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5 animate-spin text-teal-600" />
          <span>{isLive ? 'OCR Extraction Engine Active' : 'AI Extraction Engine Active'}</span>
        </div>

        <h1 className="text-3xl font-extrabold font-heading text-slate-900 dark:text-slate-100">
          Analyzing &quot;{fileName || 'Uploaded_Medical_Report.pdf'}&quot;
        </h1>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
          {isLive
            ? liveStatus?.progress_message ||
              'Extracting text from your laboratory document. Please hold on a moment.'
            : 'MediLens AI is converting your laboratory values into clear, plain-language patient insights. Please hold on a moment.'}
        </p>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Processing failed</p>
            <p className="text-xs mt-1">{errorMessage}</p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 border border-slate-200 dark:border-slate-700 shadow-lg space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>
              {isLive
                ? `Status: ${liveStatus?.status || 'processing'}`
                : `Stage ${currentStepIndex + 1} of ${PROCESSING_STEPS.length}`}
            </span>
            <span className="text-teal-600 dark:text-teal-400">{progressPercent}%</span>
          </div>

          <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-700">
          {PROCESSING_STEPS.map((step, idx) => {
            const isFinished = idx < currentStepIndex;
            const isCurrent = idx === currentStepIndex && !errorMessage;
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

                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-teal-600" />
                    {step.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {isLive && (
          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-2">
            <FileText className="w-3.5 h-3.5" />
            <span>Live progress synced from MediLens backend OCR pipeline.</span>
          </div>
        )}
      </div>
    </div>
  );
}
