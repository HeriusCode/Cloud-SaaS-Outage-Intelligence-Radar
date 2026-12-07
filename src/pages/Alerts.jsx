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
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Bell className="w-5 h-5 text-cyan-400" />
            Alert Management &amp; Dispatch History
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Giám sát lịch sử phát cảnh báo, trạng thái chuyển phát và xác nhận xử lý từ đội vận hành NOC.
          </p>
        </div>
      </div>

      {/* Architecture Notice */}
      <div className="noc-card bg-cyan-500/5 border border-cyan-500/25 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-slate-300">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <span>
          <strong>Phân tách trách nhiệm hệ thống:</strong> Frontend chỉ đọc lịch sử cảnh báo qua{' '}
          <code className="text-cyan-300 font-mono">GET /api/alerts</code>. Tác vụ gửi thông báo tới Telegram, ntfy hoặc Webhook do Backend &amp; DevOps đảm nhiệm để bảo mật khóa kết nối.
        </span>
      </div>

      {/* Filters */}
      <div className="noc-card bg-noc-surface border border-noc-border rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tiêu đề cảnh báo, nội dung hoặc nhà cung cấp..."
            className="w-full bg-noc-panel border border-noc-border rounded-lg pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="bg-noc-panel border border-noc-border rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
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
            className="bg-noc-panel border border-noc-border rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="all">Mọi trạng thái xác nhận</option>
            <option value="unacknowledged">Unacknowledged (Chưa xác nhận)</option>
            <option value="acknowledged">Acknowledged (Đã xác nhận)</option>
          </select>

          {(searchQuery || severityFilter !== 'all' || ackFilter !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-noc-elevated border border-noc-border text-xs text-cyan-300"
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
        <div className="noc-card bg-noc-surface border border-noc-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-noc-panel border-b border-noc-border text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Alert Title &amp; Message</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Created At</th>
                  <th className="px-4 py-3">Delivery Status</th>
                  <th className="px-4 py-3">Acknowledgement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-noc-border/70 text-xs sm:text-sm">
                {paginatedAlerts.map((alert) => {
                  const isAck = String(alert.effectiveAck).toLowerCase() === 'acknowledged';
                  const isDelivered = String(alert.deliveryStatus).toLowerCase() === 'delivered';

                  return (
                    <tr key={alert.id} className="hover:bg-noc-panel/60 transition-colors">
                      <td className="px-4 py-3.5 max-w-md">
                        <div className="font-semibold text-slate-100">{alert.title}</div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          {alert.message}
                        </p>
                        <span className="inline-block mt-1 text-[11px] font-mono text-slate-500">
                          {alert.id} • {alert.channel}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-cyan-300 whitespace-nowrap">
                        {alert.providerName}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge severity={alert.severity} size="xs" />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-300 whitespace-nowrap">
                        {formatDateTime(alert.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            isDelivered
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {alert.deliveryStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => toggleLocalAck(alert.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                            isAck
                              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                              : 'bg-noc-panel text-slate-300 border-noc-border hover:border-cyan-500/40'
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

          <div className="px-4 py-3 bg-noc-panel/60 border-t border-noc-border flex items-center justify-between text-xs text-slate-400">
            <span>
              Trang <strong className="text-slate-200">{currentPage}</strong> / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-noc-surface border border-noc-border text-slate-200 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                Trước
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-noc-surface border border-noc-border text-slate-200 disabled:opacity-40"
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
