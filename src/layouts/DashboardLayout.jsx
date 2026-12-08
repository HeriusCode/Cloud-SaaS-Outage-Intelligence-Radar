import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar.jsx';
import Header from '../components/Header.jsx';

export default function DashboardLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen noc-ambient-bg text-slate-900 dark:text-slate-100 flex">
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <Header onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 max-w-[1640px] w-full mx-auto">
          <Outlet />
        </main>

        <footer className="px-4 sm:px-6 py-3.5 border-t border-slate-200/90 dark:border-slate-800/70 bg-white/80 dark:bg-[#050a15]/60 backdrop-blur-xs text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="Radar Logo" className="w-4 h-4 rounded" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              CLOUD OUTAGE RADAR
            </span>
            <span className="text-slate-400 dark:text-slate-600">•</span>
            <span>Global Cloud Infrastructure &amp; SaaS Service Intelligence</span>
          </div>
          <span className="font-mono text-slate-500">
            NOC Command Interface • Multi-Region Telemetry
          </span>
        </footer>
      </div>
    </div>
  );
}
