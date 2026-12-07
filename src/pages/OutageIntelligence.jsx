import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  GitBranch,
  Globe,
  Info,
  Network,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { monitoringApi } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';
import { SEVERITY_META } from '../utils/statusHelper.js';
import { formatDateTime } from '../utils/formatDate.js';

export default function OutageIntelligence() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedParam = searchParams.get('selected');

  const [severityFilter, setSeverityFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(selectedParam || null);

  const fetchIncidents = useCallback(async ({ signal }) => {
    return monitoringApi.getIncidents({ signal });
  }, []);

  const { data: incidentsData, loading, error, retry } = useMonitoringResource(fetchIncidents, []);
  const incidents = incidentsData || [];

  useEffect(() => {
    if (selectedParam) {
      setSelectedId(selectedParam);
    }
  }, [selectedParam]);

  const providerOptions = useMemo(() => {
    const map = new Map();
    incidents.forEach((inc) => {
      if (!map.has(inc.providerId)) map.set(inc.providerId, inc.providerName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      const matchSeverity = severityFilter === 'all' || inc.severity === severityFilter;
      const matchProvider = providerFilter === 'all' || inc.providerId === providerFilter;
      const isResolved = String(inc.status).toLowerCase() === 'resolved';
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && !isResolved) ||
        (statusFilter === 'resolved' && isResolved);
      return matchSeverity && matchProvider && matchStatus;
    });
  }, [incidents, severityFilter, providerFilter, statusFilter]);

  const activeIncident = useMemo(() => {
    if (!filteredIncidents.length) return null;
    return filteredIncidents.find((i) => i.id === selectedId) || filteredIncidents[0];
  }, [filteredIncidents, selectedId]);

  const handleSelectIncident = (inc) => {
    setSelectedId(inc.id);
    setSearchParams({ selected: inc.id }, { replace: true });
  };

  const resetFilters = () => {
    setSeverityFilter('all');
    setProviderFilter('all');
    setStatusFilter('all');
  };

  if (loading && !incidentsData) {
    return <Loading message="Đang tải dữ liệu phân tích sự cố (Outage Intelligence)..." />;
  }

  if (error && !incidentsData) {
    return (
      <ErrorState
        title="Không thể tải dữ liệu Outage Intelligence"
        message={error}
        onRetry={retry}
      />
    );
  }

  const sources = activeIncident?.intelligenceSources || {};
  const publicSrc = sources.publicStatus || { available: false };
  const probeSrc = sources.activeProbe || { available: false };
  const depSrc = sources.dependencyAnalysis || { available: false };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-cyan-400" />
            Outage Intelligence &amp; Impact Correlation
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Đối chiếu dữ liệu sự cố từ nguồn công khai, kiểm tra chủ động và phân tích phụ thuộc của Backend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Lọc mức độ nghiêm trọng"
            className="bg-noc-surface border border-noc-border rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="all">Mọi mức độ (Severity)</option>
            {Object.values(SEVERITY_META).map((sev) => (
              <option key={sev.key} value={sev.key}>
                {sev.label}
              </option>
            ))}
          </select>

          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            aria-label="Lọc nhà cung cấp"
            className="bg-noc-surface border border-noc-border rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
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
            aria-label="Lọc trạng thái sự cố"
            className="bg-noc-surface border border-noc-border rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang diễn ra (Active)</option>
            <option value="resolved">Đã khắc phục (Resolved)</option>
          </select>

          {(severityFilter !== 'all' || providerFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-noc-panel border border-noc-border text-xs text-cyan-300 hover:bg-noc-elevated"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          )}
        </div>
      </div>

      {filteredIncidents.length === 0 ? (
        <EmptyState
          title="Không có sự cố nào khớp điều kiện lọc"
          description="Thử đặt lại bộ lọc hoặc kiểm tra lịch sử sự cố."
          actionLabel="Đặt lại bộ lọc"
          onAction={resetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Column: Incident List */}
          <div className="xl:col-span-4 space-y-3">
            {filteredIncidents.map((inc) => {
              const isSelected = activeIncident?.id === inc.id;
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => handleSelectIncident(inc)}
                  className={`w-full text-left p-4 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-noc-panel border-cyan-500/60 shadow-lg shadow-cyan-950/30'
                      : 'noc-card bg-noc-surface border-noc-border hover:border-slate-600'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge severity={inc.severity} size="xs" />
                      <StatusBadge incidentStatus={inc.status} size="xs" />
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">{inc.id}</span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-semibold text-slate-100 leading-snug">
                    {inc.title}
                  </h3>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono text-cyan-400">{inc.providerName}</span>
                    <span>{formatDateTime(inc.startedAt)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Detailed Intelligence Report */}
          {activeIncident && (
            <div className="xl:col-span-8 noc-card bg-noc-surface border border-noc-border rounded-xl p-5 sm:p-6 space-y-6">
              {/* Top Title & Metadata */}
              <div className="border-b border-noc-border pb-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge severity={activeIncident.severity} size="md" />
                    <StatusBadge incidentStatus={activeIncident.status} size="md" />
                    {activeIncident.isDemo && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono text-xs">
                        DEMO RECORD
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    Incident ID: {activeIncident.id}
                  </span>
                </div>

                <h3 className="text-lg sm:text-xl font-bold text-slate-100">
                  {activeIncident.title}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-noc-panel border border-noc-border">
                    <span className="text-slate-400 block">Provider</span>
                    <Link
                      to={`/providers/${encodeURIComponent(activeIncident.providerId)}`}
                      className="font-semibold text-cyan-300 hover:underline mt-0.5 inline-block"
                    >
                      {activeIncident.providerName}
                    </Link>
                  </div>
                  <div className="p-2.5 rounded-lg bg-noc-panel border border-noc-border">
                    <span className="text-slate-400 block">Started At</span>
                    <span className="font-mono text-slate-200 mt-0.5 block">
                      {formatDateTime(activeIncident.startedAt)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-noc-panel border border-noc-border">
                    <span className="text-slate-400 block">Updated At</span>
                    <span className="font-mono text-slate-200 mt-0.5 block">
                      {formatDateTime(activeIncident.updatedAt)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-noc-panel border border-noc-border">
                    <span className="text-slate-400 block">Resolved At</span>
                    <span className="font-mono text-slate-200 mt-0.5 block">
                      {activeIncident.resolvedAt
                        ? formatDateTime(activeIncident.resolvedAt)
                        : 'Chưa khắc phục'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Affected Services (Strictly from Backend) */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Affected Services (Do Backend cung cấp)
                </h4>
                {activeIncident.affectedServices?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {activeIncident.affectedServices.map((svc) => (
                      <span
                        key={svc}
                        className="px-3 py-1 rounded-lg bg-noc-panel border border-noc-border text-xs font-medium text-slate-200"
                      >
                        {svc}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">
                    Backend chưa liệt kê danh sách dịch vụ bị ảnh hưởng cụ thể cho bản ghi này.
                  </p>
                )}
              </div>

              {/* Description & Impact Analysis */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-noc-panel border border-noc-border space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                    Description (Mô tả sự cố)
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {activeIncident.description ||
                      'Backend chưa cung cấp mô tả chi tiết cho sự cố này.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-noc-panel border border-noc-border space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Impact Analysis (Đánh giá tác động)
                  </h4>
                  {activeIncident.impactAnalysis ? (
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {activeIncident.impactAnalysis}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400 italic leading-relaxed">
                      Chưa có kết luận đánh giá tác động từ Backend. Frontend giữ nguyên trạng thái trung lập, không tự suy đoán nguyên nhân hay phạm vi ảnh hưởng.
                    </p>
                  )}
                </div>
              </div>

              {/* 3 Distinct Intelligence Sources */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Phân tách Nguồn Dữ liệu Giám sát &amp; Phân tích (3-Layer Evidence)
                  </h4>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-cyan-400" />
                    Chỉ hiển thị dữ liệu thực tế nhận từ Backend
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Source 1: Public Status */}
                  <div className="p-4 rounded-xl bg-noc-bg/80 border border-blue-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-blue-400 font-semibold text-xs">
                      <Globe className="w-4 h-4 shrink-0" />
                      <span>1. Nguồn Công Khai (Public Feed)</span>
                    </div>
                    {publicSrc.available ? (
                      <div className="text-xs space-y-1.5 text-slate-300">
                        <div className="font-mono text-[11px] text-slate-400">
                          Nguồn: {publicSrc.sourceName}
                        </div>
                        {publicSrc.reportedStatus && (
                          <div className="font-medium text-blue-300">
                            Trạng thái công bố: {publicSrc.reportedStatus}
                          </div>
                        )}
                        <p className="text-slate-300 leading-relaxed">{publicSrc.summary}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        Chưa có bản tin xác nhận từ trang trạng thái công khai của nhà cung cấp.
                      </p>
                    )}
                  </div>

                  {/* Source 2: Active Probe */}
                  <div className="p-4 rounded-xl bg-noc-bg/80 border border-cyan-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-cyan-400 font-semibold text-xs">
                      <Activity className="w-4 h-4 shrink-0" />
                      <span>2. Kiểm Tra Chủ Động (Active Probe)</span>
                    </div>
                    {probeSrc.available ? (
                      <div className="text-xs space-y-1.5 text-slate-300">
                        <div className="font-mono text-[11px] text-slate-400">
                          Node: {probeSrc.probeLocation || 'Synthetic Probe'}
                        </div>
                        <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                          {probeSrc.httpStatus && (
                            <span className="px-1.5 py-0.5 rounded bg-noc-panel border border-noc-border">
                              HTTP {probeSrc.httpStatus}
                            </span>
                          )}
                          {probeSrc.latencyMs !== null && probeSrc.latencyMs !== undefined && (
                            <span className="px-1.5 py-0.5 rounded bg-noc-panel border border-noc-border text-cyan-300">
                              {probeSrc.latencyMs} ms
                            </span>
                          )}
                          {probeSrc.packetLossPct !== null &&
                            probeSrc.packetLossPct !== undefined && (
                              <span className="px-1.5 py-0.5 rounded bg-noc-panel border border-noc-border">
                                Loss: {probeSrc.packetLossPct}%
                              </span>
                            )}
                        </div>
                        <p className="text-slate-300 leading-relaxed">{probeSrc.summary}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        Chưa có kết quả đo kiểm chủ động (HTTP/TCP/DNS) từ Backend cho sự cố này.
                      </p>
                    )}
                  </div>

                  {/* Source 3: Dependency Analysis */}
                  <div className="p-4 rounded-xl bg-noc-bg/80 border border-purple-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-purple-400 font-semibold text-xs">
                      <GitBranch className="w-4 h-4 shrink-0" />
                      <span>3. Phân Tích Phụ Thuộc (Dependency)</span>
                    </div>
                    {depSrc.available ? (
                      <div className="text-xs space-y-1.5 text-slate-300">
                        <div className="font-mono text-[11px] text-slate-400">
                          Engine: {depSrc.engineName}
                        </div>
                        {depSrc.downstreamNodes?.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {depSrc.downstreamNodes.map((node) => (
                              <span
                                key={node}
                                className="px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 text-purple-200 text-[11px]"
                              >
                                {node}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="text-slate-300 leading-relaxed">{depSrc.summary}</p>
                        <Link
                          to="/dependencies"
                          className="inline-flex items-center gap-1 text-cyan-400 hover:underline font-medium pt-1"
                        >
                          <Network className="w-3.5 h-3.5" />
                          Xem trên Dependency Map &rarr;
                        </Link>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        Backend chưa cung cấp kết quả lan truyền phụ thuộc. Không tự động gán dịch vụ bị ảnh hưởng.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
