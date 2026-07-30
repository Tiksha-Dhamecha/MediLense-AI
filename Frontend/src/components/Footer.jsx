import React from 'react';
import { ShieldCheck, Heart, Lock, AlertTriangle, Info } from 'lucide-react';
import { SAFETY_DISCLAIMER, SAFE_WORDING } from '../data/mockData';

export default function Footer({ setView }) {
  return (
    <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors duration-200">
      
      {/* Prominent Medical Safety Callout */}
      <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/60 py-6 px-4">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-start md:items-center gap-4 bg-teal-50/70 dark:bg-teal-950/40 p-4 rounded-2xl border border-teal-200/80 dark:border-teal-800/60">
          <div className="p-3 bg-teal-600 text-white rounded-xl shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span>Medical & Patient Safety Commitment</span>
            </h4>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
              “{SAFETY_DISCLAIMER}”
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {SAFE_WORDING.NON_DIAGNOSTIC_NOTE}
            </p>
          </div>
        </div>
      </div>

      {/* Footer Navigation Links & Privacy Reassurance */}
      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-4 gap-8">
        
        <div className="space-y-3 md:col-span-1">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-teal-600 flex items-center justify-center text-white font-bold text-sm">
              M
            </div>
            <span className="font-bold text-lg font-heading text-slate-900 dark:text-slate-100">
              MediLens AI
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Translating complex laboratory sheets into calm, accessible, non-diagnostic insights for patient clarity.
          </p>
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400 pt-1">
            <Lock className="w-3.5 h-3.5" />
            <span>End-to-End Encrypted Data</span>
          </div>
        </div>

        <div>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
            Quick Navigation
          </h5>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <li><button onClick={() => setView('landing')} className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Home & Features</button></li>
            <li><button onClick={() => setView('dashboard')} className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Patient Dashboard</button></li>
            <li><button onClick={() => setView('upload')} className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Upload Medical Report</button></li>
            <li><button onClick={() => setView('trends')} className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Biomarker Health Trends</button></li>
          </ul>
        </div>

        <div>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
            Data Transparency
          </h5>
          <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <li className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-sky-500"></span>Extracted Report Info</li>
            <li className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-purple-500"></span>AI-Generated Explanations</li>
            <li className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500"></span>User-Corrected Data</li>
            <li><button onClick={() => setView('states')} className="text-teal-600 dark:text-teal-400 font-semibold hover:underline">Explore UI States & Badges</button></li>
          </ul>
        </div>

        <div>
          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
            Trust & Compliance
          </h5>
          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <p className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>HIPAA Privacy Aligned Standards</span>
            </p>
            <p className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-500" />
              <span>Patient-Centered Copywriting</span>
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-200 dark:border-slate-800">
              © {new Date().getFullYear()} MediLens AI Inc. All rights reserved.
            </p>
          </div>
        </div>

      </div>
    </footer>
  );
}
