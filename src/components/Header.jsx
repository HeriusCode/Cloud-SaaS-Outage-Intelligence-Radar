import React from 'react';
import { Clock, Menu, RefreshCw, Wifi, WifiOff, FlaskConical } from 'lucide-react';
import { useMonitoring } from '../hooks/useMonitoring.js';
import { formatTimeShort } from '../utils/formatDate.js';

const REFRESH_OPTIONS = [
  { value: 15, label: '15s' },
  { value: 30, label: '30s' },
  { value: 60, label: '60s' },
  { value: 120, label: '2m' },
  { value: 0, label: 'Tắt tự động' },
];

export default function Header({ onOpenMobileSidebar }) {
  const {
    refreshInterval,
    setRefreshInterval,
    refreshNow,
    isRefreshing,
    lastUpdated,
    connectionStatus,
  } = useMonitoring();

  const renderConnectionBadge = () => {
    if (connectionStatus === 'demo') {
      return (
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-medium"
          title="Đang chạy chế độ dữ liệu mô phỏng DEMO"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          <span>DEMO MODE</span>
        </div>
      );
    }
    if (connectionStatus === 'connected') {
      return (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-medium">
          <Wifi className="w-3.5 h-3.5" />
          <span>API Connected</span>
        </div>
      );
    }
    if (connectionStatus === 'connecting') {
      return (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-medium">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>Connecting...</span>
        </div>
      );
    }
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-medium">
        <WifiOff className="w-3.5 h-3.5" />
        <span>API Disconnected</span>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 bg-noc-surface/95 backdrop-blur-md border-b border-noc-border px-4 sm:px-6 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile Menu + System Name */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 rounded-lg bg-noc-panel border border-noc-border text-slate-300 hover:text-cyan-400"
            aria-label="Mở menu điều hướng"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-base sm:text-lg font-bold tracking-wide text-slate-100 truncate">
                CLOUD OUTAGE RADAR
              </h1>
              <span className="hidden md:inline-block w-1.5 h-1.5 rounded-full bg-cyan-400" />
              <span className="hidden md:inline-block text-xs text-cyan-400 font-medium truncate">
                Global Cloud Infrastructure &amp; SaaS Service Intelligence
              </span>
            </div>
            <p className="md:hidden text-[11px] text-slate-400 truncate">
              Global Cloud Infrastructure &amp; SaaS Service Intelligence
            </p>
          </div>
        </div>

        {/* Right: Connection Status, Last Updated, Interval Selector, Refresh Now */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {renderConnectionBadge()}

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-noc-panel border border-noc-border text-xs text-slate-300 font-mono">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>Cập nhật: {formatTimeShort(lastUpdated)}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="header-refresh-select" className="sr-only">
              Chu kỳ làm mới dữ liệu
            </label>
            <select
              id="header-refresh-select"
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="bg-noc-panel border border-noc-border rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
              title="Chu kỳ tự động làm mới dữ liệu"
            >
              {REFRESH_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Auto: {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={refreshNow}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 border border-cyan-500/35 text-cyan-300 text-xs font-semibold transition-colors"
              title="Làm mới dữ liệu ngay lập tức"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh Now</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
