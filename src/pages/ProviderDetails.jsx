import React, { useCallback, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Server,
} from 'lucide-react';
import StatusCard from '../components/StatusCard.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import IncidentCard from '../components/IncidentCard.jsx';
import ResponseTimeChart from '../components/ResponseTimeChart.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ProviderEmblem } from '../assets/providerIcons.jsx';
import { monitoringApi } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';
import { formatRelativeTime } from '../utils/formatDate.js';

export default function ProviderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const fetchProviderBundle = useCallback(
    async ({ signal }) => {
      const [providers, services, incidents, metrics] = await Promise.all([
        monitoringApi.getProviders({ signal }),
        monitoringApi.getServices({ signal }),
        monitoringApi.getIncidents({ signal }),
        monitoringApi.getResponseTimeMetrics({ signal, providerId: id }),
      ]);
      return { providers, services, incidents, metrics };
    },
    [id]
  );

  const { data, loading, error, retry } = useMonitoringResource(fetchProviderBundle, [id]);

  const providers = data?.providers || [];
  const currentProvider = useMemo(() => {
    if (!providers.length) return null;
    return (
      providers.find((p) => p.id.toLowerCase() === String(id || '').toLowerCase()) || providers[0]
    );
  }, [providers, id]);

  const providerServices = useMemo(() => {
    if (!currentProvider) return [];
    return (data?.services || []).filter(
      (s) => s.providerId.toLowerCase() === currentProvider.id.toLowerCase()
    );
  }, [data?.services, currentProvider]);

  const providerIncidents = useMemo(() => {
    if (!currentProvider) return [];
    return (data?.incidents || []).filter(
      (inc) => inc.providerId.toLowerCase() === currentProvider.id.toLowerCase()
    );
  }, [data?.incidents, currentProvider]);

  if (loading && !data) {
    return <Loading message="Đang tải hồ sơ nhà cung cấp Cloud/SaaS..." />;
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Không thể tải thông tin nhà cung cấp"
        message={error}
        onRetry={retry}
      />
    );
  }

  if (!currentProvider) {
    return (
      <EmptyState
        title="Không tìm thấy nhà cung cấp"
        description="Backend chưa trả về danh sách Provider hoặc mã định danh không tồn tại."
        actionLabel="Quay lại Dashboard"
        onAction={() => navigate('/')}
      />
    );
  }

  const totalSvc = providerServices.length || currentProvider.totalServices;
  const operationalSvc =
    providerServices.length > 0
      ? providerServices.filter((s) => s.status === 'operational').length
      : currentProvider.operationalServices;
  const issueSvc =
    providerServices.length > 0
      ? providerServices.filter((s) => s.status === 'degraded' || s.status === 'outage').length
      : currentProvider.issueServices;

  return (
    <div className="space-y-6">
      {/* Top Navigation & Provider Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-300"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại Dashboard
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          {providers.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => navigate(`/providers/${encodeURIComponent(p.id)}`)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                p.id === currentProvider.id
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                  : 'bg-noc-surface text-slate-400 border-noc-border hover:text-slate-200'
              }`}
            >
              {p.shortName || p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Provider Identity Banner */}
      <div className="noc-card bg-noc-surface border border-noc-border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {currentProvider.logoUrl ? (
            <img
              src={currentProvider.logoUrl}
              alt={currentProvider.name}
              className="w-14 h-14 rounded-xl object-contain bg-noc-bg p-2 border border-noc-border"
            />
          ) : (
            <ProviderEmblem
              providerId={currentProvider.id}
              name={currentProvider.name}
              className="w-14 h-14 text-sm"
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-100">{currentProvider.name}</h2>
              <StatusBadge status={currentProvider.status} />
              {currentProvider.isDemo && (
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-[11px]">
                  DEMO PROFILE
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Phân nhóm: <span className="text-slate-200">{currentProvider.category}</span> • Cập
              nhật {formatRelativeTime(currentProvider.lastChecked)}
            </p>
          </div>
        </div>

        {currentProvider.statusPageUrl && (
          <a
            href={currentProvider.statusPageUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-noc-panel hover:bg-noc-elevated border border-noc-border text-xs font-medium text-cyan-300 self-start sm:self-auto"
          >
            Official Status Page
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatusCard
          title="Tổng số dịch vụ"
          value={totalSvc}
          subtitle="Services đang được theo dõi"
          icon={Server}
          tone="cyan"
        />
        <StatusCard
          title="Dịch vụ hoạt động"
          value={operationalSvc}
          subtitle="Trạng thái Operational"
          icon={CheckCircle2}
          tone="operational"
        />
        <StatusCard
          title="Dịch vụ gặp sự cố"
          value={issueSvc}
          subtitle="Degraded hoặc Outage"
          icon={AlertTriangle}
          tone={issueSvc > 0 ? 'outage' : 'operational'}
        />
      </div>

      {/* Chart + Services List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-5 noc-card bg-noc-surface border border-noc-border rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              Biểu đồ Response Time — {currentProvider.shortName}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Độ trễ trung bình phản hồi từ các điểm đo đạc (ms)
            </p>
          </div>
          <ResponseTimeChart
            data={data?.metrics || []}
            singleSeriesName={`${currentProvider.shortName} Latency`}
            height={270}
          />
        </section>

        <section className="xl:col-span-7 noc-card bg-noc-surface border border-noc-border rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-100">
                Danh sách Services ({providerServices.length})
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Trạng thái chi tiết từng thành phần thuộc {currentProvider.name}
              </p>
            </div>
            <Link to="/services" className="text-xs text-cyan-400 hover:underline">
              Mở bộ lọc đầy đủ &rarr;
            </Link>
          </div>

          {providerServices.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-noc-border text-[11px] uppercase text-slate-400">
                    <th className="py-2.5 pr-3">Service Name</th>
                    <th className="py-2.5 px-3">Region</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Response Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-noc-border/60">
                  {providerServices.map((svc) => (
                    <tr key={svc.id} className="hover:bg-noc-panel/50">
                      <td className="py-3 pr-3 font-medium text-slate-100">{svc.serviceName}</td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-400">{svc.region}</td>
                      <td className="py-3 px-3">
                        <StatusBadge status={svc.status} size="xs" />
                      </td>
                      <td className="py-3 pl-3 text-right font-mono text-cyan-300">
                        {svc.responseTime !== null ? `${svc.responseTime} ms` : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="Chưa có dịch vụ nào"
              description="Backend chưa ghi nhận danh sách dịch vụ chi tiết cho nhà cung cấp này."
            />
          )}
        </section>
      </div>

      {/* Incident History of this Provider */}
      <section className="noc-card bg-noc-surface border border-noc-border rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-100">
              Lịch sử Incidents — {currentProvider.name} ({providerIncidents.length})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Các sự cố đang diễn ra và đã khắc phục liên quan tới nhà cung cấp này
            </p>
          </div>
          <Link to="/history" className="text-xs text-cyan-400 hover:underline">
            Toàn bộ lịch sử &rarr;
          </Link>
        </div>

        {providerIncidents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providerIncidents.map((inc) => (
              <IncidentCard key={inc.id} incident={inc} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Không có lịch sử sự cố"
            description={`Chưa ghi nhận sự cố nào cho ${currentProvider.name}.`}
          />
        )}
      </section>
    </div>
  );
}
