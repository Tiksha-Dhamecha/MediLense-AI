import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Edit3, Shield, Info, HelpCircle, Filter, Search, Calendar, FileText, ArrowLeft, RefreshCw } from 'lucide-react';
import { PROVENANCE_TYPES, SAFE_WORDING, SAFETY_DISCLAIMER } from '../data/mockData';

export default function AnalysisResults({ report, setView, onUpdateBiomarker }) {
  const [filter, setFilter] = useState('ALL'); // ALL, ABNORMAL, NORMAL
  const [searchQuery, setSearchQuery] = useState('');
  const [editingBiomarker, setEditingBiomarker] = useState(null);
  const [newValue, setNewValue] = useState('');
  const [showEditSuccess, setShowEditSuccess] = useState(false);

  if (!report) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-slate-500">No report selected.</p>
        <button onClick={() => setView('upload')} className="px-4 py-2 bg-teal-600 text-white text-xs font-bold rounded-xl">
          Upload a Report
        </button>
      </div>
    );
  }

  const filteredBiomarkers = report.biomarkers.filter((bm) => {
    const matchesSearch = bm.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          bm.category.toLowerCase().includes(searchQuery.toLowerCase());
    if (filter === 'ABNORMAL') return matchesSearch && bm.isOutsideRange;
    if (filter === 'NORMAL') return matchesSearch && !bm.isOutsideRange;
    return matchesSearch;
  });

  const handleOpenEdit = (bm) => {
    setEditingBiomarker(bm);
    setNewValue(bm.value);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingBiomarker) return;

    onUpdateBiomarker(report.id, editingBiomarker.id, newValue);
    setEditingBiomarker(null);
    setShowEditSuccess(true);
    setTimeout(() => setShowEditSuccess(false), 3000);
  };

  return (
    <div className="space-y-8 pb-16">
      
      {/* Top Navigation & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <button
          onClick={() => setView('dashboard')}
          className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-teal-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Patient Dashboard</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {report.date}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300">
            {report.laboratory}
          </span>
        </div>
      </div>

      {/* Report Header Overview Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-teal-900 via-slate-900 to-slate-900 text-white shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-800/80 text-teal-200 text-xs font-semibold border border-teal-700/60 mb-2">
              <FileText className="w-3.5 h-3.5 text-teal-300" />
              <span>Patient Lab Report Clarification</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-heading">{report.title}</h1>
            <p className="text-xs text-slate-300 mt-1">Patient: {report.patientName}</p>
          </div>

          <div className="flex items-center gap-3 bg-slate-800/80 p-3 rounded-2xl border border-slate-700">
            <div className="text-center px-3">
              <span className="block text-2xl font-bold font-heading text-teal-300">{report.totalBiomarkers}</span>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Biomarkers</span>
            </div>
            <div className="w-px h-8 bg-slate-700"></div>
            <div className="text-center px-3">
              <span className="block text-2xl font-bold font-heading text-amber-400">{report.abnormalCount}</span>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Outside Range</span>
            </div>
          </div>
        </div>

        {/* Executive Plain Language Summary */}
        <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700 text-xs text-slate-200 leading-relaxed">
          <p className="font-bold text-teal-300 mb-1">Executive Summary:</p>
          <p>{report.summaryText}</p>
        </div>
      </div>

      {/* Edit Success Notification Toast */}
      {showEditSuccess && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-3 shadow-md animate-fadeIn">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Value updated successfully. Provenance badge changed to <strong>“User-Corrected Information”</strong>.</span>
          </div>
          <span className="text-[10px] bg-amber-200 dark:bg-amber-800 px-2 py-0.5 rounded font-bold">Updated</span>
        </div>
      )}

      {/* Data Provenance Attribution Legend Banner */}
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <Info className="w-4 h-4 text-teal-600" />
          <span>Source & Attribution Transparency Key</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {Object.entries(PROVENANCE_TYPES).map(([key, item]) => (
            <div key={key} className="flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <span className={`w-2.5 h-2.5 rounded-full ${item.dotColor} shrink-0`}></span>
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200 block">{item.label}</span>
                <span className="text-[10px] text-slate-500">{item.description}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search biomarker name..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-teal-500 focus:outline-none"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 w-full sm:w-auto overflow-x-auto">
          <button
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filter === 'ALL'
                ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            All ({report.biomarkers.length})
          </button>

          <button
            onClick={() => setFilter('ABNORMAL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
              filter === 'ABNORMAL'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-950/40'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            Outside Printed Range ({report.abnormalCount})
          </button>

          <button
            onClick={() => setFilter('NORMAL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
              filter === 'NORMAL'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950/40'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Normal Range ({report.biomarkers.length - report.abnormalCount})
          </button>
        </div>

      </div>

      {/* Biomarker List Cards */}
      <div className="space-y-4">
        {filteredBiomarkers.map((bm) => {
          const provenance = PROVENANCE_TYPES[bm.source] || PROVENANCE_TYPES.EXTRACTED;

          return (
            <div
              key={bm.id}
              className={`p-6 rounded-3xl bg-white dark:bg-slate-800 border transition-all shadow-sm space-y-4 ${
                bm.isOutsideRange
                  ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/20 dark:bg-amber-950/10'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              
              {/* Header line of Biomarker */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {bm.category}
                    </span>

                    {/* Source Provenance Tag */}
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${provenance.badgeBg}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${provenance.dotColor}`}></span>
                      {provenance.label}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold font-heading text-slate-900 dark:text-slate-100">
                    {bm.name}
                  </h3>
                </div>

                {/* Edit Button */}
                <button
                  onClick={() => handleOpenEdit(bm)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-600 border border-slate-200 dark:border-slate-700 hover:border-teal-500 flex items-center gap-1.5 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Correct Value</span>
                </button>
              </div>

              {/* Value & Reference Range Box */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
                
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Reported Value</span>
                  <span className={`text-2xl font-extrabold font-heading ${bm.isOutsideRange ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'}`}>
                    {bm.value} <span className="text-xs font-normal text-slate-500">{bm.unit}</span>
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Printed Target Range</span>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {bm.referenceRange} {bm.unit}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Status Flag</span>
                  {bm.isOutsideRange ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Outside Printed Range
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Normal
                    </span>
                  )}
                </div>

              </div>

              {/* AI Generated Plain Language Explanation */}
              <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-900/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-purple-900 dark:text-purple-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                    AI Plain-Language Clarification
                  </span>
                </div>
                <p className="text-xs text-purple-950 dark:text-purple-200 leading-relaxed font-normal">
                  {bm.aiExplanation}
                </p>
              </div>

              {/* Safe Copy Warning Box (If Outside Range) */}
              {bm.isOutsideRange && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{SAFE_WORDING.OUTSIDE_RANGE}</span>
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-800 dark:text-amber-300 pl-1">
                    <li>{SAFE_WORDING.VERIFY_ORIGINAL}</li>
                    <li>{SAFE_WORDING.DISCUSS_DOCTOR}</li>
                  </ul>
                </div>
              )}

            </div>
          );
        })}
      </div>

      {/* Correct Value Modal */}
      {editingBiomarker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 space-y-4 shadow-2xl">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400">User Correction Tool</span>
              <h3 className="text-lg font-bold font-heading text-slate-900 dark:text-slate-100">
                Correct Extracted Value for {editingBiomarker.name}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                If the digitizer misread a digit, enter the exact printed value from your lab slip. This will mark the item as <strong>User-Corrected Information</strong>.
              </p>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Biomarker Value ({editingBiomarker.unit})</label>
                <input
                  type="text"
                  required
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-bold focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBiomarker(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-md transition-all"
                >
                  Save Correction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mandatory Page Footer Medical Disclaimer */}
      <div className="p-4 rounded-2xl bg-teal-50 dark:bg-slate-800/80 border border-teal-200 dark:border-slate-700 text-center text-xs text-teal-900 dark:text-teal-200">
        “{SAFETY_DISCLAIMER}”
      </div>

    </div>
  );
}
