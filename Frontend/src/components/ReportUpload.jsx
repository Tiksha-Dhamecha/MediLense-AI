import React, { useState } from 'react';
import { UploadCloud, ShieldCheck, ArrowRight, Sparkles, AlertCircle, File, Play, Loader2 } from 'lucide-react';
import { SAFETY_DISCLAIMER } from '../data/mockData';

export default function ReportUpload({
  onStartProcessing,
  onSelectSample,
  busy = false,
  requireAuth = false,
  onRequireAuth,
}) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successHint, setSuccessHint] = useState('');

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (file) => {
    setSuccessHint('');
    const validTypes = [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/jpg',
      'text/plain',
    ];
    const name = file.name.toLowerCase();
    const extOk =
      name.endsWith('.pdf') ||
      name.endsWith('.png') ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.txt');

    if (!validTypes.includes(file.type) && !extOk) {
      setErrorMessage('Please upload a PDF, image (PNG, JPG), or TXT file.');
      setSelectedFile(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('File size exceeds 10MB limit.');
      setSelectedFile(null);
      return;
    }
    if (file.size === 0) {
      setErrorMessage('File appears empty or corrupted.');
      setSelectedFile(null);
      return;
    }
    setErrorMessage('');
    setSelectedFile(file);
    setSuccessHint('File ready for secure upload and OCR extraction.');
  };

  const handleProcessSubmit = async () => {
    if (!selectedFile || busy) return;
    if (requireAuth) {
      onRequireAuth?.();
      return;
    }
    setErrorMessage('');
    try {
      await onStartProcessing(selectedFile);
    } catch (err) {
      setErrorMessage(err.message || 'Upload failed. Please try again.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 text-xs font-semibold">
          <UploadCloud className="w-3.5 h-3.5" />
          <span>Secure Document Digitizer</span>
        </div>
        <h1 className="text-3xl font-extrabold font-heading text-slate-900 dark:text-slate-100">
          Upload Your Medical Laboratory Sheet
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
          MediLens AI extracts text from PDF, PNG, JPG, and TXT reports with ownership-scoped storage.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 border border-slate-200 dark:border-slate-700 shadow-sm space-y-6">
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-4 ${
            dragActive
              ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/40 scale-[1.01]'
              : selectedFile
              ? 'border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20'
              : 'border-slate-300 dark:border-slate-700 hover:border-teal-400 bg-slate-50/50 dark:bg-slate-900/40'
          }`}
        >
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.txt"
            onChange={handleChange}
            disabled={busy}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />

          <div className="w-16 h-16 rounded-2xl bg-teal-100 dark:bg-teal-900/50 text-teal-600 dark:text-teal-300 flex items-center justify-center shadow-inner">
            {selectedFile ? <File className="w-8 h-8 text-emerald-600" /> : <UploadCloud className="w-8 h-8" />}
          </div>

          {selectedFile ? (
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Selected: {selectedFile.name}
              </p>
              <p className="text-xs text-slate-500">
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready for OCR extraction
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Drag and drop your file here, or{' '}
                <span className="text-teal-600 dark:text-teal-400 underline font-bold">browse files</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Supports PDF, PNG, JPG, TXT (Max file size: 10MB)
              </p>
            </div>
          )}
        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successHint && !errorMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successHint}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Files are stored privately and accessible only to your account.</span>
          </div>

          <button
            disabled={!selectedFile || busy}
            onClick={handleProcessSubmit}
            className={`w-full sm:w-auto px-6 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all ${
              selectedFile && !busy
                ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-teal-600/30'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
            }`}
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Uploading & Analyzing…</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Start OCR Extraction</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

        <p className="text-[11px] text-slate-400 italic">{SAFETY_DISCLAIMER}</p>
      </div>

      <div className="bg-slate-100 dark:bg-slate-900/60 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Play className="w-4 h-4 text-teal-600" />
            <span>Don&apos;t have a report handy? Try an instant demo report:</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            onClick={() => onSelectSample('rep-2026-07')}
            className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500 cursor-pointer shadow-sm transition-all flex items-center justify-between gap-3 group"
          >
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-teal-600 transition-colors">
                Comprehensive Metabolic & Lipid Panel
              </h4>
              <p className="text-[11px] text-slate-500">14 Biomarkers • July 2026</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 transition-colors" />
          </div>

          <div
            onClick={() => onSelectSample('rep-2026-01')}
            className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500 cursor-pointer shadow-sm transition-all flex items-center justify-between gap-3 group"
          >
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-teal-600 transition-colors">
                Routine Blood & Thyroid Check
              </h4>
              <p className="text-[11px] text-slate-500">10 Biomarkers • January 2026</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 transition-colors" />
          </div>
        </div>
      </div>
    </div>
  );
}
