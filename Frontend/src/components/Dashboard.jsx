import React from 'react';
import { LayoutDashboard, FileText, ArrowRight, Activity, Calendar, AlertCircle, CheckCircle, TrendingUp, Plus, Eye, HelpCircle } from 'lucide-react';
import { SAMPLE_REPORTS, SAFE_WORDING } from '../data/mockData';

export default function Dashboard({ setView, onSelectReport }) {
  const latestReport = SAMPLE_REPORTS[0];

  return (
    <div className="space-y-8 pb-12">
      
      {/* Patient Welcome Header */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-teal-900 via-slate-900 to-slate-900 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xl relative overflow-hidden">
        <div className="space-y-2 max-w-xl relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-800/80 text-teal-200 text-xs font-semibold border border-teal-700/60">
            <Activity className="w-3.5 h-3.5 text-teal-400" />
            <span>Patient Portal • Confidential</span>
          </div>
          <h1 className="text-3xl font-extrabold font-heading tracking-tight">
            Welcome back, Alex
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
            You have <span className="text-teal-300 font-bold">{SAMPLE_REPORTS.length} medical lab reports</span> digitized. Your latest summary from <span className="font-semibold">{latestReport.date}</span> is ready for review.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 relative z-10 w-full md:w-auto">
          <button
            onClick={() => setView('upload')}
            className="px-5 py-3 rounded-2xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Upload New Report</span>
          </button>
        </div>
      </div>

      {/* Quick Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Reports</span>
            <FileText className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-3xl font-bold font-heading text-slate-900 dark:text-slate-100">{SAMPLE_REPORTS.length}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Latest: July 2026</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Normal Findings</span>
            <CheckCircle className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-bold font-heading text-slate-900 dark:text-slate-100">12</p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">Within printed lab range</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Outside Printed Range</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-bold font-heading text-amber-600 dark:text-amber-400">2</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Ready for doctor review</p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider">Trends Monitored</span>
            <TrendingUp className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-3xl font-bold font-heading text-slate-900 dark:text-slate-100">3</p>
          <p className="text-[11px] text-sky-600 dark:text-sky-400 font-medium">Biomarkers tracked over time</p>
        </div>

      </div>

      {/* Main Dashboard Layout: Recent Reports & Doctor Prep List */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Recent Reports List (2 Cols) */}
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

          <div className="space-y-4">
            {SAMPLE_REPORTS.map((report) => (
              <div
                key={report.id}
                className="p-6 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500/50 dark:hover:border-teal-500/50 shadow-sm transition-all duration-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300">
                      {report.laboratory}
                    </span>
                    <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {report.date}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {report.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {report.summaryText}
                  </p>

                  <div className="flex items-center gap-4 text-xs pt-1">
                    <span className="text-slate-500 font-medium">{report.totalBiomarkers} Biomarkers</span>
                    {report.abnormalCount > 0 ? (
                      <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {report.abnormalCount} Outside Printed Range
                      </span>
                    ) : (
                      <span className="text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5" /> All Normal
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-700">
                  <button
                    onClick={() => {
                      onSelectReport(report.id);
                      setView('analysis');
                    }}
                    className="w-full sm:w-auto px-4 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 text-teal-700 dark:text-teal-300 text-xs font-semibold border border-teal-200 dark:border-teal-800 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Analysis</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Doctor Visit Prep Cheat Sheet (1 Col) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold font-heading text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-teal-600" />
              <span>Doctor Visit Prep</span>
            </h2>
          </div>

          <div className="p-6 rounded-2xl bg-teal-50/70 dark:bg-slate-800/80 border border-teal-200 dark:border-slate-700/80 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Suggested Questions to Ask Your Doctor
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Based on your July 2026 lab report:
              </p>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              {latestReport.doctorQuestions.map((q, idx) => (
                <li key={idx} className="flex items-start gap-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="w-5 h-5 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{q}</span>
                </li>
              ))}
            </ul>

            <div className="pt-2 text-[11px] text-slate-500 dark:text-slate-400 italic">
              * Remember to bring your original printed laboratory sheet to your appointment.
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
