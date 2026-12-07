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
import { monitoringApi } from '../services/api.js';
import { useMonitoring, useMonitoringResource } from '../hooks/useMonitoring.js';
import { STATUS_META } from '../utils/statusHelper.js';
import { formatDateTime, formatRelativeTime } from '../utils/formatDate.js';

export default function Services() {
  const { preferences } = useMonitoring();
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

  // Tự động quay về trang 1 khi thay đổi điều kiện tìm kiếm / lọc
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
      // Giữ thông tin từ dòng hiện tại nếu endpoint chi tiết chưa phản hồi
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
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Server className="w-5 h-5 text-cyan-400" />
            Cloud &amp; SaaS Services Directory
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Theo dõi trạng thái hoạt động, thời gian phản hồi và vùng triển khai của từng dịch vụ.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-400 bg-noc-surface border border-noc-border px-3 py-1.5 rounded-lg">
          Hiển thị {filteredServices.length} / {services.length} dịch vụ
        </span>
      </div>

      {/* Search & Filters */}
      <div className="noc-card bg-noc-surface border border-noc-border rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên dịch vụ, nhà cung cấp hoặc region (vd: EC2, Cloudflare, us-east-1)..."
            className="w-full bg-noc-panel border border-noc-border rounded-lg pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            aria-label="Lọc theo Provider"
            className="bg-noc-panel border border-noc-border rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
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
            className="bg-noc-panel border border-noc-border rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-noc-elevated hover:bg-slate-700 border border-noc-border text-xs text-cyan-300 transition-colors"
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
        <div className="noc-card bg-noc-surface border border-noc-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-noc-panel border-b border-noc-border text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Service Name</th>
                  <th className="px-4 py-3">Region</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Response Time</th>
                  <th className="px-4 py-3">Last Checked</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-noc-border/70 text-xs sm:text-sm">
                {paginatedServices.map((svc) => {
                  const highlight =
                    preferences.highlightDegradedRows &&
                    (svc.status === 'outage' || svc.status === 'degraded');

                  return (
                    <tr
                      key={svc.id}
                      className={`transition-colors hover:bg-noc-panel/60 ${
                        highlight ? 'bg-red-500/[0.03]' : ''
                      }`}
                    >
                      <td className={`${cellPad} font-medium text-cyan-300 whitespace-nowrap`}>
                        <Link
                          to={`/providers/${encodeURIComponent(svc.providerId)}`}
                          className="hover:underline"
                        >
                          {svc.providerName}
                        </Link>
                      </td>
                      <td className={`${cellPad} font-medium text-slate-100`}>
                        <div className="flex items-center gap-2">
                          <span>{svc.serviceName}</span>
                          {svc.isDemo && (
                            <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              DEMO
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={`${cellPad} font-mono text-xs text-slate-300 whitespace-nowrap`}>
                        {svc.region}
                      </td>
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <StatusBadge status={svc.status} size="xs" />
                      </td>
                      <td className={`${cellPad} font-mono whitespace-nowrap`}>
                        {svc.responseTime !== null && svc.responseTime !== undefined ? (
                          <span
                            className={
                              svc.responseTime > 350
                                ? 'text-red-400 font-semibold'
                                : svc.responseTime > 200
                                ? 'text-amber-400 font-semibold'
                                : 'text-emerald-400'
                            }
                          >
                            {svc.responseTime} ms
                          </span>
                        ) : (
                          <span className="text-slate-500">N/A</span>
                        )}
                      </td>
                      <td className={`${cellPad} text-xs text-slate-400 font-mono whitespace-nowrap`}>
                        {formatRelativeTime(svc.lastChecked)}
                      </td>
                      <td className={`${cellPad} text-right whitespace-nowrap`}>
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(svc)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-noc-panel hover:bg-cyan-500/20 border border-noc-border hover:border-cyan-500/40 text-xs font-medium text-cyan-300 transition-colors"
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
          <div className="px-4 py-3 bg-noc-panel/60 border-t border-noc-border flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span>Số dòng / trang:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="bg-noc-bg border border-noc-border rounded px-2 py-1 text-slate-200 font-mono"
              >
                <option value={5}>5</option>
                <option value={8}>8</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
              </select>
              <span>
                • Trang <strong className="text-slate-200">{currentPage}</strong> / {totalPages}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-noc-surface border border-noc-border text-slate-200 disabled:opacity-40 hover:border-cyan-500/40"
              >
                <ChevronLeft className="w-4 h-4" />
                Trước
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-noc-surface border border-noc-border text-slate-200 disabled:opacity-40 hover:border-cyan-500/40"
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
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedService(null)}
        >
          <div
            className="noc-card bg-noc-surface border border-noc-border rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-noc-border pb-3">
              <div>
                <span className="text-xs font-mono text-cyan-400">
                  {selectedService.providerName}
                </span>
                <h3 className="text-base font-bold text-slate-100 mt-0.5">
                  {selectedService.serviceName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-noc-panel"
                aria-label="Đóng cửa sổ chi tiết"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading ? (
              <p className="text-xs text-cyan-300 font-mono">Đang đồng bộ thông tin chi tiết...</p>
            ) : null}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-noc-panel border border-noc-border">
                <span className="text-slate-400 block">Trạng thái hiện tại</span>
                <div className="mt-1.5">
                  <StatusBadge status={selectedService.status} />
                </div>
              </div>
              <div className="p-3 rounded-lg bg-noc-panel border border-noc-border">
                <span className="text-slate-400 block">Response Time</span>
                <span className="mt-1.5 block text-base font-mono font-bold text-cyan-300">
                  {selectedService.responseTime !== null
                    ? `${selectedService.responseTime} ms`
                    : 'Chưa có số liệu'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-noc-panel border border-noc-border">
                <span className="text-slate-400 block">Vùng triển khai (Region)</span>
                <span className="mt-1 block font-mono text-slate-200">
                  {selectedService.region}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-noc-panel border border-noc-border">
                <span className="text-slate-400 block">Phương thức kiểm tra</span>
                <span className="mt-1 block font-mono text-slate-200">
                  {selectedService.endpointType || 'Backend Probe'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-noc-panel border border-noc-border text-xs space-y-1.5">
              <div className="flex justify-between text-slate-400">
                <span>Service ID:</span>
                <span className="font-mono text-slate-200">{selectedService.id}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Kiểm tra gần nhất:</span>
                <span className="font-mono text-slate-200">
                  {formatDateTime(selectedService.lastChecked)}
                </span>
              </div>
              {selectedService.description && (
                <p className="pt-2 border-t border-noc-border text-slate-300 leading-relaxed">
                  {selectedService.description}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Link
                to={`/providers/${encodeURIComponent(selectedService.providerId)}`}
                className="px-3.5 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 text-xs font-semibold"
              >
                Xem trang {selectedService.providerName}
              </Link>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="px-3.5 py-2 rounded-lg bg-noc-panel hover:bg-noc-elevated border border-noc-border text-slate-200 text-xs font-medium"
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
