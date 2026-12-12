import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Info,
  RotateCcw,
  Search,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { monitoringApi } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';
import { SEVERITY_META } from '../utils/statusHelper.js';
import { formatDateTime } from '../utils/formatDate.js';

export default function Alerts() {
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [ackFilter, setAckFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [localAckIds, setLocalAckIds] = useState(() => new Set());
  const pageSize = 6;

  const fetchAlerts = useCallback(async ({ signal }) => {
    return monitoringApi.getAlerts({ signal });
  }, []);

  const { data: alertsData, loading, error, retry } = useMonitoringResource(fetchAlerts, []);
  const alerts = alertsData || [];

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, severityFilter, ackFilter]);

  const enrichedAlerts = useMemo(() => {
    return alerts.map((a) => ({
      ...a,
      effectiveAck: localAckIds.has(a.id) ? 'Acknowledged' : a.acknowledgementStatus,
    }));
  }, [alerts, localAckIds]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedAlerts.filter((a) => {
      const matchSev = severityFilter === 'all' || a.severity === severityFilter;
      const matchAck =
        ackFilter === 'all' ||
        a.effectiveAck.toLowerCase() === ackFilter.toLowerCase();
      const matchQuery =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.providerName.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q);
      return matchSev && matchAck && matchQuery;
    });
  }, [enrichedAlerts, searchQuery, severityFilter, ackFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAlerts.length / pageSize));
  const paginatedAlerts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAlerts.slice(start, start + pageSize);
  }, [filteredAlerts, currentPage]);

  const toggleLocalAck = (id) => {
    setLocalAckIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSeverityFilter('all');
    setAckFilter('all');
  };

  if (loading && !alertsData) {
    return <Loading message="Đang tải danh sách lịch sử cảnh báo (Alert Management)..." />;
  }

  if (error && !alertsData) {
    return (
      <ErrorState
        title="Không thể tải danh sách cảnh báo"
        message={error}
        onRetry={retry}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Bell className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
            Alert Management &amp; Dispatch History
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Giám sát lịch sử phát cảnh báo, trạng thái chuyển phát và xác nhận xử lý từ đội vận hành NOC.
          </p>
        </div>
      </div>

      {/* Architecture Notice */}
      <div className="noc-card bg-sky-50/80 dark:bg-cyan-500/5 border border-sky-300/70 dark:border-cyan-500/25 rounded-2xl px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
        <Info className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0 mt-0.5" />
        <span>
          <strong>Phân tách trách nhiệm hệ thống:</strong> Frontend chỉ đọc lịch sử cảnh báo qua{' '}
          <code className="text-sky-700 dark:text-cyan-300 font-mono font-semibold">
            GET /api/alerts
          </code>
          . Tác vụ gửi thông báo tới Telegram, ntfy hoặc Webhook do Backend &amp; DevOps đảm nhiệm để bảo mật khóa kết nối.
        </span>
      </div>

      {/* Filters */}
      <div className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tiêu đề cảnh báo, nội dung hoặc nhà cung cấp..."
            className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Tất cả Severity</option>
            {Object.values(SEVERITY_META).map((sev) => (
              <option key={sev.key} value={sev.key}>
                {sev.label}
              </option>
            ))}
          </select>

          <select
            value={ackFilter}
            onChange={(e) => setAckFilter(e.target.value)}
            className="bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Mọi trạng thái xác nhận</option>
            <option value="unacknowledged">Unacknowledged (Chưa xác nhận)</option>
            <option value="acknowledged">Acknowledged (Đã xác nhận)</option>
          </select>

          {(searchQuery || severityFilter !== 'all' || ackFilter !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-cyan-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {filteredAlerts.length === 0 ? (
        <EmptyState
          title="Không có cảnh báo nào"
          description="Không tìm thấy cảnh báo khớp điều kiện lọc hiện tại."
          actionLabel="Đặt lại bộ lọc"
          onAction={resetFilters}
        />
      ) : (
        <div className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-[#0a1426] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  <th className="px-4 py-3.5">Alert Title &amp; Message</th>
                  <th className="px-4 py-3.5">Provider</th>
                  <th className="px-4 py-3.5">Severity</th>
                  <th className="px-4 py-3.5">Created At</th>
                  <th className="px-4 py-3.5">Delivery Status</th>
                  <th className="px-4 py-3.5">Acknowledgement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-xs sm:text-sm">
                {paginatedAlerts.map((alert) => {
                  const isAck = String(alert.effectiveAck).toLowerCase() === 'acknowledged';
                  const statusLower = String(alert.deliveryStatus).toLowerCase();
                  const isDelivered = ['delivered', 'sent', 'ok', 'success'].includes(statusLower);
                  const isFailed = ['failed', 'error', 'timeout'].includes(statusLower);

                  return (
                    <tr
                      key={alert.id}
                      className="hover:bg-sky-500/[0.05] dark:hover:bg-cyan-500/[0.04] transition-colors"
                    >
                      <td className="px-4 py-3.5 max-w-sm">
                        <div className="font-bold text-slate-900 dark:text-slate-100 break-words">
                          {alert.title}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed whitespace-pre-line break-words">
                          {alert.message}
                        </p>
                        <span
                          className="inline-block mt-1 text-[11px] font-mono text-slate-500 max-w-[280px] truncate align-bottom"
                          title={
                            alert.recipient
                              ? `#${alert.id} • ${alert.channel} (${alert.recipient})`
                              : `#${alert.id} • ${alert.channel}`
                          }
                        >
                          #{alert.id} • {alert.channel}
                          {alert.recipient ? ` • ${alert.recipient}` : ''}
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5 font-semibold text-sky-700 dark:text-cyan-300 whitespace-nowrap">
                        {alert.providerName}
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap">
                        <StatusBadge severity={alert.severity} size="xs" />
                      </td>
                      <td className="px-3.5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDateTime(alert.createdAt)}
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            isDelivered
                              ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/35 dark:text-emerald-400'
                              : isFailed
                              ? 'bg-rose-500/15 text-rose-700 border-rose-500/35 dark:text-rose-400'
                              : 'bg-amber-500/15 text-amber-700 border-amber-500/35 dark:text-amber-300'
                          }`}
                        >
                          {alert.deliveryStatus}
                        </span>
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleLocalAck(alert.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            isAck
                              ? 'bg-sky-500/15 text-sky-800 border-sky-400/45 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/35'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200 dark:bg-slate-900/90 dark:text-slate-300 dark:border-slate-700 dark:hover:border-cyan-500/40'
                          }`}
                          title="Đánh dấu trạng thái xem cảnh báo trên phiên làm việc"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          {alert.effectiveAck}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 bg-slate-50/90 dark:bg-[#0a1426]/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>
              Trang <strong className="text-slate-900 dark:text-slate-200">{currentPage}</strong> / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Trước
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                Sau
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
