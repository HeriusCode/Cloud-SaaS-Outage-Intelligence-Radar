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
import { matchesProviderIdentity, monitoringApi } from '../services/api.js';
import { useMonitoring, useMonitoringResource } from '../hooks/useMonitoring.js';
import { formatRelativeTime } from '../utils/formatDate.js';

export default function ProviderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { recentlyUpdatedIds } = useMonitoring();

  const fetchProviderBundle = useCallback(
    async ({ signal }) => {
      const providersPromise = monitoringApi.getProviders({ signal });
      const servicesPromise = monitoringApi.getServices({ signal });
      const incidentsPromise = monitoringApi.getIncidents({ signal });

      const rawParam = String(id || '').trim();
      const isDirectNumericId = /^\d+$/.test(rawParam);

      let metricsPromise;
      if (isDirectNumericId) {
        metricsPromise = monitoringApi.getResponseTimeMetrics({
          signal,
          providerId: rawParam,
        });
      } else {
        metricsPromise = providersPromise
          .then((list) => {
            const matched =
              list.find((p) => matchesProviderIdentity(p, rawParam, rawParam)) || list[0];
            return monitoringApi.getResponseTimeMetrics({
              signal,
              providerId: matched?.id || undefined,
            });
          })
          .catch(() => monitoringApi.getResponseTimeMetrics({ signal }));
      }

      const settled = await Promise.allSettled([
        providersPromise,
        servicesPromise,
        incidentsPromise,
        metricsPromise,
      ]);
      if (settled.every((r) => r.status === 'rejected')) {
        throw settled[0].reason;
      }
      return {
        providers: settled[0].status === 'fulfilled' ? settled[0].value : [],
        services: settled[1].status === 'fulfilled' ? settled[1].value : [],
        incidents: settled[2].status === 'fulfilled' ? settled[2].value : [],
        metrics: settled[3].status === 'fulfilled' ? settled[3].value : [],
      };
    },
    [id]
  );

  const { data, loading, error, retry } = useMonitoringResource(fetchProviderBundle, [id]);

  const providers = data?.providers || [];
  const currentProvider = useMemo(() => {
    if (!providers.length) return null;
    return (
      providers.find((p) => matchesProviderIdentity(p, id, id)) || providers[0]
    );
  }, [providers, id]);

  const providerServices = useMemo(() => {
    if (!currentProvider) return [];
    return (data?.services || []).filter((s) =>
      matchesProviderIdentity(currentProvider, s.providerId, s.providerName)
    );
  }, [data?.services, currentProvider]);

  const providerIncidents = useMemo(() => {
    if (!currentProvider) return [];
    return (data?.incidents || []).filter((inc) =>
      matchesProviderIdentity(currentProvider, inc.providerId, inc.providerName)
    );
  }, [data?.incidents, currentProvider]);

  const latestServiceChecked = useMemo(() => {
    let latest = null;
    let latestMs = -Infinity;
    providerServices.forEach((svc) => {
      if (!svc.lastChecked) return;
      const ms = new Date(svc.lastChecked).getTime();
      if (Number.isFinite(ms) && ms > latestMs) {
        latestMs = ms;
        latest = svc.lastChecked;
      }
    });
    return latest;
  }, [providerServices]);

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
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-cyan-300"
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
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                p.id === currentProvider.id
                  ? 'bg-sky-500/15 text-sky-800 border-sky-400/50 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/40'
                  : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200 dark:bg-noc-surface dark:text-slate-400 dark:border-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {p.shortName || p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Provider Identity Banner */}
      <div className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {currentProvider.logoUrl ? (
            <img
              src={currentProvider.logoUrl}
              alt={currentProvider.name}
              className="w-14 h-14 rounded-xl object-contain bg-white dark:bg-noc-bg p-2 border border-slate-200 dark:border-slate-700"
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
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                {currentProvider.name}
              </h2>
              <StatusBadge status={currentProvider.status} />
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Phân nhóm:{' '}
              <span className="text-slate-800 dark:text-slate-200 font-medium">
                {currentProvider.category}
              </span>{' '}
              • Cập nhật {formatRelativeTime(currentProvider.lastChecked || latestServiceChecked)}
            </p>
          </div>
        </div>

        {currentProvider.statusPageUrl && (
          <a
            href={currentProvider.statusPageUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/90 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-cyan-300 self-start sm:self-auto transition-colors"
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
        <section className="xl:col-span-5 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
              Biểu đồ Response Time — {currentProvider.shortName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Độ trễ trung bình phản hồi từ các điểm đo đạc (ms)
            </p>
          </div>
          <ResponseTimeChart
            data={data?.metrics || []}
            singleSeriesName={`${currentProvider.shortName} Latency`}
            height={270}
          />
        </section>

        <section className="xl:col-span-7 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Danh sách Services ({providerServices.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Trạng thái chi tiết từng thành phần thuộc {currentProvider.name}
              </p>
            </div>
            <Link
              to="/services"
              className="text-xs font-semibold text-sky-700 hover:underline dark:text-cyan-400"
            >
              Mở bộ lọc đầy đủ &rarr;
            </Link>
          </div>

          {providerServices.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3">Service Name</th>
                    <th className="py-2.5 px-3">Region</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Response Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
                  {providerServices.map((svc) => {
                    const isFreshRow = recentlyUpdatedIds.has(svc.id);
                    return (
                      <tr
                        key={svc.id}
                        className={`transition-all duration-500 ${
                          isFreshRow
                            ? 'bg-emerald-500/[0.11] dark:bg-cyan-500/[0.11]'
                            : 'hover:bg-sky-500/[0.05] dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                          <span className="inline-flex items-center gap-1.5">
                            <span>{svc.serviceName}</span>
                            {isFreshRow && (
                              <span className="px-1.5 py-0.5 rounded-md bg-emerald-500 text-white dark:bg-cyan-400 dark:text-slate-950 text-[9px] font-extrabold uppercase animate-pulse">
                                LIVE
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                          {svc.region}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={svc.status} size="xs" />
                        </td>
                        <td className="py-3 pl-3 text-right font-mono font-semibold text-sky-700 dark:text-cyan-300">
                          {svc.responseTime !== null ? (
                            `${svc.responseTime} ms`
                          ) : svc.lastChecked ? (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-[11px] font-normal text-slate-600 dark:text-slate-300">
                              Status Feed
                            </span>
                          ) : (
                            'N/A'
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
      <section className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Lịch sử Incidents — {currentProvider.name} ({providerIncidents.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Các sự cố đang diễn ra và đã khắc phục liên quan tới nhà cung cấp này
            </p>
          </div>
          <Link
            to="/history"
            className="text-xs font-semibold text-sky-700 hover:underline dark:text-cyan-400"
          >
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
