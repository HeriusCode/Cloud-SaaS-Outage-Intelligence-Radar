import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Moon,
  Network,
  RefreshCw,
  Server,
  Settings as SettingsIcon,
  ShieldCheck,
  Sliders,
  Sun,
  Wifi,
  XCircle,
} from 'lucide-react';
import { useMonitoring } from '../hooks/useMonitoring.js';
import {
  ENV_API_TIMEOUT,
  ENV_API_URL,
  ENV_STRICT_DEFAULT,
  monitoringApi,
  parseApiError,
} from '../services/api.js';
import { formatDateTime } from '../utils/formatDate.js';
import { BrandLogo } from '../assets/providerIcons.jsx';

export default function Settings() {
  const {
    strictBackend,
    setStrictBackend,
    refreshInterval,
    setRefreshInterval,
    theme,
    setTheme,
    preferences,
    updatePreferences,
    connectionStatus,
    connectionError,
    lastUpdated,
  } = useMonitoring();

  const [pingResult, setPingResult] = useState(null);
  const [pingLoading, setPingLoading] = useState(false);

  const handleTestBackendConnection = async () => {
    setPingLoading(true);
    setPingResult(null);
    try {
      const ms = await monitoringApi.pingBackend();
      setPingResult({
        ok: true,
        message: `Kết nối thành công tới ${ENV_API_URL}/api/dashboard/summary (${ms} ms).`,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      setPingResult({
        ok: false,
        message: parsed.message,
      });
    } finally {
      setPingLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
          <SettingsIcon className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
          System Settings &amp; Configuration
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Thiết lập giao diện NOC, chu kỳ đồng bộ dữ liệu và kiểm tra trạng thái kết nối Backend API.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Theme & Refresh Interval */}
        <section className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Theme &amp; Refresh Interval
            </h3>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Chế độ giao diện (Visual Theme)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-gradient-to-r from-cyan-500/25 to-blue-600/20 border-cyan-400/50 text-cyan-200 shadow-lg shadow-cyan-950/50'
                    : 'bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-700 dark:bg-slate-900/70 dark:border-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Moon className="w-4 h-4" />
                NOC Obsidian Dark
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-sky-500/15 border-sky-500/50 text-sky-800 shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-700 dark:bg-slate-900/70 dark:border-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Sun className="w-4 h-4" />
                High-Contrast Light
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="settings-refresh-interval"
              className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block"
            >
              Chu kỳ đồng bộ dữ liệu tự động (Polling Interval)
            </label>
            <select
              id="settings-refresh-interval"
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-200 font-mono focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
            >
              <option value={15}>15 giây (Realtime NOC)</option>
              <option value={30}>30 giây (Mặc định khuyến nghị)</option>
              <option value={60}>60 giây (Tiết kiệm băng thông)</option>
              <option value={120}>120 giây (2 phút)</option>
              <option value={0}>Chỉ cập nhật thủ công (Manual)</option>
            </select>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tự động dọn dẹp bộ đếm khi unmount và hủy các request trùng lặp đang chờ.
            </p>
          </div>
        </section>

        {/* 2. Dashboard Preferences */}
        <section className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center gap-2">
            <Network className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Dashboard &amp; API Preferences
            </h3>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  Chế độ bắt buộc Backend API (Strict API Mode)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Mặc định (
                  <code className="font-mono text-sky-700 dark:text-cyan-300">
                    VITE_STRICT_BACKEND={String(ENV_STRICT_DEFAULT)}
                  </code>
                  ): tự động dự phòng luồng dữ liệu cơ sở nếu Backend chưa khởi chạy.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStrictBackend(!strictBackend)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all shrink-0 cursor-pointer ${
                  strictBackend
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-700 dark:bg-emerald-500/20 dark:border-emerald-400/45 dark:text-emerald-300'
                    : 'bg-sky-500/15 border-sky-500/45 text-sky-800 dark:bg-cyan-500/20 dark:border-cyan-400/45 dark:text-cyan-200'
                }`}
              >
                {strictBackend ? 'Strict Backend' : 'Auto-Resilient'}
              </button>
            </div>
          </div>

          <div className="space-y-3 text-xs sm:text-sm">
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 dark:bg-slate-900/60 dark:hover:bg-slate-900/80 border border-slate-200 dark:border-slate-800 cursor-pointer transition-colors">
              <span className="text-slate-800 dark:text-slate-200 font-medium">
                Thu gọn khoảng cách dòng trong bảng Services
              </span>
              <input
                type="checkbox"
                checked={Boolean(preferences.compactTables)}
                onChange={(e) => updatePreferences({ compactTables: e.target.checked })}
                className="w-4 h-4 accent-sky-600 dark:accent-cyan-500"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100/80 dark:bg-slate-900/60 dark:hover:bg-slate-900/80 border border-slate-200 dark:border-slate-800 cursor-pointer transition-colors">
              <span className="text-slate-800 dark:text-slate-200 font-medium">
                Làm nổi bật dòng dịch vụ Degraded / Outage
              </span>
              <input
                type="checkbox"
                checked={Boolean(preferences.highlightDegradedRows)}
                onChange={(e) => updatePreferences({ highlightDegradedRows: e.target.checked })}
                className="w-4 h-4 accent-sky-600 dark:accent-cyan-500"
              />
            </label>
          </div>
        </section>

        {/* 3. API Connection Status */}
        <section className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              API Connection Status
            </h3>
          </div>

          <div className="space-y-2.5 text-xs font-mono">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">VITE_API_BASE_URL:</span>
              <span className="text-sky-700 dark:text-cyan-300 font-semibold break-all">
                {ENV_API_URL}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">Request Timeout:</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">
                {ENV_API_TIMEOUT} ms
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">Connection State:</span>
              <span className="text-sky-700 dark:text-cyan-300 uppercase font-bold">
                {connectionStatus}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400">Last Sync:</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">
                {formatDateTime(lastUpdated)}
              </span>
            </div>
          </div>

          {connectionError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
              {connectionError}
            </div>
          )}

          <div className="pt-1">
            <button
              type="button"
              onClick={handleTestBackendConnection}
              disabled={pingLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 dark:from-cyan-500 dark:to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-50 text-white dark:text-slate-950 font-bold text-xs shadow-md shadow-sky-500/20 dark:shadow-lg dark:shadow-cyan-500/20 transition-all cursor-pointer"
            >
              {pingLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Wifi className="w-4 h-4" />
              )}
              Kiểm tra kết nối Backend API
            </button>
          </div>

          {pingResult && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                pingResult.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              }`}
            >
              {pingResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{pingResult.message}</span>
            </div>
          )}
        </section>

        {/* 4. Application Information */}
        <section className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Application Information
            </h3>
          </div>

          <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/75 border border-sky-500/25 dark:border-cyan-500/20">
            <BrandLogo size="lg" showGlow={true} />
            <div>
              <div className="text-sm font-extrabold text-slate-900 dark:text-white tracking-wide">
                CLOUD OUTAGE RADAR
              </div>
              <div className="text-xs text-sky-700 dark:text-cyan-300 font-medium">
                Global Cloud Infrastructure &amp; SaaS Service Intelligence
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/80">
              <span className="text-slate-500 dark:text-slate-400">Đề tài hệ thống:</span>
              <span className="text-slate-800 dark:text-slate-200 text-right font-semibold">
                Cloud &amp; SaaS Outage Intelligence Radar
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/80">
              <span className="text-slate-500 dark:text-slate-400">Phân hệ:</span>
              <span className="text-sky-700 dark:text-cyan-300 font-semibold">
                Frontend NOC Command Center &amp; Docker UI
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/80">
              <span className="text-slate-500 dark:text-slate-400">Công nghệ:</span>
              <span className="font-mono text-slate-700 dark:text-slate-200 text-right">
                React 18 • Vite • Tailwind • Leaflet • React Flow • Recharts
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-500 dark:text-slate-400">Triển khai:</span>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                Docker Multi-Stage + Nginx Alpine
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Bảo mật phía Client: Không lưu trữ API Secret, Token Telegram/ntfy hoặc mật khẩu hệ thống trong trình duyệt.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
