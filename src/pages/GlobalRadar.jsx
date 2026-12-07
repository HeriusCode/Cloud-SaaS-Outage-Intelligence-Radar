import React, { useCallback, useMemo, useState } from 'react';
import { Crosshair, Filter, Globe, MapPin, RotateCcw } from 'lucide-react';
import MonitoringMap from '../components/MonitoringMap.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ProviderEmblem } from '../assets/providerIcons.jsx';
import { monitoringApi } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';
import { STATUS_META } from '../utils/statusHelper.js';
import { formatRelativeTime } from '../utils/formatDate.js';

export default function GlobalRadar() {
  const [selectedProvider, setSelectedProvider] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [activeRegionId, setActiveRegionId] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);

  const fetchRadarData = useCallback(async ({ signal }) => {
    const [regions, providers] = await Promise.all([
      monitoringApi.getMonitoringRegions({ signal }),
      monitoringApi.getProviders({ signal }),
    ]);
    return { regions, providers };
  }, []);

  const { data, loading, error, retry } = useMonitoringResource(fetchRadarData, []);

  const regions = data?.regions || [];
  const providers = data?.providers || [];

  const providerOptions = useMemo(() => {
    const map = new Map();
    providers.forEach((p) => map.set(p.id, p.name));
    regions.forEach((r) => {
      if (!map.has(r.providerId)) map.set(r.providerId, r.providerName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [providers, regions]);

  const filteredRegions = useMemo(() => {
    return regions.filter((r) => {
      const matchProvider = selectedProvider === 'all' || r.providerId === selectedProvider;
      const matchStatus = selectedStatus === 'all' || r.status === selectedStatus;
      return matchProvider && matchStatus;
    });
  }, [regions, selectedProvider, selectedStatus]);

  const activeRegion = useMemo(
    () => filteredRegions.find((r) => r.id === activeRegionId) || filteredRegions[0] || null,
    [filteredRegions, activeRegionId]
  );

  if (loading && !data) {
    return <Loading message="Đang khởi tạo bản đồ Global Cloud & SaaS Radar..." />;
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Không thể tải bản đồ Global Radar"
        message={error}
        onRetry={retry}
      />
    );
  }

  const handleSelectRegion = (reg) => {
    setActiveRegionId(reg.id);
    setFocusTarget({ lat: reg.lat, lng: reg.lng, ts: Date.now() });
  };

  const resetFilters = () => {
    setSelectedProvider('all');
    setSelectedStatus('all');
    setFocusTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="noc-card border border-slate-800/90 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-cyan-400" />
            Global Cloud &amp; Backbone Radar
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Giám sát trực quan các trạm trung chuyển đám mây toàn cầu, sóng cảnh báo Sonar và tuyến cáp quang ngầm liên lục địa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Filter className="w-3.5 h-3.5 text-cyan-400" />
            <span>Bộ lọc:</span>
          </div>

          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value)}
            aria-label="Lọc theo nhà cung cấp"
            className="bg-[#0b1528] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            <option value="all">Tất cả Providers ({providerOptions.length})</option>
            {providerOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Lọc theo trạng thái"
            className="bg-[#0b1528] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            <option value="all">Tất cả Status</option>
            {Object.values(STATUS_META).map((s) => (
              <option key={s.key} value={s.key}>
                {s.label} ({s.viLabel})
              </option>
            ))}
          </select>

          {(selectedProvider !== 'all' || selectedStatus !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-xs font-semibold text-cyan-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          )}
        </div>
      </div>

      {/* Main Map + Regional Telemetry Dock */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          {filteredRegions.length > 0 ? (
            <MonitoringMap
              regions={filteredRegions}
              heightClass="h-[545px]"
              showLegend={true}
              showControlsHud={true}
              initialZoom={2}
              focusPoint={focusTarget}
            />
          ) : (
            <EmptyState
              title="Không có trạm giám sát nào khớp bộ lọc"
              description="Hãy thử đổi bộ lọc Provider / Status hoặc đặt lại tiêu chí tìm kiếm."
              actionLabel="Xóa bộ lọc"
              onAction={resetFilters}
            />
          )}
        </div>

        <div className="xl:col-span-4 noc-card border border-slate-800/90 rounded-2xl p-4 flex flex-col h-[590px]">
          <div className="pb-3 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">
                Global Monitoring POPs ({filteredRegions.length})
              </h3>
              <p className="text-xs text-slate-400">Nhấn vào trạm để bay camera định vị trên Radar</p>
            </div>
            <Crosshair className="w-4 h-4 text-cyan-400" />
          </div>

          {activeRegion && (
            <div className="my-3 p-3.5 rounded-xl bg-gradient-to-br from-cyan-500/12 via-slate-900/90 to-slate-900 border border-cyan-400/35 text-xs space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ProviderEmblem
                    providerId={activeRegion.providerId}
                    name={activeRegion.providerName}
                    className="w-7 h-7"
                  />
                  <span className="font-bold text-cyan-300 truncate">
                    {activeRegion.providerName}
                  </span>
                </div>
                <StatusBadge status={activeRegion.status} size="xs" />
              </div>
              <div className="text-sm font-bold text-white">{activeRegion.regionName}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px] text-slate-300">
                <div className="bg-slate-950/60 px-2 py-1 rounded border border-slate-800">
                  POP: <span className="text-cyan-300">{activeRegion.regionCode}</span>
                </div>
                <div className="bg-slate-950/60 px-2 py-1 rounded border border-slate-800">
                  RTT:{' '}
                  <span className="text-emerald-400">
                    {activeRegion.responseTime !== null ? `${activeRegion.responseTime} ms` : 'N/A'}
                  </span>
                </div>
                <div className="bg-slate-950/60 px-2 py-1 rounded border border-slate-800">
                  Lat/Lng: {activeRegion.lat.toFixed(1)}, {activeRegion.lng.toFixed(1)}
                </div>
                <div className="bg-slate-950/60 px-2 py-1 rounded border border-slate-800">
                  Endpoints: {activeRegion.servicesCount}
                </div>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredRegions.map((reg) => {
              const selected = activeRegion?.id === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => handleSelectRegion(reg)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    selected
                      ? 'bg-cyan-500/12 border-cyan-400/45 shadow-md shadow-cyan-950/40'
                      : 'noc-subsurface border-slate-800/80 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate">{reg.regionName}</span>
                    </span>
                    <StatusBadge status={reg.status} size="xs" />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span className="text-slate-300">{reg.providerName}</span>
                    <span>
                      {reg.responseTime !== null ? `${reg.responseTime} ms` : 'Pending'} •{' '}
                      {formatRelativeTime(reg.lastChecked)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
