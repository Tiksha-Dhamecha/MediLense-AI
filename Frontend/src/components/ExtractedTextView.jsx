import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ScanSearch,
  ShieldCheck,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { analyzeReport, getExtractedText, getReport, pollUntilComplete } from '../services/reportService';
import { ApiRequestError } from '../services/api';
import { SAFETY_DISCLAIMER } from '../data/mockData';

export default function ExtractedTextView({ reportId, setView }) {
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState(null);
  const [textPayload, setTextPayload] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [report, extracted] = await Promise.all([
        getReport(reportId),
        getExtractedText(reportId),
      ]);
      setMeta(report);
      setTextPayload(extracted);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Unable to load extracted text.'
      );
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!reportId) return;
      await load();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [reportId, load]);

  const handleRetryOcr = async () => {
    if (!reportId || retrying) return;
    setRetrying(true);
    setError('');
    try {
      await analyzeReport(reportId);
      await pollUntilComplete(reportId, { intervalMs: 1000, timeoutMs: 180000 });
      await load();
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : err.message || 'Retry OCR failed.'
      );
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-20 flex flex-col items-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
        <p className="text-sm">Loading extracted report text…</p>
      </div>
    );
  }

  if (error && !textPayload) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 py-12">
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-800 text-sm flex gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          onClick={() => setView('dashboard')}
          className="text-xs font-semibold text-teal-600 flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to dashboard
        </button>
      </div>
    );
  }

  const status = textPayload?.status || meta?.status;
  const charCount = textPayload?.character_count ?? 0;
  const isFailed = status === 'failed' || (charCount === 0 && status !== 'completed');
  const isNeedsReview = status === 'needs_review' && charCount > 0;
  const engineLabel = textPayload?.ocr_engine || meta?.ocr_engine || '—';

  let bannerClass =
    'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200';
  let statusTitle = 'Completed';
  let statusBody =
    'Text was extracted from your uploaded document. Biomarker NLP analysis will be added in a later phase.';

  if (isFailed) {
    bannerClass =
      'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200';
    statusTitle = 'Processing Failed';
    statusBody =
      textPayload?.error_message ||
      meta?.error_message ||
      'OCR could not extract text from this document. You can retry OCR or re-upload a clearer file.';
  } else if (isNeedsReview) {
    bannerClass =
      'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200';
    statusTitle = 'Needs Review';
    statusBody =
      'Extraction confidence is low. Please verify this text against your original printed report.';
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <button
          onClick={() => setView('dashboard')}
          className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to dashboard
        </button>
        <span className="text-[11px] text-slate-500 flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          Owner-only secure access
        </span>
      </div>

      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold">
          <ScanSearch className="w-3.5 h-3.5" />
          <span>OCR Extraction Result</span>
        </div>
        <h1 className="text-3xl font-extrabold font-heading text-slate-900 dark:text-slate-100">
          {meta?.title || meta?.original_filename || 'Medical Report'}
        </h1>
        <p className="text-xs text-slate-500">
          {meta?.original_filename} · {meta?.file_type?.toUpperCase()} ·{' '}
          {meta?.file_size ? `${(meta.file_size / 1024).toFixed(1)} KB` : ''}
          {` · Engine: ${engineLabel}`}
          {textPayload?.page_count ? ` · ${textPayload.page_count} page(s)` : ''}
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className={`p-4 rounded-2xl border text-xs flex items-start gap-3 ${bannerClass}`}>
        {isFailed ? (
          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
        ) : isNeedsReview ? (
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        )}
        <div className="flex-1">
          <p className="font-semibold">Status: {statusTitle}</p>
          <p className="mt-1 opacity-90">{statusBody}</p>
          <p className="mt-2 text-[11px] opacity-80">
            {charCount} characters extracted
            {textPayload?.is_scanned ? ' · Detected as scanned document' : ' · Digital text layer'}
          </p>
          {isFailed && (
            <button
              type="button"
              onClick={handleRetryOcr}
              disabled={retrying}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-[11px] font-semibold"
            >
              {retrying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              {retrying ? 'Retrying OCR…' : 'Retry OCR'}
            </button>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
          <FileText className="w-4 h-4 text-teal-600" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Extracted Text</h2>
        </div>
        <pre className="p-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-mono max-h-[28rem] overflow-auto bg-slate-50/80 dark:bg-slate-900/40">
          {textPayload?.extracted_text?.trim() ||
            (isFailed
              ? '(Processing failed — no text was extracted.)'
              : '(No text could be extracted from this document.)')}
        </pre>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">{SAFETY_DISCLAIMER}</p>
    </div>
  );
}
