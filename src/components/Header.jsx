import React from 'react';
import { Clock, Menu, Radio, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useMonitoring } from '../hooks/useMonitoring.js';
import { formatTimeShort } from '../utils/formatDate.js';
import { BrandLogo } from '../assets/providerIcons.jsx';

const REFRESH_OPTIONS = [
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
  } = useMonitoring();

  const renderConnectionBadge = () => {
    if (connectionStatus === 'connected') {
      return (
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold shadow-[0_0_15px_rgba(16,185,129,0.15)]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <Wifi className="w-3.5 h-3.5" />
          <span>API LIVE</span>
        </div>
      );
    }
    if (connectionStatus === 'standby') {
      return (
        <div
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-xs font-semibold shadow-[0_0_15px_rgba(6,182,212,0.15)]"
          title=" Luồng giám sát đang hoạt động ổn định"
        >
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <Radio className="w-3.5 h-3.5 text-cyan-300" />
          <span>TELEMETRY ACTIVE</span>
        </div>
      );
    }
    if (connectionStatus === 'connecting') {
      return (
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-300 text-xs font-medium">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>SYNCING...</span>
        </div>
      );
    }
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-semibold">
        <WifiOff className="w-3.5 h-3.5" />
        <span>API OFFLINE</span>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 h-[70px] bg-[#070e1d]/85 backdrop-blur-xl border-b border-cyan-500/15 px-4 sm:px-6 flex items-center">
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile Menu + Brand Logo & System Name */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="lg:hidden p-2 rounded-xl bg-noc-panel border border-noc-border text-slate-300 hover:text-cyan-400"
            aria-label="Mở menu điều hướng"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="lg:hidden">
            <BrandLogo size="sm" showGlow={false} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm sm:text-lg font-extrabold tracking-wide bg-gradient-to-r from-white via-slate-100 to-cyan-200 bg-clip-text text-transparent truncate">
                CLOUD OUTAGE RADAR
              </h1>
              <span className="hidden md:inline-block px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-400/25 text-[10px] font-mono font-semibold text-cyan-300 uppercase tracking-wider">
                NOC COMMAND
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Global Cloud Infrastructure &amp; SaaS Service Intelligence
            </p>
          </div>
        </div>

        {/* Right: Telemetry Status, Last Sync, Interval Selector & Refresh Button */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {renderConnectionBadge()}

          <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0c172c] border border-slate-700/70 text-xs text-slate-300 font-mono">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>Sync: {formatTimeShort(lastUpdated)}</span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="header-refresh-select" className="sr-only">
              Chu kỳ làm mới dữ liệu
            </label>
            <select
              id="header-refresh-select"
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="bg-[#0c172c] border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-cyan-400 transition-colors"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all cursor-pointer"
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
