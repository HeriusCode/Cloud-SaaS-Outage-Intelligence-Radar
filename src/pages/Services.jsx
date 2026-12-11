import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Search,
  Server,
  X,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ProviderEmblem } from '../assets/providerIcons.jsx';
import { monitoringApi } from '../services/api.js';
import { useMonitoring, useMonitoringResource } from '../hooks/useMonitoring.js';
import { STATUS_META } from '../utils/statusHelper.js';
import { formatDateTime, formatRelativeTime } from '../utils/formatDate.js';

export default function Services() {
  const { preferences, recentlyUpdatedIds } = useMonitoring();
  const [searchQuery, setSearchQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [selectedService, setSelectedService] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchServices = useCallback(async ({ signal }) => {
    return monitoringApi.getServices({ signal });
  }, []);

  const { data: servicesData, loading, error, retry } = useMonitoringResource(fetchServices, []);
  const services = servicesData || [];

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, providerFilter, statusFilter, pageSize]);

  const providerOptions = useMemo(() => {
    const map = new Map();
    services.forEach((s) => {
      if (!map.has(s.providerId)) map.set(s.providerId, s.providerName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((svc) => {
      const matchProvider = providerFilter === 'all' || svc.providerId === providerFilter;
      const matchStatus = statusFilter === 'all' || svc.status === statusFilter;
      const matchQuery =
        !q ||
        svc.serviceName.toLowerCase().includes(q) ||
        svc.providerName.toLowerCase().includes(q) ||
        svc.region.toLowerCase().includes(q);
      return matchProvider && matchStatus && matchQuery;
    });
  }, [services, searchQuery, providerFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredServices.length / pageSize));
  const paginatedServices = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredServices.slice(start, start + pageSize);
  }, [filteredServices, currentPage, pageSize]);

  const handleOpenDetail = async (service) => {
    setSelectedService(service);
    setDetailLoading(true);
    try {
      const fresh = await monitoringApi.getServiceById(service.id);
      if (fresh) setSelectedService(fresh);
    } catch {
      // Giữ bản ghi hiện có
    } finally {
      setDetailLoading(false);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setProviderFilter('all');
    setStatusFilter('all');
  };

  if (loading && !servicesData) {
    return <Loading message="Đang tải danh sách dịch vụ Cloud & SaaS..." />;
  }

  if (error && !servicesData) {
    return (
      <ErrorState
        title="Không thể tải danh sách dịch vụ"
        message={error}
        onRetry={retry}
      />
    );
  }

  const cellPad = preferences.compactTables ? 'px-4 py-2.5' : 'px-4 py-3.5';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Server className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
            Cloud &amp; SaaS Services Directory
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Theo dõi trạng thái hoạt động, thời gian phản hồi và vùng triển khai của từng dịch vụ.
          </p>
        </div>
        <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-noc-surface border border-slate-200 dark:border-slate-800 px-3.5 py-1.5 rounded-xl shadow-2xs dark:shadow-none">
          Hiển thị {filteredServices.length} / {services.length} endpoints
        </span>
      </div>

      {/* Search & Filters */}
      <div className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên dịch vụ, nhà cung cấp hoặc region (vd: EC2, Cloudflare, us-east-1)..."
            className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            aria-label="Lọc theo Provider"
            className="bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Tất cả Providers</option>
            {providerOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Lọc theo Status"
            className="bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Tất cả Status</option>
            {Object.values(STATUS_META).map((st) => (
              <option key={st.key} value={st.key}>
                {st.label}
              </option>
            ))}
          </select>

          {(searchQuery || providerFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-cyan-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Table or EmptyState */}
      {filteredServices.length === 0 ? (
        <EmptyState
          title="Không tìm thấy dịch vụ nào"
          description="Không có dịch vụ Cloud/SaaS khớp với từ khóa hoặc bộ lọc đã chọn."
          actionLabel="Đặt lại bộ lọc"
          onAction={resetFilters}
        />
      ) : (
        <div className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-[#0a1426] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  <th className="px-4 py-3.5">Provider</th>
                  <th className="px-4 py-3.5">Service Name</th>
                  <th className="px-4 py-3.5">Region</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Response Time</th>
                  <th className="px-4 py-3.5">Last Checked</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-xs sm:text-sm">
                {paginatedServices.map((svc) => {
                  const highlight =
                    preferences.highlightDegradedRows &&
                    (svc.status === 'outage' || svc.status === 'degraded');

                  const barPct =
                    svc.responseTime !== null && svc.responseTime !== undefined
                      ? Math.min(100, Math.max(10, Math.round((svc.responseTime / 600) * 100)))
                      : 0;

                  const barColor =
                    svc.responseTime > 350
                      ? 'bg-rose-500'
                      : svc.responseTime > 200
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-emerald-500 dark:bg-emerald-400';

                  const isFreshRow = recentlyUpdatedIds.has(svc.id);

                  return (
                    <tr
                      key={svc.id}
                      className={`transition-all duration-500 hover:bg-sky-500/[0.06] dark:hover:bg-cyan-500/[0.04] ${
                        isFreshRow
                          ? 'bg-emerald-500/[0.11] dark:bg-cyan-500/[0.11]'
                          : highlight
                          ? 'bg-rose-500/[0.05] dark:bg-rose-500/[0.035]'
                          : ''
                      }`}
                    >
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <Link
                          to={`/providers/${encodeURIComponent(svc.providerId)}`}
                          className="inline-flex items-center gap-2.5 font-semibold text-sky-700 hover:text-sky-600 dark:text-cyan-300 dark:hover:text-cyan-200"
                        >
                          <ProviderEmblem
                            providerId={svc.providerId}
                            name={svc.providerName}
                            className="w-7 h-7"
                          />
                          <span>{svc.providerName}</span>
                        </Link>
                      </td>
                      <td className={`${cellPad} font-semibold text-slate-900 dark:text-slate-100`}>
                        {svc.serviceName}
                      </td>
                      <td className={`${cellPad} font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap`}>
                        {svc.region}
                      </td>
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <StatusBadge status={svc.status} size="xs" />
                      </td>
                      <td className={`${cellPad} font-mono whitespace-nowrap`}>
                        {svc.responseTime !== null && svc.responseTime !== undefined ? (
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-16 font-semibold ${
                                svc.responseTime > 350
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : svc.responseTime > 200
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {svc.responseTime} ms
                            </span>
                            <div className="hidden sm:block w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                          </div>
                        ) : svc.lastChecked ? (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
                            Status Feed
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">N/A</span>
                        )}
                      </td>
                      <td className={`${cellPad} text-xs text-slate-500 dark:text-slate-400 font-mono whitespace-nowrap`}>
                        <div className="inline-flex items-center gap-1.5">
                          <span>{formatRelativeTime(svc.lastChecked)}</span>
                          {isFreshRow && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500 text-white dark:bg-cyan-400 dark:text-slate-950 text-[9px] font-extrabold uppercase animate-pulse">
                              LIVE
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`${cellPad} text-right whitespace-nowrap`}>
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(svc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-sky-500/15 dark:bg-slate-900/90 dark:hover:bg-cyan-500/20 border border-slate-200 hover:border-sky-400/50 dark:border-slate-700/80 dark:hover:border-cyan-400/45 text-xs font-semibold text-sky-700 dark:text-cyan-300 transition-all cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-4 py-3 bg-slate-50/90 dark:bg-[#0a1426]/80 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span>Số dòng / trang:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-200 font-mono"
              >
                <option value={5}>5</option>
                <option value={8}>8</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
              </select>
              <span>
                • Trang <strong className="text-slate-900 dark:text-slate-200">{currentPage}</strong> / {totalPages}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 disabled:opacity-40 hover:border-sky-400 dark:hover:border-cyan-500/40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Trước
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 disabled:opacity-40 hover:border-sky-400 dark:hover:border-cyan-500/40 cursor-pointer"
              >
                Sau
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Service Detail Modal */}
      {selectedService && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedService(null)}
        >
          <div
            className="noc-card border border-slate-200 dark:border-cyan-500/30 rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <ProviderEmblem
                  providerId={selectedService.providerId}
                  name={selectedService.providerName}
                  className="w-10 h-10"
                />
                <div>
                  <span className="text-xs font-mono font-semibold text-sky-700 dark:text-cyan-400">
                    {selectedService.providerName}
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {selectedService.serviceName}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Đóng cửa sổ chi tiết"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading ? (
              <p className="text-xs text-sky-700 dark:text-cyan-300 font-mono">
                Đang đồng bộ thông tin chi tiết...
              </p>
            ) : null}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 block">Trạng thái hiện tại</span>
                <div className="mt-1.5">
                  <StatusBadge status={selectedService.status} />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 block">Response Time</span>
                <span className="mt-1.5 block text-base font-mono font-bold text-sky-700 dark:text-cyan-300">
                  {selectedService.responseTime !== null
                    ? `${selectedService.responseTime} ms`
                    : 'Chưa có số liệu'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 block">Vùng triển khai (Region)</span>
                <span className="mt-1 block font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {selectedService.region}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400 block">Phương thức kiểm tra</span>
                <span className="mt-1 block font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {selectedService.endpointType || 'Active Probe'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Service ID:</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {selectedService.id}
                </span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Kiểm tra gần nhất:</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {formatDateTime(selectedService.lastChecked)}
                </span>
              </div>
              {selectedService.description && (
                <p className="pt-2 border-t border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selectedService.description}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <Link
                to={`/providers/${encodeURIComponent(selectedService.providerId)}`}
                className="px-4 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 dark:bg-cyan-500/15 dark:hover:bg-cyan-500/25 border border-sky-400/45 dark:border-cyan-500/35 text-sky-800 dark:text-cyan-300 text-xs font-bold"
              >
                Xem trang {selectedService.providerName}
              </Link>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
