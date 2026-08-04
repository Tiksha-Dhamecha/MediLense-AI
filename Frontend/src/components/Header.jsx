import React from 'react';
import { Activity, ShieldCheck, Sun, Moon, LogIn, User, FileText, BarChart2, GitCompare, LayoutDashboard, Sparkles, LogOut } from 'lucide-react';
import { SAFETY_DISCLAIMER } from '../data/mockData';

export default function Header({ currentView, setView, isDarkMode, setIsDarkMode, user, onOpenAuth, onLogout }) {
  const navItems = [
    { id: 'landing', label: 'Home', icon: Activity },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'upload', label: 'Upload Report', icon: FileText },
    { id: 'analysis', label: 'Latest Analysis', icon: Sparkles },
    { id: 'comparison', label: 'Compare Reports', icon: GitCompare },
    { id: 'trends', label: 'Health Trends', icon: BarChart2 },
    { id: 'states', label: 'UI States', icon: ShieldCheck }
  ];

  return (
    <header className="sticky top-0 z-50 w-full flex flex-col shadow-sm">
      {/* Top Persistent Medical Disclaimer Banner */}
      <div className="bg-teal-900 text-teal-100 text-xs py-1.5 px-4 text-center flex items-center justify-center gap-2 font-medium">
        <ShieldCheck className="w-4 h-4 text-teal-300 shrink-0" />
        <span>{SAFETY_DISCLAIMER}</span>
      </div>

      {/* Main Navbar */}
      <nav className="glass-panel bg-white/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 py-3 transition-colors duration-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          
          {/* Logo & Brand Name */}
          <div 
            onClick={() => setView('landing')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md shadow-teal-600/30 group-hover:scale-105 transition-transform duration-200">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-bold font-heading bg-gradient-to-r from-teal-700 to-slate-800 dark:from-teal-400 dark:to-slate-100 bg-clip-text text-transparent">
                MediLens AI
              </span>
              <span className="block text-[10px] uppercase tracking-wider text-slate-500 font-semibold dark:text-slate-400">
                Medical Report Clarifier
              </span>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-200 dark:border-slate-700/60">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Actions: Theme Toggle & User Auth */}
          <div className="flex items-center gap-3">
            {/* Theme Switcher */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDarkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-slate-600" />}
            </button>

            {/* Auth Button */}
            {user ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/50">
                  <User className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span className="text-xs font-semibold text-teal-900 dark:text-teal-200">{user.name}</span>
                </div>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    title="Sign out"
                    className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In / Register</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Row */}
        <div className="flex md:hidden items-center justify-between gap-1 mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 overflow-x-auto pb-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap font-medium transition-all ${
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
