import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  History,
  RotateCcw,
  Search,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { monitoringApi, toProviderSlug } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';
import { SEVERITY_META } from '../utils/statusHelper.js';
import { formatDateTime, formatDuration } from '../utils/formatDate.js';

export default function IncidentHistory() {
  const [searchQuery, setSearchQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 6;

  const fetchHistory = useCallback(async ({ signal }) => {
    const rows = await monitoringApi.getIncidents({ signal });
    return [...rows].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
  }, []);

  const { data: incidentsData, loading, error, retry } = useMonitoringResource(fetchHistory, []);
  const incidents = incidentsData || [];

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, providerFilter, severityFilter, statusFilter]);

  const providerOptions = useMemo(() => {
    const map = new Map();
    incidents.forEach((inc) => {
      const key = toProviderSlug(inc.providerName) || inc.providerId;
      if (key && key !== 'unknown' && !map.has(key)) {
        map.set(key, inc.providerName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [incidents]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      const incKey = toProviderSlug(inc.providerName) || inc.providerId;
      const matchProvider =
        providerFilter === 'all' ||
        incKey === providerFilter ||
        inc.providerId === providerFilter;
      const matchSeverity = severityFilter === 'all' || inc.severity === severityFilter;
      const matchStatus =
        statusFilter === 'all' ||
        String(inc.status).toLowerCase() === statusFilter.toLowerCase();
      const matchQuery =
        !q ||
        inc.id.toLowerCase().includes(q) ||
        inc.title.toLowerCase().includes(q) ||
        inc.providerName.toLowerCase().includes(q);
      return matchProvider && matchSeverity && matchStatus && matchQuery;
    });
  }, [incidents, searchQuery, providerFilter, severityFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredHistory.slice(start, start + pageSize);
  }, [filteredHistory, currentPage]);

  const resetFilters = () => {
    setSearchQuery('');
    setProviderFilter('all');
    setSeverityFilter('all');
    setStatusFilter('all');
  };

  if (loading && !incidentsData) {
    return <Loading message="Đang tải nhật ký lịch sử sự cố (Incident History)..." />;
  }

  if (error && !incidentsData) {
    return (
      <ErrorState
        title="Không thể tải lịch sử sự cố"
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
            <History className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
            Incident History Log
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Tra cứu lịch sử sự cố Cloud &amp; SaaS, thời điểm bắt đầu, thời điểm khôi phục và tổng thời lượng.
          </p>
        </div>
        <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-noc-surface border border-slate-200 dark:border-slate-800 px-3.5 py-1.5 rounded-xl">
          Tổng cộng: {filteredHistory.length} bản ghi
        </span>
      </div>

      {/* Search & Filters */}
      <div className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo Incident ID, tiêu đề sự cố hoặc tên nhà cung cấp..."
            className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Tất cả Providers</option>
            {providerOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Mọi Status</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="identified">Identified</option>
            <option value="monitoring">Monitoring</option>
            <option value="resolved">Resolved</option>
          </select>

          {(searchQuery ||
            providerFilter !== 'all' ||
            severityFilter !== 'all' ||
            statusFilter !== 'all') && (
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

      {filteredHistory.length === 0 ? (
        <EmptyState
          title="Không tìm thấy lịch sử sự cố"
          description="Không có bản ghi sự cố nào khớp với điều kiện lọc hiện tại."
          actionLabel="Đặt lại bộ lọc"
          onAction={resetFilters}
        />
      ) : (
        <div className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-[#0a1426] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  <th className="px-4 py-3.5">Incident ID</th>
                  <th className="px-4 py-3.5">Provider</th>
                  <th className="px-4 py-3.5">Incident Title</th>
                  <th className="px-4 py-3.5">Severity</th>
                  <th className="px-4 py-3.5">Start Time</th>
                  <th className="px-4 py-3.5">Resolved Time</th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-xs sm:text-sm">
                {paginatedRows.map((inc) => (
                  <tr
                    key={inc.id}
                    className="hover:bg-sky-500/[0.05] dark:hover:bg-cyan-500/[0.04] transition-colors"
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-sky-700 dark:text-cyan-300 whitespace-nowrap">
                      <Link
                        to={`/incidents?selected=${encodeURIComponent(inc.id)}`}
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        {inc.id}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {inc.providerName}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100 min-w-[260px]">
                      {inc.title}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge severity={inc.severity} size="xs" />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDateTime(inc.startedAt)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {inc.resolvedAt ? formatDateTime(inc.resolvedAt) : 'Đang xử lý'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {formatDuration(inc.startedAt, inc.resolvedAt, inc.duration)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge incidentStatus={inc.status} size="xs" />
                    </td>
                  </tr>
                ))}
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
