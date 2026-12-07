import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  FlaskConical,
  Moon,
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
  ENV_DEMO_DEFAULT,
  monitoringApi,
  parseApiError,
} from '../services/api.js';
import { formatDateTime } from '../utils/formatDate.js';

export default function Settings() {
  const {
    demoMode,
    setDemoMode,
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
        <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-cyan-400" />
          System Settings &amp; Configuration
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
          Thiết lập giao diện NOC, chu kỳ làm mới dữ liệu và kiểm tra trạng thái kết nối Backend API. Không lưu trữ khóa bí mật hay mật khẩu trên trình duyệt.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Theme & Refresh Interval */}
        <section className="noc-card bg-noc-surface border border-noc-border rounded-xl p-5 space-y-5">
          <div className="border-b border-noc-border pb-3 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-100">
              Theme &amp; Refresh Interval
            </h3>
          </div>

          {/* Theme Toggle */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 block">
              Chế độ giao diện (Theme)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                  theme === 'dark'
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                    : 'bg-noc-panel border-noc-border text-slate-400 hover:text-slate-200'
                }`}
              >
                <Moon className="w-4 h-4" />
                NOC Dark Mode (Khuyên dùng)
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                  theme === 'light'
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700'
                    : 'bg-noc-panel border-noc-border text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="w-4 h-4" />
                High-Contrast Light
              </button>
            </div>
          </div>

          {/* Refresh Interval */}
          <div className="space-y-2">
            <label
              htmlFor="settings-refresh-interval"
              className="text-xs font-semibold uppercase tracking-wider text-slate-400 block"
            >
              Chu kỳ làm mới dữ liệu tự động (Refresh Interval)
            </label>
            <select
              id="settings-refresh-interval"
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="w-full bg-noc-panel border border-noc-border rounded-lg px-3.5 py-2.5 text-xs sm:text-sm text-slate-200 font-mono focus:outline-none focus:border-cyan-500"
            >
              <option value={15}>15 giây (Giám sát tức thời)</option>
              <option value={30}>30 giây (Mặc định khuyến nghị)</option>
              <option value={60}>60 giây (Tiết kiệm băng thông)</option>
              <option value={120}>120 giây (2 phút)</option>
              <option value={0}>Tắt tự động làm mới (Chỉ làm mới thủ công)</option>
            </select>
            <p className="text-xs text-slate-400">
              Hệ thống tự động hủy interval khi chuyển trang và ngăn chặn gửi trùng lặp nhiều request cùng lúc.
            </p>
          </div>
        </section>

        {/* 2. Dashboard Preferences & Data Mode */}
        <section className="noc-card bg-noc-surface border border-noc-border rounded-xl p-5 space-y-5">
          <div className="border-b border-noc-border pb-3 flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-100">
              Dashboard Preferences &amp; Data Source Mode
            </h3>
          </div>

          {/* DEMO vs LIVE Toggle */}
          <div className="p-3.5 rounded-xl bg-noc-panel border border-noc-border space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs sm:text-sm font-semibold text-slate-100">
                  Chế độ dữ liệu DEMO (Fallback khi Backend chưa bật)
                </div>
                <div className="text-xs text-slate-400">
                  Giá trị mặc định từ biến môi trường:{' '}
                  <code className="font-mono text-cyan-300">
                    VITE_DEMO_MODE={String(ENV_DEMO_DEFAULT)}
                  </code>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDemoMode(!demoMode)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  demoMode
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                }`}
              >
                {demoMode ? 'Đang bật DEMO' : 'Đang dùng LIVE API'}
              </button>
            </div>
          </div>

          {/* Checkboxes */}
          <div className="space-y-3 text-xs sm:text-sm">
            <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-noc-panel/70 border border-noc-border cursor-pointer">
              <span className="text-slate-200">Hiển thị thanh cảnh báo khi ở chế độ DEMO</span>
              <input
                type="checkbox"
                checked={Boolean(preferences.showDemoBanner)}
                onChange={(e) => updatePreferences({ showDemoBanner: e.target.checked })}
                className="w-4 h-4 accent-cyan-500"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-noc-panel/70 border border-noc-border cursor-pointer">
              <span className="text-slate-200">Thu gọn khoảng cách dòng trong bảng Services</span>
              <input
                type="checkbox"
                checked={Boolean(preferences.compactTables)}
                onChange={(e) => updatePreferences({ compactTables: e.target.checked })}
                className="w-4 h-4 accent-cyan-500"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-noc-panel/70 border border-noc-border cursor-pointer">
              <span className="text-slate-200">Làm nổi bật dòng dịch vụ Degraded / Outage</span>
              <input
                type="checkbox"
                checked={Boolean(preferences.highlightDegradedRows)}
                onChange={(e) => updatePreferences({ highlightDegradedRows: e.target.checked })}
                className="w-4 h-4 accent-cyan-500"
              />
            </label>
          </div>
        </section>

        {/* 3. API Connection Status */}
        <section className="noc-card bg-noc-surface border border-noc-border rounded-xl p-5 space-y-4">
          <div className="border-b border-noc-border pb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-100">
              API Connection Status
            </h3>
          </div>

          <div className="space-y-2.5 text-xs font-mono">
            <div className="flex items-center justify-between p-3 rounded-lg bg-noc-panel border border-noc-border">
              <span className="text-slate-400">VITE_API_URL:</span>
              <span className="text-cyan-300 break-all">{ENV_API_URL}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-noc-panel border border-noc-border">
              <span className="text-slate-400">Request Timeout:</span>
              <span className="text-slate-200">{ENV_API_TIMEOUT} ms</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-noc-panel border border-noc-border">
              <span className="text-slate-400">Trạng thái phiên hiện tại:</span>
              <span className="text-slate-100 uppercase font-semibold">{connectionStatus}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-noc-panel border border-noc-border">
              <span className="text-slate-400">Đồng bộ gần nhất:</span>
              <span className="text-slate-200">{formatDateTime(lastUpdated)}</span>
            </div>
          </div>

          {connectionError && !demoMode && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {connectionError}
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleTestBackendConnection}
              disabled={pingLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-xs transition-colors"
            >
              {pingLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Wifi className="w-4 h-4" />
              )}
              Kiểm tra kết nối Backend thật ngay
            </button>
          </div>

          {pingResult && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                pingResult.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-red-500/10 border-red-500/30 text-red-300'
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
        <section className="noc-card bg-noc-surface border border-noc-border rounded-xl p-5 space-y-4">
          <div className="border-b border-noc-border pb-3 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-100">
              Application Information
            </h3>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between py-1.5 border-b border-noc-border/60">
              <span className="text-slate-400">Tên hệ thống:</span>
              <span className="font-semibold text-slate-100">CLOUD OUTAGE RADAR</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-noc-border/60">
              <span className="text-slate-400">Đề tài:</span>
              <span className="text-slate-200 text-right">
                Cloud &amp; SaaS Outage Intelligence Radar
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-noc-border/60">
              <span className="text-slate-400">Phân hệ đảm nhiệm:</span>
              <span className="text-cyan-300 font-medium">
                Thành viên 4 — Frontend NOC &amp; Docker UI
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-noc-border/60">
              <span className="text-slate-400">Stack công nghệ:</span>
              <span className="font-mono text-slate-200 text-right">
                React 18, Vite, Tailwind, Leaflet, React Flow, Recharts
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-400">Đóng gói triển khai:</span>
              <span className="font-mono text-emerald-400">
                Docker Multi-stage + Nginx Alpine
              </span>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-noc-panel/70 border border-noc-border text-xs text-slate-400 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Tuân thủ nguyên tắc bảo mật Frontend: Không lưu trữ API Secret, Token Telegram/ntfy hoặc thông tin đăng nhập cơ sở dữ liệu trong mã nguồn phía client.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
