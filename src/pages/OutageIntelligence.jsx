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
import { monitoringApi, toProviderSlug } from '../services/api.js';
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
  const [detailedIncidentMap, setDetailedIncidentMap] = useState({});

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
      const key = toProviderSlug(inc.providerName) || inc.providerId;
      if (key && key !== 'unknown' && !map.has(key)) {
        map.set(key, inc.providerName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      const incKey = toProviderSlug(inc.providerName) || inc.providerId;
      const matchSeverity = severityFilter === 'all' || inc.severity === severityFilter;
      const matchProvider =
        providerFilter === 'all' ||
        incKey === providerFilter ||
        inc.providerId === providerFilter;
      const isResolved = String(inc.status).toLowerCase() === 'resolved';
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && !isResolved) ||
        (statusFilter === 'resolved' && isResolved);
      return matchSeverity && matchProvider && matchStatus;
    });
  }, [incidents, severityFilter, providerFilter, statusFilter]);

  const baseActiveIncident = useMemo(() => {
    if (!filteredIncidents.length) return null;
    return filteredIncidents.find((i) => i.id === selectedId) || filteredIncidents[0];
  }, [filteredIncidents, selectedId]);

  useEffect(() => {
    const targetId = baseActiveIncident?.id;
    if (!targetId || detailedIncidentMap[targetId]) return undefined;

    const existingSources = baseActiveIncident?.intelligenceSources;
    const alreadyHasEvidence = Boolean(
      existingSources?.publicStatus?.summary ||
        existingSources?.activeProbe?.summary ||
        existingSources?.dependencyAnalysis?.summary
    );
    if (alreadyHasEvidence) return undefined;

    const controller = new AbortController();
    monitoringApi
      .getIncidentById(targetId, { signal: controller.signal })
      .then((detail) => {
        if (detail) {
          setDetailedIncidentMap((prev) => ({ ...prev, [targetId]: detail }));
        }
      })
      .catch(() => {
        // Giữ dữ liệu từ danh sách nếu Backend không có hoặc chưa mở rộng endpoint chi tiết
      });

    return () => controller.abort();
  }, [baseActiveIncident, detailedIncidentMap]);

  const openIncidentsCount = useMemo(
    () => incidents.filter((i) => String(i.status).toLowerCase() !== 'resolved').length,
    [incidents]
  );
  const resolvedIncidentsCount = incidents.length - openIncidentsCount;

  const activeIncident = baseActiveIncident
    ? detailedIncidentMap[baseActiveIncident.id] || baseActiveIncident
    : null;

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
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
            Outage Intelligence &amp; Impact Correlation
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Đối chiếu dữ liệu sự cố từ nguồn công khai, kiểm tra chủ động và phân tích phụ thuộc của Backend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Lọc mức độ nghiêm trọng"
            className="bg-white dark:bg-noc-surface border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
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
            className="bg-white dark:bg-noc-surface border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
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
            className="bg-white dark:bg-noc-surface border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Tất cả trạng thái ({incidents.length})</option>
            <option value="active">Đang diễn ra — Active ({openIncidentsCount})</option>
            <option value="resolved">Đã khắc phục — Resolved ({resolvedIncidentsCount})</option>
          </select>

          {(severityFilter !== 'all' || providerFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-cyan-300 cursor-pointer"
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
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50/90 border-sky-400 shadow-md shadow-sky-200/60 dark:bg-noc-panel dark:border-cyan-500/60 dark:shadow-lg dark:shadow-cyan-950/30'
                      : 'noc-card border-slate-200/90 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge severity={inc.severity} size="xs" />
                      <StatusBadge incidentStatus={inc.status} size="xs" />
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {inc.id}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                    {inc.title}
                  </h3>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-sky-700 dark:text-cyan-400">
                      {inc.providerName}
                    </span>
                    <span>{formatDateTime(inc.startedAt)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Detailed Intelligence Report */}
          {activeIncident && (
            <div className="xl:col-span-8 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
              {/* Top Title & Metadata */}
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge severity={activeIncident.severity} size="md" />
                    <StatusBadge incidentStatus={activeIncident.status} size="md" />
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Incident ID: {activeIncident.id}
                  </span>
                </div>

                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {activeIncident.title}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block">Provider</span>
                    <Link
                      to={`/providers/${encodeURIComponent(activeIncident.providerId)}`}
                      className="font-bold text-sky-700 dark:text-cyan-300 hover:underline mt-0.5 inline-block"
                    >
                      {activeIncident.providerName}
                    </Link>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block">Started At</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {formatDateTime(activeIncident.startedAt)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block">Updated At</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {formatDateTime(activeIncident.updatedAt)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block">Resolved At</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
                      {activeIncident.resolvedAt
                        ? formatDateTime(activeIncident.resolvedAt)
                        : 'Chưa khắc phục'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Affected Services */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Affected Services (Do Backend cung cấp)
                </h4>
                {activeIncident.affectedServices?.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {activeIncident.affectedServices.map((svc) => (
                      <span
                        key={svc}
                        className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        {svc}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                    Backend chưa liệt kê danh sách dịch vụ bị ảnh hưởng cụ thể cho bản ghi này.
                  </p>
                )}
              </div>

              {/* Description & Impact Analysis */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-cyan-400">
                    Description (Mô tả sự cố)
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {activeIncident.description ||
                      'Backend chưa cung cấp mô tả chi tiết cho sự cố này.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Impact Analysis (Đánh giá tác động)
                  </h4>
                  {activeIncident.impactAnalysis ? (
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {activeIncident.impactAnalysis}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 italic leading-relaxed">
                      Chưa có kết luận đánh giá tác động từ Backend. Frontend giữ nguyên trạng thái trung lập, không tự suy đoán nguyên nhân hay phạm vi ảnh hưởng.
                    </p>
                  )}
                </div>
              </div>

              {/* 3 Distinct Intelligence Sources */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Phân tách Nguồn Dữ liệu Giám sát &amp; Phân tích (3-Layer Evidence)
                  </h4>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                    Chỉ hiển thị dữ liệu thực tế nhận từ Backend
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Source 1: Public Status */}
                  <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-noc-bg/80 border border-blue-300/70 dark:border-blue-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 font-bold text-xs">
                      <Globe className="w-4 h-4 shrink-0" />
                      <span>1. Nguồn Công Khai (Public Feed)</span>
                    </div>
                    {publicSrc.available ? (
                      <div className="text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Nguồn: {publicSrc.sourceName}
                        </div>
                        {publicSrc.reportedStatus && (
                          <div className="font-semibold text-blue-700 dark:text-blue-300">
                            Trạng thái công bố: {publicSrc.reportedStatus}
                          </div>
                        )}
                        <p className="leading-relaxed">{publicSrc.summary}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        Chưa có bản tin xác nhận từ trang trạng thái công khai của nhà cung cấp.
                      </p>
                    )}
                  </div>

                  {/* Source 2: Active Probe */}
                  <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-noc-bg/80 border border-sky-300/70 dark:border-cyan-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-sky-700 dark:text-cyan-400 font-bold text-xs">
                      <Activity className="w-4 h-4 shrink-0" />
                      <span>2. Kiểm Tra Chủ Động (Active Probe)</span>
                    </div>
                    {probeSrc.available ? (
                      <div className="text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Node: {probeSrc.probeLocation || 'Synthetic Probe'}
                        </div>
                        <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                          {probeSrc.httpStatus && (
                            <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                              HTTP {probeSrc.httpStatus}
                            </span>
                          )}
                          {probeSrc.latencyMs !== null && probeSrc.latencyMs !== undefined && (
                            <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sky-700 dark:text-cyan-300 font-semibold">
                              {probeSrc.latencyMs} ms
                            </span>
                          )}
                          {probeSrc.packetLossPct !== null &&
                            probeSrc.packetLossPct !== undefined && (
                              <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                                Loss: {probeSrc.packetLossPct}%
                              </span>
                            )}
                        </div>
                        <p className="leading-relaxed">{probeSrc.summary}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        Chưa có kết quả đo kiểm chủ động (HTTP/TCP/DNS) từ Backend cho sự cố này.
                      </p>
                    )}
                  </div>

                  {/* Source 3: Dependency Analysis */}
                  <div className="p-4 rounded-xl bg-purple-50/70 dark:bg-noc-bg/80 border border-purple-300/70 dark:border-purple-500/30 space-y-2">
                    <div className="flex items-center gap-2 text-purple-700 dark:text-purple-400 font-bold text-xs">
                      <GitBranch className="w-4 h-4 shrink-0" />
                      <span>3. Phân Tích Phụ Thuộc (Dependency)</span>
                    </div>
                    {depSrc.available ? (
                      <div className="text-xs space-y-1.5 text-slate-700 dark:text-slate-300">
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Engine: {depSrc.engineName}
                        </div>
                        {depSrc.downstreamNodes?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {depSrc.downstreamNodes.map((node) => (
                              <span
                                key={node}
                                className="px-2 py-0.5 rounded-md bg-purple-500/15 border border-purple-400/40 text-purple-800 dark:text-purple-200 text-[11px] font-medium"
                              >
                                {node}
                              </span>
                            ))}
                          </div>
                        )}
                        <p className="leading-relaxed">{depSrc.summary}</p>
                        <Link
                          to="/dependencies"
                          className="inline-flex items-center gap-1 text-sky-700 dark:text-cyan-400 hover:underline font-semibold pt-1"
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
