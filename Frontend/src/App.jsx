import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import LandingPage from './components/LandingPage';
import Dashboard from './components/Dashboard';
import ReportUpload from './components/ReportUpload';
import AIProcessingStage from './components/AIProcessingStage';
import AnalysisResults from './components/AnalysisResults';
import ReportComparison from './components/ReportComparison';
import HealthTrends from './components/HealthTrends';
import StateShowcase from './components/StateShowcase';
import AuthModal from './components/AuthModal';
import { SAMPLE_REPORTS } from './data/mockData';

export default function App() {
  const [currentView, setView] = useState('landing');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [user, setUser] = useState({ name: 'Alex Morgan', email: 'alex.morgan@example.com' });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  
  // Data state
  const [reports, setReports] = useState(SAMPLE_REPORTS);
  const [selectedReportId, setSelectedReportId] = useState('rep-2026-07');
  const [uploadedFileName, setUploadedFileName] = useState('');

  // Apply dark mode class to html document
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Handler for starting AI processing stage
  const handleStartProcessing = (fileName) => {
    setUploadedFileName(fileName);
    setView('processing');
  };

  // Handler for completing AI processing
  const handleProcessingComplete = () => {
    setSelectedReportId('rep-2026-07');
    setView('analysis');
  };

  // Handler for selecting a sample report directly
  const handleSelectSampleReport = (reportId) => {
    setSelectedReportId(reportId);
    setView('analysis');
  };

  // Handler for updating a biomarker value (triggere user correction tag)
  const handleUpdateBiomarker = (reportId, biomarkerId, newValue) => {
    setReports(prevReports => {
      return prevReports.map(rep => {
        if (rep.id !== reportId) return rep;
        const updatedBiomarkers = rep.biomarkers.map(bm => {
          if (bm.id !== biomarkerId) return bm;
          return {
            ...bm,
            value: newValue,
            source: 'USER_CORRECTED'
          };
        });
        return {
          ...rep,
          biomarkers: updatedBiomarkers
        };
      });
    });
  };

  const selectedReport = reports.find(r => r.id === selectedReportId) || reports[0];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100 transition-colors duration-200">
      
      {/* Navbar Header */}
      <Header
        currentView={currentView}
        setView={setView}
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 pt-8">
        {currentView === 'landing' && (
          <LandingPage
            setView={setView}
            onSelectSampleReport={handleSelectSampleReport}
          />
        )}

        {currentView === 'dashboard' && (
          <Dashboard
            setView={setView}
            onSelectReport={(id) => {
              setSelectedReportId(id);
              setView('analysis');
            }}
          />
        )}

        {currentView === 'upload' && (
          <ReportUpload
            onStartProcessing={handleStartProcessing}
            onSelectSample={(id) => {
              setSelectedReportId(id);
              setView('analysis');
            }}
          />
        )}

        {currentView === 'processing' && (
          <AIProcessingStage
            fileName={uploadedFileName}
            onComplete={handleProcessingComplete}
          />
        )}

        {currentView === 'analysis' && (
          <AnalysisResults
            report={selectedReport}
            setView={setView}
            onUpdateBiomarker={handleUpdateBiomarker}
          />
        )}

        {currentView === 'comparison' && (
          <ReportComparison />
        )}

        {currentView === 'trends' && (
          <HealthTrends />
        )}

        {currentView === 'states' && (
          <StateShowcase />
        )}
      </main>

      {/* Persistent Medical Footer */}
      <Footer setView={setView} />

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLoginSuccess={(userData) => setUser(userData)}
      />

    </div>
  );
}
