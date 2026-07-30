import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Info, RefreshCw, Trash2, HelpCircle, ShieldCheck, FileX, Loader2, AlertTriangle, Bell, X } from 'lucide-react';
import { SAFETY_DISCLAIMER, SAFE_WORDING } from '../data/mockData';

export default function StateShowcase() {
  const [activeStateTab, setActiveStateTab] = useState('EMPTY'); // EMPTY, LOADING, SUCCESS, WARNING, ERROR, DIALOGS
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [tooltipVisible, setTooltipVisible] = useState(false);

  return (
    <div className="space-y-8 pb-16">
      
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Complete UX Copy & Design System Testbed</span>
        </div>

        <h1 className="text-3xl font-extrabold font-heading text-slate-900 dark:text-slate-100">
          UI States & Micro-Copy Showcase
        </h1>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
          Preview how MediLens AI communicates in empty, loading, warning, error, success, and confirmation states.
        </p>
      </div>

      {/* State Tabs */}
      <div className="flex items-center justify-center gap-1.5 flex-wrap bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 max-w-3xl mx-auto">
        {[
          { id: 'EMPTY', label: 'Empty State' },
          { id: 'LOADING', label: 'Loading Skeleton' },
          { id: 'SUCCESS', label: 'Success Notification' },
          { id: 'WARNING', label: 'Warning & Safe Copy' },
          { id: 'ERROR', label: 'Error & Recovery' },
          { id: 'DIALOGS', label: 'Dialogs & Tooltips' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveStateTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeStateTab === tab.id
                ? 'bg-teal-600 text-white shadow-md'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* State Content Showcase Container */}
      <div className="max-w-3xl mx-auto bg-white dark:bg-slate-800 rounded-3xl p-8 border border-slate-200 dark:border-slate-700 shadow-sm min-h-[340px] flex items-center justify-center">
        
        {/* 1. EMPTY STATE */}
        {activeStateTab === 'EMPTY' && (
          <div className="text-center py-8 space-y-4 max-w-sm mx-auto">
            <div className="w-16 h-16 rounded-3xl bg-slate-100 dark:bg-slate-900 text-slate-400 flex items-center justify-center mx-auto">
              <FileX className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                No Medical Reports Uploaded Yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Upload your first metabolic, blood count, or lipid laboratory sheet to view simple, non-diagnostic plain-language insights.
              </p>
            </div>
            <button className="px-5 py-2.5 rounded-xl bg-teal-600 text-white font-bold text-xs shadow-md">
              Upload Your First Report
            </button>
          </div>
        )}

        {/* 2. LOADING SKELETON STATE */}
        {activeStateTab === 'LOADING' && (
          <div className="w-full space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
              <span>Digitizing Biomarkers & References...</span>
            </div>

            {/* Skeleton Card 1 */}
            <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900/60 animate-pulse space-y-3">
              <div className="flex justify-between">
                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/3"></div>
                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/6"></div>
              </div>
              <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded-xl"></div>
              <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-3/4"></div>
            </div>

            {/* Skeleton Card 2 */}
            <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900/60 animate-pulse space-y-3">
              <div className="flex justify-between">
                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/4"></div>
                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/5"></div>
              </div>
              <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded-xl"></div>
            </div>
          </div>
        )}

        {/* 3. SUCCESS NOTIFICATION STATE */}
        {activeStateTab === 'SUCCESS' && (
          <div className="w-full space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Report Analysis Successfully Completed</span>
              </div>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                14 biomarkers successfully digitized from <strong>Comprehensive Metabolic Panel.pdf</strong>. All reference ranges matched strictly against printed laboratory values.
              </p>
            </div>

            <button
              onClick={() => setShowToast(true)}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-300 dark:border-slate-600"
            >
              Trigger Floating Toast Alert
            </button>

            {showToast && (
              <div className="p-3 rounded-xl bg-slate-900 text-white text-xs flex items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-teal-400" />
                  <span>Report exported as formatted PDF brief.</span>
                </div>
                <button onClick={() => setShowToast(false)} className="text-slate-400 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* 4. WARNING & SAFE COPY STATE */}
        {activeStateTab === 'WARNING' && (
          <div className="w-full space-y-4">
            <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertCircle className="w-5 h-5 text-amber-600" />
                <span>Biomarker Outside Printed Reference Limit</span>
              </div>

              <div className="space-y-1 bg-white/70 dark:bg-slate-900/60 p-3 rounded-xl border border-amber-200/60 dark:border-amber-900/40">
                <p className="font-semibold text-amber-950 dark:text-amber-100">
                  Fasting Blood Glucose: 108 mg/dL (Printed Range: 70 - 99 mg/dL)
                </p>
                <p className="text-[11px] text-amber-800 dark:text-amber-300">
                  “{SAFE_WORDING.OUTSIDE_RANGE}”
                </p>
              </div>

              <ul className="list-disc list-inside space-y-1 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                <li>“{SAFE_WORDING.VERIFY_ORIGINAL}”</li>
                <li>“{SAFE_WORDING.DISCUSS_DOCTOR}”</li>
              </ul>
            </div>
          </div>
        )}

        {/* 5. ERROR & RECOVERY STATE */}
        {activeStateTab === 'ERROR' && (
          <div className="w-full space-y-4">
            <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <span>Unable to Read Image Text Clearly</span>
              </div>
              <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                The uploaded image appears blurry or low-resolution. MediLens AI requires clear text to ensure numbers and reference ranges are digitised accurately without misread digits.
              </p>
              <div className="flex items-center gap-3 pt-1">
                <button className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs shadow flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Uploading Clear Image</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 6. DIALOGS & TOOLTIPS STATE */}
        {activeStateTab === 'DIALOGS' && (
          <div className="w-full space-y-6 text-center">
            
            {/* Interactive Tooltip Demo */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-500 uppercase block">Interactive Tooltip</span>
              <div className="relative inline-block">
                <button
                  onMouseEnter={() => setTooltipVisible(true)}
                  onMouseLeave={() => setTooltipVisible(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5"
                >
                  <HelpCircle className="w-4 h-4 text-teal-600" />
                  <span>Hover to View Medical Term Help</span>
                </button>

                {tooltipVisible && (
                  <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-64 p-3 rounded-xl bg-slate-900 text-white text-[11px] leading-relaxed shadow-xl border border-slate-800 z-30">
                    <p className="font-bold text-teal-300 mb-1">What is a Biomarker?</p>
                    A measurable biological substance (e.g. glucose or cholesterol) that indicates how your organs are operating.
                  </div>
                )}
              </div>
            </div>

            {/* Confirmation Dialog Trigger */}
            <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-500 uppercase block">Confirmation Modal</span>
              <button
                onClick={() => setShowConfirmModal(true)}
                className="px-4 py-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-xs border border-rose-300 dark:border-rose-800 flex items-center gap-1.5 mx-auto"
              >
                <Trash2 className="w-4 h-4" />
                <span>Simulate Delete Report Confirmation</span>
              </button>
            </div>

            {/* Confirmation Dialog Modal */}
            {showConfirmModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
                <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 space-y-4 text-left shadow-2xl">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 flex items-center justify-center font-bold">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">Delete Lab Report?</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Are you sure you want to delete "Comprehensive Metabolic Panel (July 2026)"? This action removes all digitized values from your session.
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      onClick={() => setShowConfirmModal(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => setShowConfirmModal(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white shadow"
                    >
                      Yes, Delete Report
                    </button>
                  </div>
                </div>
              </div>
            )}

          </div>
        )}

      </div>

    </div>
  );
}
