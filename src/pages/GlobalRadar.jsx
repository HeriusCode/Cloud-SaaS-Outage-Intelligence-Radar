import React, { useCallback, useMemo, useState } from 'react';
import { Filter, Globe, MapPin, RotateCcw } from 'lucide-react';
import MonitoringMap from '../components/MonitoringMap.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { monitoringApi } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';
import { STATUS_META } from '../utils/statusHelper.js';
import { formatRelativeTime } from '../utils/formatDate.js';

export default function GlobalRadar() {
  const [selectedProvider, setSelectedProvider] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [activeRegionId, setActiveRegionId] = useState(null);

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
    return <Loading message="Đang tải tọa độ các vùng giám sát toàn cầu (Global Radar)..." />;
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
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400" />
            Global Cloud &amp; SaaS Monitoring Radar
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Hiển thị vị trí địa lý các điểm giám sát theo tọa độ từ Backend API. Không tự suy diễn tọa độ sự cố thật.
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
            className="bg-noc-surface border border-noc-border rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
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
            className="bg-noc-surface border border-noc-border rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-noc-panel hover:bg-noc-elevated border border-noc-border text-xs text-cyan-300 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          )}
        </div>
      </div>

      {/* Main Map + Regional Telemetry Side List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8">
          {filteredRegions.length > 0 ? (
            <MonitoringMap
              regions={filteredRegions}
              heightClass="h-[520px]"
              showLegend={true}
              initialZoom={2}
            />
          ) : (
            <EmptyState
              title="Không có điểm giám sát nào khớp bộ lọc"
              description="Hãy thử đổi bộ lọc Provider / Status hoặc kiểm tra dữ liệu trả về từ /api/monitoring/regions."
              actionLabel="Xóa bộ lọc"
              onAction={resetFilters}
            />
          )}
        </div>

        <div className="xl:col-span-4 noc-card bg-noc-surface border border-noc-border rounded-xl p-4 flex flex-col h-[565px]">
          <div className="pb-3 border-b border-noc-border flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Danh sách Điểm Giám Sát ({filteredRegions.length})
              </h3>
              <p className="text-xs text-slate-400">Chọn một vùng để xem thông số đo đạc</p>
            </div>
          </div>

          {activeRegion && (
            <div className="my-3 p-3 rounded-lg bg-noc-panel border border-cyan-500/30 text-xs space-y-1.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-cyan-300">{activeRegion.providerName}</span>
                <StatusBadge status={activeRegion.status} size="xs" />
              </div>
              <div className="text-sm font-semibold text-slate-100">{activeRegion.regionName}</div>
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px] text-slate-300">
                <div>Code: {activeRegion.regionCode}</div>
                <div>
                  Latency:{' '}
                  {activeRegion.responseTime !== null ? `${activeRegion.responseTime} ms` : 'N/A'}
                </div>
                <div>
                  Coords: {activeRegion.lat.toFixed(2)}, {activeRegion.lng.toFixed(2)}
                </div>
                <div>Services: {activeRegion.servicesCount}</div>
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
                  onClick={() => setActiveRegionId(reg.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    selected
                      ? 'bg-cyan-500/10 border-cyan-500/40'
                      : 'bg-noc-panel/60 border-noc-border hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span className="truncate">{reg.regionName}</span>
                    </span>
                    <StatusBadge status={reg.status} size="xs" />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>{reg.providerName}</span>
                    <span>
                      {reg.responseTime !== null ? `${reg.responseTime} ms` : 'N/A'} •{' '}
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
