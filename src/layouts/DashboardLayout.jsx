import React, { useState } from 'react';
import { Outlet, Link } from 'react-router-dom';
import { FlaskConical } from 'lucide-react';
import Sidebar from '../components/Sidebar.jsx';
import Header from '../components/Header.jsx';
import { useMonitoring } from '../hooks/useMonitoring.js';

export default function DashboardLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { demoMode, preferences } = useMonitoring();

  return (
    <div className="min-h-screen bg-noc-bg text-slate-100 flex">
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <Header onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />

        {demoMode && preferences.showDemoBanner && (
          <div className="bg-amber-500/10 border-b border-amber-500/25 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>CHẾ ĐỘ DỮ LIỆU DEMO:</strong> Các tọa độ, trạng thái dịch vụ và sự cố hiện tại là dữ liệu mô phỏng phục vụ kiểm thử giao diện, không khẳng định nhà cung cấp thực tế đang gặp sự cố.
              </span>
            </div>
            <Link
              to="/settings"
              className="text-amber-300 hover:text-amber-100 underline font-medium shrink-0"
            >
              Chuyển sang Live API
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>

        <footer className="px-4 sm:px-6 py-3 border-t border-noc-border/60 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>CLOUD OUTAGE RADAR — Global Cloud Infrastructure &amp; SaaS Service Intelligence</span>
          <span className="font-mono">Frontend NOC Module • React + Vite + Tailwind CSS</span>
        </footer>
      </div>
    </div>
  );
}
