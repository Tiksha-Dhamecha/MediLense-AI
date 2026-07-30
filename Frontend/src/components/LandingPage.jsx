import React from 'react';
import { Activity, Shield, FileText, CheckCircle2, ArrowRight, Sparkles, HelpCircle, Eye, Lock, Edit3, BarChart, HeartHandshake } from 'lucide-react';
import { SAFETY_DISCLAIMER, SAFE_WORDING, PROVENANCE_TYPES } from '../data/mockData';

export default function LandingPage({ setView, onSelectSampleReport }) {
  return (
    <div className="space-y-16 pb-16">
      
      {/* Hero Section */}
      <section className="relative pt-12 pb-16 px-4 lg:px-8 overflow-hidden rounded-3xl bg-gradient-to-b from-teal-50/80 via-slate-50 to-white dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 border border-slate-200/60 dark:border-slate-800">
        <div className="max-w-5xl mx-auto text-center space-y-6 relative z-10">
          
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold border border-teal-200 dark:border-teal-800/60 shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 animate-pulse" />
            <span>Calm, Patient-Friendly Medical Report Clarifier</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold font-heading text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
            Understand your lab results with <span className="bg-gradient-to-r from-teal-600 to-emerald-600 bg-clip-text text-transparent">clarity and confidence.</span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-600 dark:text-slate-300 font-normal leading-relaxed">
            MediLens AI translates complex medical lab sheets into simple, non-diagnostic plain language. Know what your biomarkers mean before your next checkup.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={() => setView('upload')}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow-lg shadow-teal-600/30 flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95"
            >
              <FileText className="w-4 h-4" />
              <span>Upload Medical Report</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                onSelectSampleReport('rep-2026-07');
                setView('analysis');
              }}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-sm border border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              <Eye className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Explore Interactive Sample</span>
            </button>
          </div>

          {/* Key Assurance Badges */}
          <div className="pt-8 flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-teal-600" /> No scary jargon
            </span>
            <span className="flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-teal-600" /> Safe & non-diagnostic
            </span>
            <span className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-teal-600" /> 100% Private & encrypted
            </span>
          </div>

        </div>
      </section>

      {/* Safety & Non-Diagnostic Pledge Banner */}
      <section className="max-w-5xl mx-auto px-4">
        <div className="p-6 rounded-2xl bg-teal-50/70 dark:bg-slate-800/80 border border-teal-200 dark:border-slate-700 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-teal-600 text-white rounded-xl shrink-0">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Our Safe Wording & Patient Commitment
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                MediLens AI never provides a medical diagnosis, prescribes drugs, or claims a condition is confirmed. We clarify printed findings so you can have meaningful conversations with your doctor.
              </p>
            </div>
          </div>
          <div className="shrink-0 text-xs bg-white dark:bg-slate-900 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-teal-700 dark:text-teal-400">
            Patient-First Copywriting
          </div>
        </div>
      </section>

      {/* How MediLens AI Works */}
      <section className="max-w-6xl mx-auto px-4 space-y-10">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold font-heading text-slate-900 dark:text-slate-100">
            Four simple steps to peace of mind
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Clear, transparent, and step-by-step guidance tailored for you and your family.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-3 relative">
            <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-sm">
              1
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Upload Report</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Drag and drop your PDF or photo lab sheet (e.g. Metabolic, Blood Count, or Lipid Panel).
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-3 relative">
            <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-sm">
              2
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Biomarker Digitization</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              MediLens AI scans numbers, units, and reference ranges printed on your specific lab slip.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-3 relative">
            <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-sm">
              3
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Plain-Language Summary</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Receive simple, reassuring descriptions explaining what each biomarker does in your body.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-3 relative">
            <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-sm">
              4
            </div>
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">Doctor Prep Questions</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Get personalized questions to ask your physician at your next appointment.
            </p>
          </div>

        </div>
      </section>

      {/* Data Source Transparency Badges Section */}
      <section className="max-w-6xl mx-auto px-4 bg-slate-100 dark:bg-slate-900/60 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold font-heading text-slate-900 dark:text-slate-100">
            Clear attribution tags for total transparency
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Every piece of information is clearly labeled so you always know where it came from.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {Object.entries(PROVENANCE_TYPES).map(([key, item]) => (
            <div key={key} className="p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-3">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${item.badgeBg}`}>
                <span className={`w-2 h-2 rounded-full ${item.dotColor}`}></span>
                {item.label}
              </span>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}

        </div>
      </section>

      {/* Persistent Visible Disclaimer Note */}
      <section className="max-w-4xl mx-auto px-4 text-center">
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200 text-xs space-y-1">
          <p className="font-bold flex items-center justify-center gap-1.5">
            <Shield className="w-4 h-4 text-amber-600" />
            Notice
          </p>
          <p>“{SAFETY_DISCLAIMER}”</p>
        </div>
      </section>

    </div>
  );
}
