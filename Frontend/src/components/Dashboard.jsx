import React, { useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  Activity,
  Calendar,
  AlertCircle,
  CheckCircle,
  TrendingUp,
  Plus,
  Eye,
  HelpCircle,
  Loader2,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { SAFE_WORDING } from '../data/mockData';
import { deleteReport } from '../services/reportService';
import { ApiRequestError } from '../services/api';

export default function Dashboard({
  setView,
  user,
  apiReports = [],
  sampleReports = [],
  loading = false,
  error = '',
  onRefresh,
  onSelectReport,
  onSelectSample,
}) {
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const firstName = user?.name?.split(' ')[0] || 'there';
  const latestApi = apiReports[0];
  const latestSample = sampleReports[0];

  const handleDelete = async (reportId) => {
    if (!window.confirm('Delete this report and its stored file? This cannot be undone.')) {
      return;
    }
    setDeletingId(reportId);
    setActionError('');
    try {
      await deleteReport(reportId);
      await onRefresh?.();
    } catch (err) {
      setActionError(
        err instanceof ApiRequestError ? err.message : 'Failed to delete report.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="p-8 rounded-3xl bg-gradient-to-r from-teal-900 via-slate-900 to-slate-900 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xl relative overflow-hidden">
        <div className="space-y-2 max-w-xl relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-800/80 text-teal-200 text-xs font-semibold border border-teal-700/60">
            <Activity className="w-3.5 h-3.5 text-teal-400" />
            <span>Patient Portal • Confidential</span>
          </div>
          <h1 className="text-3xl font-extrabold font-heading tracking-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
            You have{' '}
            <span className="text-teal-300 font-bold">
              {apiReports.length} uploaded report{apiReports.length === 1 ? '' : 's'}
            </span>
            {latestApi ? (
              <>
                . Latest: <span className="font-semibold">{latestApi.title}</span> ({latestApi.status})
              </>
            ) : (
              '. Upload a lab PDF or image to start OCR extraction.'
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 relative z-10 w-full md:w-auto">
          <button
            onClick={() => onRefresh?.()}
            className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center justify-center gap-2 border border-white/20"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setView('upload')}
            className="px-5 py-3 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Upload New Report</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Reports</span>
            <FileText className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-3xl font-bold font-heading text-slate-900 dark:text-slate-100">
            {apiReports.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Synced from your account</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Completed</span>
            <CheckCircle className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-bold font-heading text-slate-900 dark:text-slate-100">
            {apiReports.filter((r) => r.apiStatus === 'completed').length}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">OCR finished</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Needs Review</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-bold font-heading text-amber-600 dark:text-amber-400">
            {apiReports.filter((r) => r.apiStatus === 'needs_review').length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Low-confidence extraction</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Demo Samples</span>
            <TrendingUp className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-3xl font-bold font-heading text-slate-900 dark:text-slate-100">
            {sampleReports.length}
          </p>
          <p className="text-[11px] text-sky-600 dark:text-sky-400 font-medium">Local UI demos</p>
        </div>
      </div>

      {(error || actionError) && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError || error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold font-heading text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileText className="w-5 h-5 text-teal-600" />
              <span>Your Uploaded Reports</span>
            </h2>
            <button
              onClick={() => setView('upload')}
              className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1"
            >
              <span>Upload new</span>
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading && (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading your reports…
            </div>
          )}

          {!loading && apiReports.length === 0 && (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
              <LayoutDashboard className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No uploads yet</p>
              <p className="text-xs text-slate-500">{SAFE_WORDING.NON_DIAGNOSTIC_NOTE}</p>
              <button
                onClick={() => setView('upload')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Upload your first report
              </button>
            </div>
          )}

          <div className="space-y-4">
            {apiReports.map((report) => (
              <div
                key={report.id}
                className="p-6 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500/50 shadow-sm transition-all duration-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300">
                      {report.status}
                    </span>
                    <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {report.date}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide text-slate-400">
                      {report.fileType}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {report.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {report.summaryText}
                  </p>
                </div>

                <div className="shrink-0 flex items-center gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-700">
                  <button
                    onClick={() => onSelectReport(report.id)}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 text-teal-700 dark:text-teal-300 text-xs font-semibold border border-teal-200 dark:border-teal-800 flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>
                      {report.apiStatus === 'uploaded' ? 'Analyze' : 'View Text'}
                    </span>
                  </button>
                  <button
                    onClick={() => handleDelete(report.id)}
                    disabled={deletingId === report.id}
                    className="px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                    title="Delete report"
                  >
                    {deletingId === report.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold font-heading text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-teal-600" />
              <span>Demo Samples</span>
            </h2>
          </div>

          <div className="p-6 rounded-2xl bg-teal-50/70 dark:bg-slate-800/80 border border-teal-200 dark:border-slate-700/80 space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Explore the full biomarker UI with sample data (no backend required):
            </p>
            <div className="space-y-2">
              {sampleReports.map((report) => (
                <button
                  key={report.id}
                  onClick={() => onSelectSample(report.id)}
                  className="w-full text-left p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-xs"
                >
                  <p className="font-bold text-slate-900 dark:text-slate-100">{report.title}</p>
                  <p className="text-slate-500 mt-0.5">{report.date}</p>
                </button>
              ))}
            </div>
            {latestSample?.doctorQuestions?.length > 0 && (
              <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300 pt-2">
                {latestSample.doctorQuestions.slice(0, 2).map((q, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700"
                  >
                    <span className="w-5 h-5 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{q}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
