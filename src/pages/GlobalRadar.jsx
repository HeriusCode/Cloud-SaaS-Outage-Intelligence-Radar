import React, { useCallback, useMemo, useState } from 'react';
import { Crosshair, Filter, Globe, MapPin, RotateCcw } from 'lucide-react';
import MonitoringMap from '../components/MonitoringMap.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ProviderEmblem } from '../assets/providerIcons.jsx';
import { matchesProviderIdentity, monitoringApi } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';
import { STATUS_META } from '../utils/statusHelper.js';
import { formatRelativeTime } from '../utils/formatDate.js';

export default function GlobalRadar() {
  const [selectedProvider, setSelectedProvider] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [activeRegionId, setActiveRegionId] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);

  const fetchRadarData = useCallback(async ({ signal }) => {
    const settled = await Promise.allSettled([
      monitoringApi.getMonitoringRegions({ signal }),
      monitoringApi.getProviders({ signal }),
    ]);
    if (settled[0].status === 'rejected' && settled[1].status === 'rejected') {
      throw settled[0].reason;
    }
    return {
      regions: settled[0].status === 'fulfilled' ? settled[0].value : [],
      providers: settled[1].status === 'fulfilled' ? settled[1].value : [],
    };
  }, []);

  const { data, loading, error, retry } = useMonitoringResource(fetchRadarData, []);

  const regions = data?.regions || [];
  const providers = data?.providers || [];

  const providerOptions = useMemo(() => {
    const map = new Map();
    providers.forEach((p) => map.set(p.id, p.name));
    regions.forEach((r) => {
      if (
        r.providerId &&
        r.providerId !== 'multi-cloud' &&
        r.providerId !== 'unknown' &&
        !map.has(r.providerId)
      ) {
        map.set(r.providerId, r.providerName);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [providers, regions]);

  const filteredRegions = useMemo(() => {
    const selectedProvObj = providers.find((p) => p.id === selectedProvider) || null;
    return regions.filter((r) => {
      const matchProvider =
        selectedProvider === 'all' ||
        r.providerId === selectedProvider ||
        (Array.isArray(r.providerIds) && r.providerIds.includes(selectedProvider)) ||
        (selectedProvObj &&
          Array.isArray(r.providerIds) &&
          r.providerIds.some((pid) => matchesProviderIdentity(selectedProvObj, pid, pid)));
      const matchStatus = selectedStatus === 'all' || r.status === selectedStatus;
      return matchProvider && matchStatus;
    });
  }, [regions, providers, selectedProvider, selectedStatus]);

  const activeRegion = useMemo(
    () => filteredRegions.find((r) => r.id === activeRegionId) || filteredRegions[0] || null,
    [filteredRegions, activeRegionId]
  );

  const handleFocusRegion = (reg) => {
    setActiveRegionId(reg.id);
    setFocusTarget({ lat: reg.lat, lng: reg.lng, ts: Date.now() });
  };

  if (loading && !data) {
    return <Loading message="Đang khởi tạo bản đồ giám sát hạ tầng toàn cầu (Global Radar)..." />;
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

  const resetFilters = () => {
    setSelectedProvider('all');
    setSelectedStatus('all');
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Globe className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
            Global Cloud &amp; Backbone Radar
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Giám sát thời gian thực các trạm POP khu vực, độ trễ mạng liên lục địa và vùng ảnh hưởng sự cố.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 font-semibold">
            <Filter className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            <span>Filter:</span>
          </div>

          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value)}
            aria-label="Lọc theo nhà cung cấp"
            className="bg-white dark:bg-[#0c172c] border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400 shadow-2xs dark:shadow-none"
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
            className="bg-white dark:bg-[#0c172c] border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400 shadow-2xs dark:shadow-none"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-cyan-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Main Map + Regional Telemetry Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          {filteredRegions.length > 0 ? (
            <MonitoringMap
              regions={filteredRegions}
              heightClass="h-[560px]"
              showLegend={true}
              initialZoom={2}
              focusRegion={focusTarget}
            />
          ) : (
            <EmptyState
              title="Không có trạm giám sát nào khớp bộ lọc"
              description="Thử đặt lại điều kiện lọc Provider / Status để quan sát toàn bộ lưới giám sát."
              actionLabel="Xóa bộ lọc"
              onAction={resetFilters}
            />
          )}
        </div>

        <div className="xl:col-span-4 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 flex flex-col h-[605px]">
          <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Regional POP Telemetry ({filteredRegions.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nhấn vào một vùng để bay camera tới trạm đo
              </p>
            </div>
            <Crosshair className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
          </div>

          {activeRegion && (
            <div className="my-3 p-3.5 rounded-xl bg-gradient-to-br from-sky-50 via-white to-slate-50 dark:from-[#0b1d36] dark:via-[#081529] dark:to-[#060f1e] border border-sky-300/80 dark:border-cyan-400/35 text-xs space-y-2.5 shrink-0 shadow-sm dark:shadow-lg dark:shadow-black/40">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ProviderEmblem
                    providerId={activeRegion.providerId}
                    name={activeRegion.providerName}
                    className="w-7 h-7"
                  />
                  <span className="font-bold text-sky-700 dark:text-cyan-300 truncate">
                    {activeRegion.providerName}
                  </span>
                </div>
                <StatusBadge status={activeRegion.status} size="xs" />
              </div>

              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeRegion.regionName}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Zone: {activeRegion.regionCode} • {activeRegion.continent || 'Global'}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
                <div className="p-2 rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block text-[10px]">LATENCY</span>
                  <span className="text-sky-700 dark:text-cyan-300 font-bold">
                    {activeRegion.responseTime !== null ? `${activeRegion.responseTime} ms` : 'N/A'}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block text-[10px]">SERVICES</span>
                  <span className="text-slate-900 dark:text-slate-100 font-bold">
                    {activeRegion.servicesCount}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 block text-[10px]">COORDS</span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {activeRegion.lat.toFixed(1)}°, {activeRegion.lng.toFixed(1)}°
                  </span>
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
                  onClick={() => handleFocusRegion(reg)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    selected
                      ? 'bg-sky-50/90 border-sky-400/70 shadow-xs dark:bg-cyan-500/15 dark:border-cyan-400/45 dark:shadow-md dark:shadow-cyan-950/40'
                      : 'bg-slate-50/80 hover:bg-slate-100/90 border-slate-200/90 dark:bg-slate-900/55 dark:border-slate-800/90 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
                      <span className="truncate">{reg.regionName}</span>
                    </span>
                    <StatusBadge status={reg.status} size="xs" />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    <span className="text-slate-700 dark:text-slate-300">{reg.providerName}</span>
                    <span>
                      {reg.responseTime !== null ? (
                        <strong
                          className={
                            reg.responseTime > 350
                              ? 'text-rose-600 dark:text-rose-400'
                              : reg.responseTime > 200
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-sky-700 dark:text-cyan-300'
                          }
                        >
                          {reg.responseTime} ms
                        </strong>
                      ) : (
                        'N/A'
                      )}{' '}
                      • {formatRelativeTime(reg.lastChecked)}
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
