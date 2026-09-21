import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  ListChecks,
  FlaskConical,
  MessageSquareText,
  Stethoscope,
  Sparkles,
  Copy,
  Check,
  Printer,
} from 'lucide-react';
import {
  analyzeReport,
  applyCorrections,
  getAnalysisStatus,
  getExtractedText,
  getInterpretation,
  getReport,
  interpretReport,
  pollInterpretation,
  pollUntilComplete,
} from '../services/reportService';
import { ApiRequestError } from '../services/api';
import { PROVENANCE_TYPES, SAFETY_DISCLAIMER, SAFE_WORDING } from '../data/mockData';

const TABS = [
  { id: 'doctor', label: "Doctor's Explanation", icon: Stethoscope },
  { id: 'overview', label: 'Overview', icon: Sparkles },
  { id: 'keypoints', label: 'Key Points', icon: ListChecks },
  { id: 'tests', label: 'Test Results', icon: FlaskConical },
  { id: 'simple', label: 'Simple Summary', icon: MessageSquareText },
  { id: 'technical', label: 'Technical Summary', icon: ShieldCheck },
  { id: 'entities', label: 'Clinical Entities', icon: ScanSearch },
  { id: 'ocr', label: 'Original OCR Text', icon: FileText },
];

const NLP_STAGES = [
  'PENDING',
  'CLEANING_TEXT',
  'EXTRACTING_ENTITIES',
  'ANALYZING_VALUES',
  'GENERATING_SUMMARY',
  'VALIDATING_SUMMARY',
  'COMPLETED',
];

export default function ExtractedTextView({ reportId, setView }) {
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [nlpBusy, setNlpBusy] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState(null);
  const [textPayload, setTextPayload] = useState(null);
  const [interpretationPayload, setInterpretationPayload] = useState(null);
  const [analysisStatus, setAnalysisStatus] = useState(null);
  const [tab, setTab] = useState('doctor');
  const [highlight, setHighlight] = useState('');
  const [editTest, setEditTest] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [savingCorrection, setSavingCorrection] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [report, extracted, interpretation, nlpStatus] = await Promise.all([
        getReport(reportId),
        getExtractedText(reportId),
        getInterpretation(reportId).catch(() => null),
        getAnalysisStatus(reportId).catch(() => null),
      ]);
      setMeta(report);
      setTextPayload(extracted);
      setInterpretationPayload(interpretation);
      setAnalysisStatus(nlpStatus);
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

  const interpretation = interpretationPayload?.interpretation;
  const nlpStatus = analysisStatus?.interpretation_status || interpretationPayload?.interpretation_status;
  const nlpTerminal = new Set(['COMPLETED', 'NEEDS_REVIEW', 'FAILED']);
  const nlpRunning = Boolean(nlpStatus) && !nlpTerminal.has(nlpStatus);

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

  const handleRetryNlp = async () => {
    if (!reportId || nlpBusy) return;
    setNlpBusy(true);
    setError('');
    setTab('overview');
    try {
      await interpretReport(reportId);
      const finalStatus = await pollInterpretation(reportId, {
        intervalMs: 800,
        timeoutMs: 180000,
        onProgress: (s) => setAnalysisStatus(s),
      });
      setAnalysisStatus(finalStatus);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : err.message || 'NLP interpretation failed.'
      );
    } finally {
      setNlpBusy(false);
    }
  };

  const handleSaveCorrection = async () => {
    if (!editTest || editValue === '') return;
    setSavingCorrection(true);
    setError('');
    try {
      const value = Number(editValue);
      if (Number.isNaN(value)) throw new Error('Enter a valid number.');
      const updated = await applyCorrections(reportId, {
        corrections: [
          {
            test_name: editTest.test_name,
            value,
            unit: editTest.unit || undefined,
            reference_low: editTest.reference_low ?? undefined,
            reference_high: editTest.reference_high ?? undefined,
            source_text: editTest.source_text || undefined,
          },
        ],
      });
      setInterpretationPayload(updated);
      setEditTest(null);
      setEditValue('');
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : err.message || 'Correction failed.');
    } finally {
      setSavingCorrection(false);
    }
  };

  const showSource = (sourceText) => {
    setHighlight(sourceText || '');
    setTab('ocr');
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-20 flex flex-col items-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
        <p className="text-sm">Loading report analysis…</p>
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
  const conf = interpretationPayload?.overall_confidence ?? analysisStatus?.overall_confidence;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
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
          <span>Report Analysis</span>
        </div>
        <h1 className="text-3xl font-extrabold font-heading text-slate-900 dark:text-slate-100">
          {interpretation?.document_overview?.title || meta?.title || meta?.original_filename || 'Medical Report'}
        </h1>
        <p className="text-xs text-slate-500">
          {meta?.original_filename} · {meta?.file_type?.toUpperCase()} ·{' '}
          {meta?.file_size ? `${(meta.file_size / 1024).toFixed(1)} KB` : ''}
          {` · Engine: ${engineLabel}`}
          {typeof conf === 'number' ? ` · NLP confidence: ${(conf * 100).toFixed(0)}%` : ''}
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* OCR status strip */}
      <StatusBanner
        isFailed={isFailed}
        isNeedsReview={isNeedsReview}
        status={status}
        charCount={charCount}
        isScanned={textPayload?.is_scanned}
        errorMessage={textPayload?.error_message || meta?.error_message}
        onRetry={handleRetryOcr}
        retrying={retrying}
      />

      {/* NLP progress */}
      {(nlpBusy || nlpRunning || nlpStatus === 'FAILED') && (
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              NLP Analysis: {nlpStatus || 'PENDING'}
            </p>
            {nlpStatus === 'FAILED' && (
              <button
                type="button"
                onClick={handleRetryNlp}
                disabled={nlpBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-[11px] font-semibold disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry NLP
              </button>
            )}
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-teal-500 transition-all"
              style={{ width: `${analysisStatus?.interpretation_progress || (nlpBusy ? 20 : 0)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            {analysisStatus?.interpretation_message ||
              analysisStatus?.interpretation_error ||
              'Processing medical language…'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {NLP_STAGES.map((s) => (
              <span
                key={s}
                className={`text-[10px] px-2 py-0.5 rounded-full border ${
                  s === nlpStatus
                    ? 'bg-teal-50 border-teal-300 text-teal-800'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                {s.replaceAll('_', ' ')}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold border transition-colors ${
              tab === id
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white dark:bg-slate-800 text-slate-600 border-slate-200 dark:border-slate-700 hover:border-teal-300'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        {tab === 'doctor' && (
          <DoctorExplanationTab
            interpretation={interpretation}
            meta={meta}
            onShowSource={showSource}
          />
        )}
        {tab === 'overview' && (
          <OverviewTab
            interpretation={interpretation}
            nlpStatus={nlpStatus}
            onRetryNlp={handleRetryNlp}
            nlpBusy={nlpBusy}
            hasOcr={!isFailed && charCount > 0}
          />
        )}
        {tab === 'keypoints' && <KeyPointsTab interpretation={interpretation} />}
        {tab === 'tests' && (
          <TestsTab
            interpretation={interpretation}
            onShowSource={showSource}
            onCorrect={(t) => {
              setEditTest(t);
              setEditValue(String(t.value ?? ''));
            }}
          />
        )}
        {tab === 'simple' && (
          <SummaryTab
            title="Simple Explanation"
            badge={PROVENANCE_TYPES.AI_EXPLAINED}
            body={interpretation?.simple_summary}
            abnormal={interpretation?.abnormal_findings_summary}
            questions={interpretation?.questions_for_professional}
          />
        )}
        {tab === 'technical' && (
          <SummaryTab
            title="Technical Summary"
            badge={PROVENANCE_TYPES.AI_EXPLAINED}
            body={interpretation?.technical_summary}
          />
        )}
        {tab === 'entities' && <EntitiesTab interpretation={interpretation} onShowSource={showSource} />}
        {tab === 'ocr' && (
          <OcrTab
            original={textPayload?.extracted_text}
            cleaned={textPayload?.cleaned_text || interpretation?.cleaned_text}
            highlight={highlight}
            badge={PROVENANCE_TYPES.EXTRACTED}
          />
        )}
      </div>

      {editTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold">Correct extracted result</h3>
            <p className="text-xs text-slate-500">
              {editTest.test_name} — mark as user-corrected and re-check the printed range.
            </p>
            <input
              type="number"
              step="any"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
            <p className="text-[11px] text-amber-700">{SAFE_WORDING.VERIFY_ORIGINAL}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="px-3 py-2 text-xs rounded-lg border"
                onClick={() => setEditTest(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingCorrection}
                onClick={handleSaveCorrection}
                className="px-3 py-2 text-xs rounded-lg bg-teal-600 text-white disabled:opacity-60"
              >
                {savingCorrection ? 'Saving…' : 'Save correction'}
              </button>
            </div>
          </div>
        </div>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
        {interpretation?.disclaimer || SAFETY_DISCLAIMER}
      </p>
    </div>
  );
}

function StatusBanner({ isFailed, isNeedsReview, status, charCount, isScanned, errorMessage, onRetry, retrying }) {
  let bannerClass =
    'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200';
  let statusTitle = 'OCR Completed';
  let statusBody = 'Text was extracted from your uploaded document.';

  if (isFailed) {
    bannerClass =
      'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200';
    statusTitle = 'Processing Failed';
    statusBody = errorMessage || 'OCR could not extract text from this document.';
  } else if (isNeedsReview) {
    bannerClass =
      'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200';
    statusTitle = 'Needs Review';
    statusBody = 'Extraction confidence is low. Please verify this text against your original printed report.';
  }

  return (
    <div className={`p-4 rounded-2xl border text-xs flex items-start gap-3 ${bannerClass}`}>
      {isFailed ? <XCircle className="w-4 h-4 shrink-0 mt-0.5" /> : isNeedsReview ? <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
      <div className="flex-1">
        <p className="font-semibold">Status: {statusTitle}</p>
        <p className="mt-1 opacity-90">{statusBody}</p>
        <p className="mt-2 text-[11px] opacity-80">
          {charCount} characters extracted
          {isScanned ? ' · Detected as scanned document' : ' · Digital text layer'}
          {status ? ` · OCR status: ${status}` : ''}
        </p>
        {isFailed && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-[11px] font-semibold"
          >
            {retrying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {retrying ? 'Retrying OCR…' : 'Retry OCR'}
          </button>
        )}
      </div>
    </div>
  );
}

function OverviewTab({ interpretation, nlpStatus, onRetryNlp, nlpBusy, hasOcr }) {
  if (!interpretation) {
    return (
      <div className="p-6 space-y-3 text-sm text-slate-600">
        <p>No NLP interpretation is available yet.</p>
        {hasOcr && (
          <button
            type="button"
            onClick={onRetryNlp}
            disabled={nlpBusy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold disabled:opacity-60"
          >
            {nlpBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Run NLP interpretation
          </button>
        )}
        {nlpStatus && <p className="text-xs text-slate-400">Current status: {nlpStatus}</p>}
      </div>
    );
  }
  const ov = interpretation.document_overview || {};
  const stats = interpretation.stats || {};
  return (
    <div className="p-6 space-y-4">
      <div className="flex flex-wrap gap-2">
        {(interpretation.report_type || []).map((t) => (
          <span key={t} className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 text-[11px] font-semibold border border-teal-200">
            {t}
          </span>
        ))}
      </div>
      <dl className="grid sm:grid-cols-2 gap-3 text-xs">
        <div><dt className="text-slate-400">Laboratory</dt><dd className="font-semibold">{ov.laboratory_name || '—'}</dd></div>
        <div><dt className="text-slate-400">Report date</dt><dd className="font-semibold">{ov.report_date || '—'}</dd></div>
        <div><dt className="text-slate-400">Tests detected</dt><dd className="font-semibold">{stats.total_tests ?? 0}</dd></div>
        <div><dt className="text-slate-400">Outside printed range</dt><dd className="font-semibold">{(stats.below_range || 0) + (stats.above_range || 0)}</dd></div>
      </dl>
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">{interpretation.simple_summary}</p>
      <p className="text-[11px] text-slate-500">{SAFE_WORDING.NON_DIAGNOSTIC_NOTE}</p>
      {(interpretation.warnings || []).length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
          {(interpretation.warnings || []).map((w) => (
            <p key={w}>• {w}</p>
          ))}
        </div>
      )}
    </div>
  );
}

function KeyPointsTab({ interpretation }) {
  const points = interpretation?.key_points || [];
  return (
    <div className="p-6">
      {points.length === 0 ? (
        <p className="text-sm text-slate-500">No key points available yet.</p>
      ) : (
        <ul className="space-y-2">
          {points.map((p) => (
            <li key={p} className="text-sm flex gap-2 text-slate-700 dark:text-slate-200">
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TestsTab({ interpretation, onShowSource, onCorrect }) {
  const tests = interpretation?.tests || [];
  if (!tests.length) {
    return <div className="p-6 text-sm text-slate-500">No structured test results were extracted.</div>;
  }
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-700">
      {tests.map((t) => {
        const outside = t.status === 'LOW' || t.status === 'HIGH';
        return (
          <div key={`${t.test_name}-${t.value}`} className="p-5 space-y-2">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.test_name}</p>
                <p className="text-xs text-slate-500">
                  {t.value} {t.unit || ''}
                  {t.reference_low != null || t.reference_high != null
                    ? ` · Ref: ${t.reference_low ?? '—'}–${t.reference_high ?? '—'}`
                    : ''}
                </p>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-1 rounded-full border ${
                  t.status === 'NORMAL'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : t.status === 'UNVERIFIED'
                    ? 'bg-slate-50 text-slate-600 border-slate-200'
                    : 'bg-amber-50 text-amber-900 border-amber-200'
                }`}
              >
                {t.status}
                {typeof t.confidence === 'number' ? ` · ${(t.confidence * 100).toFixed(0)}%` : ''}
              </span>
            </div>
            <p className="text-xs text-slate-600">{t.simple_explanation}</p>
            {outside && <p className="text-[11px] text-amber-800">{SAFE_WORDING.OUTSIDE_RANGE}</p>}
            {t.user_corrected && (
              <span className={`inline-flex text-[10px] px-2 py-0.5 rounded-full border ${PROVENANCE_TYPES.USER_CORRECTED.badgeBg}`}>
                {PROVENANCE_TYPES.USER_CORRECTED.label}
              </span>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {t.source_text && (
                <button type="button" onClick={() => onShowSource(t.source_text)} className="text-[11px] font-semibold text-teal-700 hover:underline">
                  Highlight in original report
                </button>
              )}
              <button type="button" onClick={() => onCorrect(t)} className="text-[11px] font-semibold text-amber-700 hover:underline">
                Correct extracted result
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SummaryTab({ title, badge, body, abnormal, questions }) {
  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-bold">{title}</h2>
        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${badge.badgeBg}`}>{badge.label}</span>
      </div>
      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
        {body || 'Summary not available yet.'}
      </p>
      {abnormal && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
          <p className="font-semibold mb-1">Abnormal findings summary</p>
          <p>{abnormal}</p>
        </div>
      )}
      {questions?.length > 0 && (
        <div>
          <p className="text-xs font-semibold mb-2">Questions to discuss with a professional</p>
          <ul className="space-y-1.5">
            {questions.map((q) => (
              <li key={q} className="text-xs text-slate-600">• {q}</li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-400 mt-2">{SAFE_WORDING.DISCUSS_DOCTOR}</p>
        </div>
      )}
    </div>
  );
}

function EntitiesTab({ interpretation, onShowSource }) {
  const entities = interpretation?.clinical_entities || {};
  const groups = [
    ['conditions', 'Conditions'],
    ['symptoms', 'Symptoms'],
    ['medications', 'Medications'],
    ['procedures', 'Procedures'],
    ['negated_findings', 'Negated findings'],
    ['possible_findings', 'Possible / uncertain'],
    ['historical_findings', 'Historical'],
  ];
  return (
    <div className="p-6 space-y-4">
      {groups.map(([key, label]) => {
        const items = entities[key] || [];
        return (
          <div key={key}>
            <p className="text-xs font-bold text-slate-800 mb-1.5">{label}</p>
            {items.length === 0 ? (
              <p className="text-[11px] text-slate-400">None detected</p>
            ) : (
              <ul className="space-y-1">
                {items.map((it) => (
                  <li key={`${key}-${it.text}-${it.context}`} className="text-xs flex justify-between gap-2">
                    <span>
                      {it.text} <span className="text-slate-400">({it.context})</span>
                    </span>
                    {it.source_text && (
                      <button type="button" className="text-teal-700 font-semibold" onClick={() => onShowSource(it.source_text)}>
                        Source
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function OcrTab({ original, cleaned, highlight, badge }) {
  const rendered = useMemo(() => {
    const text = original || '(No OCR text.)';
    if (!highlight || !text.toLowerCase().includes(String(highlight).toLowerCase())) {
      return text;
    }
    const idx = text.toLowerCase().indexOf(String(highlight).toLowerCase());
    const before = text.slice(0, idx);
    const mid = text.slice(idx, idx + highlight.length);
    const after = text.slice(idx + highlight.length);
    return (
      <>
        {before}
        <mark className="bg-amber-200 text-slate-900 rounded px-0.5">{mid}</mark>
        {after}
      </>
    );
  }, [original, highlight]);

  return (
    <div className="space-y-4">
      <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-700 flex items-center gap-2">
        <FileText className="w-4 h-4 text-teal-600" />
        <h2 className="text-sm font-bold">Original OCR Text</h2>
        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${badge.badgeBg}`}>{badge.label}</span>
      </div>
      <pre className="px-5 pb-5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-mono max-h-[24rem] overflow-auto">
        {rendered}
      </pre>
      {cleaned && cleaned !== original && (
        <div className="px-5 pb-5">
          <p className="text-xs font-semibold mb-2">Cleaned text (for NLP)</p>
          <pre className="text-xs leading-relaxed text-slate-600 whitespace-pre-wrap font-mono max-h-60 overflow-auto bg-slate-50 dark:bg-slate-900/40 p-3 rounded-xl">
            {cleaned}
          </pre>
        </div>
      )}
    </div>
  );
}

function DoctorExplanationTab({ interpretation, meta, onShowSource }) {
  const [copied, setCopied] = useState(false);
  const expl = interpretation?.doctor_explanation;
  const sections = interpretation?.explanation_sections;
  const ov = interpretation?.document_overview || {};

  const handleCopy = () => {
    if (!expl) return;
    navigator.clipboard.writeText(expl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!expl && !sections) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-slate-500">Doctor-level patient explanation is generating…</p>
      </div>
    );
  }

  const testsData = sections?.test_results_data || interpretation?.tests || [];

  return (
    <div className="p-6 md:p-8 space-y-8">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-teal-100 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              Doctor&apos;s Clinical Report Explanation
            </h2>
            <p className="text-xs text-slate-500">
              Plain-language medical consultation faithful strictly to your extracted report
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
            {copied ? 'Copied to Clipboard' : 'Copy Explanation'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            Print / Save
          </button>
        </div>
      </div>

      {/* Patient & Laboratory Card */}
      {(ov.patient_name || ov.doctor_name || ov.laboratory_name) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs">
          {ov.patient_name && (
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Patient</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {ov.patient_name} {ov.age_sex ? `(${ov.age_sex})` : ''}
              </span>
            </div>
          )}
          {ov.doctor_name && (
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Referred By</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{ov.doctor_name}</span>
            </div>
          )}
          {ov.laboratory_name && (
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Laboratory</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{ov.laboratory_name}</span>
            </div>
          )}
          {ov.report_date && (
            <div>
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Date</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{ov.report_date}</span>
            </div>
          )}
        </div>
      )}

      {/* 1. REPORT OVERVIEW */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs font-bold">1</span>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">1. REPORT OVERVIEW</h3>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
          {sections?.report_overview || 'Report overview is being generated.'}
        </div>
      </section>

      {/* 2. WHAT THE REPORT SHOWS */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs font-bold">2</span>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">2. WHAT THE REPORT SHOWS</h3>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
          {sections?.what_the_report_shows || 'Findings are being translated.'}
        </div>
      </section>

      {/* 3. TEST RESULTS */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs font-bold">3</span>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">3. TEST RESULTS</h3>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {testsData.map((t, idx) => {
            const isLow = t.status === 'LOW';
            const isHigh = t.status === 'HIGH';
            const isNormal = t.status === 'NORMAL';
            const badgeClass = isLow
              ? 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800'
              : isHigh
              ? 'bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800'
              : isNormal
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800'
              : 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

            return (
              <div key={idx} className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 space-y-2">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.test_name}</h4>
                    <p className="text-xs text-slate-500">
                      Result: <strong className="text-slate-800 dark:text-slate-200 font-semibold">{t.result_value || t.value} {t.unit || ''}</strong>
                      {t.reference_range ? ` · Reference Range: ${t.reference_range}` : (t.reference_low != null || t.reference_high != null ? ` · Reference Range: ${t.reference_low ?? '—'}–${t.reference_high ?? '—'}` : '')}
                    </p>
                  </div>
                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${badgeClass}`}>
                    {t.comparison || t.status_label || t.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">What this result generally means in simple language: </span>
                  {t.meaning || t.test_meaning || t.simple_explanation}
                </p>
                {t.source_text && onShowSource && (
                  <button
                    type="button"
                    onClick={() => onShowSource(t.source_text)}
                    className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline pt-1"
                  >
                    Highlight in original report
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. IMPORTANT FINDINGS */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs font-bold">4</span>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">4. IMPORTANT FINDINGS</h3>
        </div>
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs sm:text-sm leading-relaxed text-amber-950 dark:text-amber-200 whitespace-pre-wrap">
          {sections?.important_findings || 'No abnormal findings identified.'}
        </div>
      </section>

      {/* 5. WHAT THIS MEANS IN SIMPLE LANGUAGE */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs font-bold">5</span>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">5. WHAT THIS MEANS IN SIMPLE LANGUAGE</h3>
        </div>
        <div className="p-5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/60 text-xs sm:text-sm leading-relaxed text-teal-950 dark:text-teal-200 whitespace-pre-wrap">
          {sections?.what_this_means || 'Overall explanation being summarized.'}
        </div>
      </section>

      {/* 6. INFORMATION THAT COULD NOT BE CONFIRMED */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center text-xs font-bold">6</span>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-200">6. INFORMATION THAT COULD NOT BE CONFIRMED</h3>
        </div>
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
          {sections?.unconfirmed_information || 'All reported values matched standard parameters.'}
        </div>
      </section>

      {/* 7. MEDICAL SAFETY NOTE */}
      <section className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <h4 className="text-xs font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wide">
            7. MEDICAL SAFETY NOTE
          </h4>
          <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 mt-1 font-medium">
            {sections?.medical_safety_note || 'This explanation is for educational purposes and does not replace advice or diagnosis from a qualified healthcare professional.'}
          </p>
        </div>
      </section>
    </div>
  );
}
