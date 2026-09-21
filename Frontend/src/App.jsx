import React, { useCallback, useEffect, useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import LandingPage from './components/LandingPage';
import Dashboard from './components/Dashboard';
import ReportUpload from './components/ReportUpload';
import AIProcessingStage from './components/AIProcessingStage';
import AnalysisResults from './components/AnalysisResults';
import ExtractedTextView from './components/ExtractedTextView';
import ReportComparison from './components/ReportComparison';
import HealthTrends from './components/HealthTrends';
import StateShowcase from './components/StateShowcase';
import AuthModal from './components/AuthModal';
import { SAMPLE_REPORTS } from './data/mockData';
import { getStoredToken } from './services/api';
import { getMe, logout as logoutService } from './services/authService';
import {
  analyzeReport,
  listReports,
  pollUntilComplete,
  toDashboardReport,
  uploadReport,
} from './services/reportService';

export default function App() {
  const [currentView, setView] = useState('landing');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [sampleReports, setSampleReports] = useState(SAMPLE_REPORTS);
  const [apiReports, setApiReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState('');

  const [selectedReportId, setSelectedReportId] = useState('rep-2026-07');
  const [selectedIsApi, setSelectedIsApi] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [processingReportId, setProcessingReportId] = useState(null);
  const [liveStatus, setLiveStatus] = useState(null);
  const [processingError, setProcessingError] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);

  const refreshReports = useCallback(async () => {
    if (!getStoredToken()) {
      setApiReports([]);
      return;
    }
    setReportsLoading(true);
    setReportsError('');
    try {
      const items = await listReports({ limit: 50 });
      setApiReports(items.map(toDashboardReport));
    } catch (err) {
      setReportsError(err.message || 'Failed to load reports');
    } finally {
      setReportsLoading(false);
    }
  }, []);

  // Restore session — stale token on /auth/me clears auth via apiRequest protected 401 handling
  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      const token = getStoredToken();
      if (!token) {
        if (!cancelled) {
          setUser(null);
          setAuthReady(true);
        }
        return;
      }
      try {
        const me = await getMe();
        if (!cancelled) {
          setUser(me);
          await refreshReports();
        }
      } catch {
        logoutService();
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const requireAuth = () => {
    if (!user) {
      setAuthModalOpen(true);
      return false;
    }
    return true;
  };

  const handleLoginSuccess = async (userData) => {
    setUser(userData);
    await refreshReports();
    setView('dashboard');
  };

  const handleLogout = () => {
    logoutService();
    setUser(null);
    setApiReports([]);
    setSelectedIsApi(false);
    setSelectedReportId('rep-2026-07');
    setView('landing');
  };

  const handleStartProcessing = async (file) => {
    if (!requireAuth()) return;
    setUploadBusy(true);
    setProcessingError('');
    setLiveStatus(null);
    setUploadedFileName(file.name);
    setView('processing');

    try {
      const uploaded = await uploadReport(file);
      setProcessingReportId(uploaded.id);
      await analyzeReport(uploaded.id);
      const finalStatus = await pollUntilComplete(uploaded.id, {
        intervalMs: 1000,
        timeoutMs: 180000,
        onProgress: (status) => setLiveStatus(status),
      });
      setLiveStatus(finalStatus);
      await refreshReports();
    } catch (err) {
      setProcessingError(err.message || 'Upload or analysis failed');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleProcessingComplete = (completedStatus) => {
    const statusObj = completedStatus || liveStatus;
    if (processingReportId && statusObj) {
      if (['completed', 'needs_review', 'failed'].includes(statusObj.status)) {
        setSelectedReportId(processingReportId);
        setSelectedIsApi(true);
        setView('extracted');
        return;
      }
    }
    // Demo / sample path
    setSelectedReportId('rep-2026-07');
    setSelectedIsApi(false);
    setView('analysis');
  };

  const handleSelectSampleReport = (reportId) => {
    setSelectedReportId(reportId);
    setSelectedIsApi(false);
    setView('analysis');
  };

  const handleSelectApiReport = (reportId) => {
    setSelectedReportId(reportId);
    setSelectedIsApi(true);
    const report = apiReports.find((r) => r.id === reportId);
    if (report && ['completed', 'needs_review', 'failed'].includes(report.apiStatus)) {
      setView('extracted');
    } else if (report && report.apiStatus === 'uploaded') {
      // Kick off analysis
      setUploadedFileName(report.originalFilename || report.title);
      setProcessingReportId(reportId);
      setLiveStatus(null);
      setProcessingError('');
      setView('processing');
      (async () => {
        try {
          await analyzeReport(reportId);
          const finalStatus = await pollUntilComplete(reportId, {
            onProgress: (s) => setLiveStatus(s),
          });
          setLiveStatus(finalStatus);
          await refreshReports();
        } catch (err) {
          setProcessingError(err.message || 'Analysis failed');
        }
      })();
    } else if (report && report.apiStatus === 'processing') {
      setUploadedFileName(report.originalFilename || report.title);
      setProcessingReportId(reportId);
      setView('processing');
      pollUntilComplete(reportId, { onProgress: (s) => setLiveStatus(s) })
        .then(async (finalStatus) => {
          setLiveStatus(finalStatus);
          await refreshReports();
        })
        .catch((err) => setProcessingError(err.message));
    } else {
      setView('extracted');
    }
  };

  const handleUpdateBiomarker = (reportId, biomarkerId, newValue) => {
    setSampleReports((prevReports) =>
      prevReports.map((rep) => {
        if (rep.id !== reportId) return rep;
        return {
          ...rep,
          biomarkers: rep.biomarkers.map((bm) =>
            bm.id !== biomarkerId
              ? bm
              : { ...bm, value: newValue, source: 'USER_CORRECTED' }
          ),
        };
      })
    );
  };

  const selectedSample =
    sampleReports.find((r) => r.id === selectedReportId) || sampleReports[0];

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-500 text-sm">
        Loading MediLens AI…
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Header
        currentView={currentView}
        setView={(view) => {
          if (['dashboard', 'upload'].includes(view) && !user) {
            setAuthModalOpen(true);
            return;
          }
          setView(view);
        }}
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 pt-8">
        {currentView === 'landing' && (
          <LandingPage
            setView={(v) => {
              if (v === 'upload' && !requireAuth()) return;
              setView(v);
            }}
            onSelectSampleReport={handleSelectSampleReport}
          />
        )}

        {currentView === 'dashboard' && (
          <Dashboard
            setView={setView}
            user={user}
            apiReports={apiReports}
            sampleReports={sampleReports}
            loading={reportsLoading}
            error={reportsError}
            onRefresh={refreshReports}
            onSelectReport={handleSelectApiReport}
            onSelectSample={handleSelectSampleReport}
          />
        )}

        {currentView === 'upload' && (
          <ReportUpload
            onStartProcessing={handleStartProcessing}
            onSelectSample={handleSelectSampleReport}
            busy={uploadBusy}
            requireAuth={!user}
            onRequireAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentView === 'processing' && (
          <AIProcessingStage
            fileName={uploadedFileName}
            onComplete={handleProcessingComplete}
            onError={(msg) => setProcessingError(msg)}
            liveStatus={processingReportId ? liveStatus : null}
            errorMessage={processingError}
          />
        )}

        {(currentView === 'extracted' || (currentView === 'analysis' && selectedIsApi)) && (
          <ExtractedTextView reportId={selectedReportId} setView={setView} />
        )}

        {currentView === 'analysis' && !selectedIsApi && (
          <AnalysisResults
            report={selectedSample}
            setView={setView}
            onUpdateBiomarker={handleUpdateBiomarker}
          />
        )}

        {currentView === 'comparison' && <ReportComparison />}
        {currentView === 'trends' && <HealthTrends />}
        {currentView === 'states' && <StateShowcase />}
      </main>

      <Footer setView={setView} />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />
    </div>
  );
}
