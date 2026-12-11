import React from 'react';
import { Clock, Menu, Radio, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useMonitoring } from '../hooks/useMonitoring.js';
import { formatTimeShort } from '../utils/formatDate.js';
import { BrandLogo } from '../assets/providerIcons.jsx';

const REFRESH_OPTIONS = [
  { value: 5, label: '5s' },
  { value: 10, label: '10s' },
  { value: 15, label: '15s' },
  { value: 30, label: '30s' },
  { value: 60, label: '60s' },
  { value: 120, label: '2m' },
  { value: 0, label: 'Manual' },
];

export default function Header({ onOpenMobileSidebar }) {
  const {
    refreshInterval,
    setRefreshInterval,
    refreshNow,
    isRefreshing,
    lastUpdated,
    connectionStatus,
    sessionProbesCount,
    lastBatchCount,
  } = useMonitoring();

  const renderConnectionBadge = () => {
    if (connectionStatus === 'connected') {
      return (
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
          <Wifi className="w-3.5 h-3.5" />
          <span>API LIVE</span>
        </div>
      );
    }
    if (connectionStatus === 'standby') {
      return (
        <div
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-500/15 dark:bg-cyan-500/15 border border-sky-400/45 dark:border-cyan-400/35 text-sky-800 dark:text-cyan-200 text-xs font-semibold"
          title="Luồng giám sát đang hoạt động ổn định"
        >
          <span className="w-2 h-2 rounded-full bg-sky-500 dark:bg-cyan-400 animate-pulse" />
          <Radio className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-300" />
          <span>TELEMETRY ACTIVE</span>
        </div>
      );
    }
    if (connectionStatus === 'connecting') {
      return (
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-sky-700 dark:text-sky-300 text-xs font-medium">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>SYNCING...</span>
        </div>
      );
    }
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-semibold">
        <WifiOff className="w-3.5 h-3.5" />
        <span>API OFFLINE</span>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 h-[70px] bg-white/90 dark:bg-[#070e1d]/85 backdrop-blur-xl border-b border-slate-200/90 dark:border-cyan-500/15 px-4 sm:px-6 flex items-center shadow-xs dark:shadow-none">
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile Menu + Brand Logo & System Name */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 rounded-xl bg-slate-100 dark:bg-noc-panel border border-slate-200 dark:border-noc-border text-slate-700 dark:text-slate-300 hover:text-sky-600 dark:hover:text-cyan-400"
            aria-label="Mở menu điều hướng"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="lg:hidden">
            <BrandLogo size="sm" showGlow={false} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm sm:text-lg font-extrabold tracking-wide bg-gradient-to-r from-slate-900 via-sky-900 to-cyan-800 dark:from-white dark:via-slate-100 dark:to-cyan-200 bg-clip-text text-transparent truncate">
                CLOUD OUTAGE RADAR
              </h1>
              <span className="hidden md:inline-block px-2 py-0.5 rounded-md bg-sky-500/12 dark:bg-cyan-500/10 border border-sky-500/30 dark:border-cyan-400/25 text-[10px] font-mono font-bold text-sky-700 dark:text-cyan-300 uppercase tracking-wider">
                NOC COMMAND
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Global Cloud Infrastructure &amp; SaaS Service Intelligence
            </p>
          </div>
        </div>

        {/* Right: Telemetry Status, Last Sync, Interval Selector & Refresh Button */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {renderConnectionBadge()}

          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0c172c] border border-slate-200 dark:border-slate-700/70 text-xs text-slate-700 dark:text-slate-300 font-mono">
            <Clock className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            <span>Sync: {formatTimeShort(lastUpdated)}</span>
            {sessionProbesCount > 0 && (
              <span
                className="ml-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold"
                title="Số lượt đo Worker thu thập trong phiên theo dõi hiện tại"
              >
                {sessionProbesCount} checks{lastBatchCount > 0 ? ` (+${lastBatchCount})` : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="header-refresh-select" className="sr-only">
              Chu kỳ làm mới dữ liệu
            </label>
            <select
              id="header-refresh-select"
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="bg-slate-100 dark:bg-[#0c172c] border border-slate-200 dark:border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 font-mono focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400 transition-colors"
              title="Chu kỳ tự động làm mới dữ liệu"
            >
              {REFRESH_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Poll: {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={refreshNow}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 dark:from-cyan-500 dark:to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white dark:text-slate-950 font-bold text-xs shadow-md shadow-sky-500/20 dark:shadow-lg dark:shadow-cyan-500/20 transition-all cursor-pointer"
              title="Đồng bộ dữ liệu ngay lập tức"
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
