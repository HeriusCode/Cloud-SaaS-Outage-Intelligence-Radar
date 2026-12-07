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
      // keep current item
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
    return <Loading message="Đang tải danh mục dịch vụ Cloud & SaaS..." />;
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <Server className="w-5 h-5 text-cyan-400" />
            Cloud &amp; SaaS Service Telemetry Catalog
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Theo dõi trạng thái endpoint, độ trễ phản hồi và vùng hạ tầng triển khai trên toàn cầu.
          </p>
        </div>
        <span className="text-xs font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-400/25 px-3 py-1.5 rounded-xl">
          Showing {filteredServices.length} / {services.length} endpoints
        </span>
      </div>

      {/* Search & Filters */}
      <div className="noc-card border border-slate-800/90 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm tên dịch vụ, nhà cung cấp hoặc region (vd: EC2, Cloudflare, Tokyo, us-east-1)..."
            className="w-full bg-[#0b1528] border border-slate-700/80 rounded-xl pl-10 pr-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            aria-label="Lọc theo Provider"
            className="bg-[#0b1528] border border-slate-700/80 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-400"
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
            className="bg-[#0b1528] border border-slate-700/80 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-400"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-semibold text-cyan-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {filteredServices.length === 0 ? (
        <EmptyState
          title="Không tìm thấy dịch vụ nào"
          description="Không có dịch vụ Cloud/SaaS khớp với từ khóa hoặc bộ lọc đã chọn."
          actionLabel="Đặt lại bộ lọc"
          onAction={resetFilters}
        />
      ) : (
        <div className="noc-card border border-slate-800/90 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0a1426] border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3.5">Provider</th>
                  <th className="px-4 py-3.5">Service Name</th>
                  <th className="px-4 py-3.5">Region</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Response Time</th>
                  <th className="px-4 py-3.5">Last Checked</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs sm:text-sm">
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
                      ? 'bg-amber-400'
                      : 'bg-emerald-400';

                  return (
                    <tr
                      key={svc.id}
                      className={`transition-colors hover:bg-cyan-500/[0.04] ${
                        highlight ? 'bg-rose-500/[0.035]' : ''
                      }`}
                    >
                      <td className={`${cellPad} whitespace-nowrap`}>
                        <Link
                          to={`/providers/${encodeURIComponent(svc.providerId)}`}
                          className="inline-flex items-center gap-2.5 font-semibold text-cyan-300 hover:text-cyan-200"
                        >
                          <ProviderEmblem
                            providerId={svc.providerId}
                            name={svc.providerName}
                            className="w-7 h-7"
                          />
                          <span>{svc.providerName}</span>
                        </Link>
                      </td>
                      <td className={`${cellPad} font-semibold text-slate-100`}>
                        {svc.serviceName}
                      </td>
                      <td className={`${cellPad} font-mono text-xs text-slate-300 whitespace-nowrap`}>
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
                                  ? 'text-rose-400'
                                  : svc.responseTime > 200
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {svc.responseTime} ms
                            </span>
                            <div className="hidden sm:block w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${barColor}`}
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500">Pending</span>
                        )}
                      </td>
                      <td className={`${cellPad} text-xs text-slate-400 font-mono whitespace-nowrap`}>
                        {formatRelativeTime(svc.lastChecked)}
                      </td>
                      <td className={`${cellPad} text-right whitespace-nowrap`}>
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(svc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0c172c] hover:bg-cyan-500/20 border border-slate-700/80 hover:border-cyan-400/45 text-xs font-semibold text-cyan-300 transition-all cursor-pointer"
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
          <div className="px-4 py-3 bg-[#091224] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <span>Số dòng / trang:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="bg-[#050a15] border border-slate-700 rounded-lg px-2 py-1 text-slate-200 font-mono"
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
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0c172c] border border-slate-700/80 text-slate-200 disabled:opacity-40 hover:border-cyan-400/40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Trước
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0c172c] border border-slate-700/80 text-slate-200 disabled:opacity-40 hover:border-cyan-400/40 cursor-pointer"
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
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedService(null)}
        >
          <div
            className="noc-card border border-cyan-400/35 rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div className="flex items-center gap-3">
                <ProviderEmblem
                  providerId={selectedService.providerId}
                  name={selectedService.providerName}
                  className="w-11 h-11"
                />
                <div>
                  <span className="text-xs font-mono text-cyan-400">
                    {selectedService.providerName}
                  </span>
                  <h3 className="text-base font-bold text-white mt-0.5">
                    {selectedService.serviceName}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
                aria-label="Đóng cửa sổ chi tiết"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading && (
              <p className="text-xs text-cyan-300 font-mono">Đang đồng bộ thông số mới nhất...</p>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl noc-subsurface border border-slate-800">
                <span className="text-slate-400 block">Trạng thái hiện tại</span>
                <div className="mt-1.5">
                  <StatusBadge status={selectedService.status} />
                </div>
              </div>
              <div className="p-3 rounded-xl noc-subsurface border border-slate-800">
                <span className="text-slate-400 block">Response Time</span>
                <span className="mt-1.5 block text-base font-mono font-bold text-cyan-300">
                  {selectedService.responseTime !== null
                    ? `${selectedService.responseTime} ms`
                    : 'Pending'}
                </span>
              </div>
              <div className="p-3 rounded-xl noc-subsurface border border-slate-800">
                <span className="text-slate-400 block">Vùng triển khai (Region)</span>
                <span className="mt-1 block font-mono text-slate-200">
                  {selectedService.region}
                </span>
              </div>
              <div className="p-3 rounded-xl noc-subsurface border border-slate-800">
                <span className="text-slate-400 block">Phương thức đo kiểm</span>
                <span className="mt-1 block font-mono text-slate-200">
                  {selectedService.endpointType || 'Active Probe'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl noc-subsurface border border-slate-800 text-xs space-y-1.5">
              <div className="flex justify-between text-slate-400">
                <span>Service Endpoint ID:</span>
                <span className="font-mono text-slate-200">{selectedService.id}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Kiểm tra gần nhất:</span>
                <span className="font-mono text-slate-200">
                  {formatDateTime(selectedService.lastChecked)}
                </span>
              </div>
              {selectedService.description && (
                <p className="pt-2 border-t border-slate-800 text-slate-300 leading-relaxed">
                  {selectedService.description}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Link
                to={`/providers/${encodeURIComponent(selectedService.providerId)}`}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-bold"
              >
                Hồ sơ {selectedService.providerName}
              </Link>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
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
