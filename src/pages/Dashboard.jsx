import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Globe,
  Network,
  Server,
  ServerCog,
  ShieldAlert,
} from 'lucide-react';
import StatusCard from '../components/StatusCard.jsx';
import MonitoringMap from '../components/MonitoringMap.jsx';
import ResponseTimeChart from '../components/ResponseTimeChart.jsx';
import IncidentCard from '../components/IncidentCard.jsx';
import ProviderCard from '../components/ProviderCard.jsx';
import LiveProbeStream from '../components/LiveProbeStream.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { BrandLogo } from '../assets/providerIcons.jsx';
import { matchesProviderIdentity, monitoringApi } from '../services/api.js';
import { useMonitoring, useMonitoringResource } from '../hooks/useMonitoring.js';

export default function Dashboard() {
  const { totalSamples1h, sessionProbesCount } = useMonitoring();
  const fetchDashboardBundle = useCallback(async ({ signal }) => {
    const settled = await Promise.allSettled([
      monitoringApi.getDashboardSummary({ signal }),
      monitoringApi.getProviders({ signal }),
      monitoringApi.getMonitoringRegions({ signal }),
      monitoringApi
        .getIncidents({ signal, params: { status: 'OPEN', limit: 6 } })
        .then((openList) =>
          openList.length > 0
            ? openList
            : monitoringApi.getIncidents({ signal, params: { limit: 6 } })
        ),
      monitoringApi.getResponseTimeMetrics({ signal }),
      monitoringApi.getServices({ signal }),
    ]);

    const allRejected = settled.every((r) => r.status === 'rejected');
    if (allRejected) {
      throw settled[0].reason;
    }

    const rawProviders = settled[1].status === 'fulfilled' ? settled[1].value : [];
    const services = settled[5].status === 'fulfilled' ? settled[5].value : [];

    const enrichedProviders = services.length
      ? rawProviders.map((prov) => {
          const matched = services.filter((s) =>
            matchesProviderIdentity(prov, s.providerId, s.providerName)
          );
          if (!matched.length) return prov;

          const latencies = matched
            .map((s) => s.responseTime)
            .filter((v) => v !== null && v !== undefined);
          const computedAvg = latencies.length
            ? Math.round(latencies.reduce((sum, v) => sum + v, 0) / latencies.length)
            : null;

          return {
            ...prov,
            totalServices: prov.totalServices || matched.length,
            operationalServices:
              prov.totalServices > 0
                ? prov.operationalServices
                : matched.filter((s) => s.status === 'operational').length,
            issueServices:
              prov.totalServices > 0
                ? prov.issueServices
                : matched.filter((s) => s.status === 'degraded' || s.status === 'outage').length,
            avgResponseTimeMs: prov.avgResponseTimeMs ?? computedAvg,
          };
        })
      : rawProviders;

    return {
      summary: settled[0].status === 'fulfilled' ? settled[0].value : {},
      providers: enrichedProviders,
      regions: settled[2].status === 'fulfilled' ? settled[2].value : [],
      incidents: settled[3].status === 'fulfilled' ? settled[3].value : [],
      metrics: settled[4].status === 'fulfilled' ? settled[4].value : [],
    };
  }, []);

  const { data, loading, error, retry } = useMonitoringResource(fetchDashboardBundle, []);

  if (loading && !data) {
    return <Loading message="Đang khởi tạo trung tâm chỉ huy NOC Dashboard..." />;
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Không thể tải dữ liệu Dashboard"
        message={error}
        onRetry={retry}
      />
    );
  }

  const summary = data?.summary || {};
  const providers = data?.providers || [];
  const regions = data?.regions || [];
  const incidents = data?.incidents || [];
  const metrics = data?.metrics || [];
  const recentIncidents = incidents.slice(0, 4);

  const totalSvc = Math.max(1, summary.totalServices || 1);
  const slaRatio = Math.round(((summary.operationalServices || 0) / totalSvc) * 100);

  return (
    <div className="space-y-6">
      {/* Command Center Hero Strip */}
      <div className="noc-card relative overflow-hidden border border-slate-200/90 dark:border-cyan-500/20 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-sky-500/10 dark:bg-cyan-500/10 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-20 w-56 h-56 rounded-full bg-blue-600/8 dark:bg-blue-600/10 blur-3xl pointer-events-none" />

        <div className="relative flex items-center gap-4">
          <BrandLogo size="lg" showGlow={true} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-sky-500/12 dark:bg-cyan-500/15 border border-sky-400/35 dark:border-cyan-400/30 text-[10px] font-mono font-bold text-sky-700 dark:text-cyan-300 uppercase tracking-widest">
                REALTIME NOC INTELLIGENCE
              </span>
              <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                • {regions.length} Global POPs Monitored
              </span>
              {totalSamples1h !== null && (
                <span className="text-xs font-mono font-semibold text-sky-700 dark:text-cyan-300">
                  • {totalSamples1h.toLocaleString('vi-VN')} Probe Samples (1h)
                </span>
              )}
              {sessionProbesCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
                  +{sessionProbesCount} Live Checks
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tracking-tight">
              Global Cloud &amp; SaaS Operations Center
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Giám sát hợp nhất độ trễ hạ tầng đám mây toàn cầu, phát hiện bất thường và phân tích lan truyền đứt gãy chuỗi dịch vụ số.
            </p>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/radar"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500/15 to-blue-600/15 hover:from-sky-500/25 hover:to-blue-600/25 dark:from-cyan-500/20 dark:to-blue-600/20 dark:hover:from-cyan-500/30 dark:hover:to-blue-600/30 border border-sky-400/45 dark:border-cyan-400/40 text-xs font-bold text-sky-800 dark:text-cyan-200 shadow-xs dark:shadow-lg dark:shadow-cyan-950/50 transition-all"
          >
            <Globe className="w-4 h-4 text-sky-600 dark:text-cyan-300" />
            Global Radar Map
          </Link>
          <Link
            to="/dependencies"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-900/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-all"
          >
            <Network className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Dependency Graph
          </Link>
          <Link
            to="/workers"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-900/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-all"
          >
            <ServerCog className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Worker Fleet
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <StatusCard
          title="Cloud Providers"
          value={summary.totalProviders ?? providers.length}
          badge="Tier-1"
          subtitle="Nhà cung cấp Cloud & SaaS"
          icon={Building2}
          tone="cyan"
        />
        <StatusCard
          title="Total Services"
          value={summary.totalServices ?? 0}
          badge={`${regions.length} POPs`}
          subtitle="Endpoints đang theo dõi"
          icon={Server}
          tone="blue"
        />
        <StatusCard
          title="Operational"
          value={summary.operationalServices ?? 0}
          badge={`${slaRatio}%`}
          subtitle="Đạt chuẩn SLA ổn định"
          icon={CheckCircle2}
          tone="operational"
        />
        <StatusCard
          title="Degraded"
          value={summary.degradedServices ?? 0}
          badge="Warn"
          subtitle="Suy giảm hiệu năng / độ trễ"
          icon={AlertTriangle}
          tone="degraded"
        />
        <StatusCard
          title="Outage"
          value={summary.outageServices ?? 0}
          badge="Crit"
          subtitle="Gián đoạn kết nối dịch vụ"
          icon={AlertOctagon}
          tone="outage"
        />
        <StatusCard
          title="Active Incidents"
          value={summary.activeIncidents ?? 0}
          badge="Open"
          subtitle="Sự cố đang mở điều tra"
          icon={ShieldAlert}
          tone={summary.activeIncidents > 0 ? 'outage' : 'operational'}
        />
      </div>

      {/* Row 2: Global Monitoring Map + Area Gradient Response Time Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
                Global Backbone &amp; POP Telemetry Radar
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Trực quan hóa tuyến cáp trục liên lục địa và trạng thái các vùng Cloud trọng yếu
              </p>
            </div>
            <Link
              to="/radar"
              className="text-xs font-semibold text-sky-700 hover:text-sky-600 dark:text-cyan-400 dark:hover:text-cyan-300 inline-flex items-center gap-1"
            >
              Mở chế độ Radar chuyên sâu <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {regions.length > 0 ? (
            <MonitoringMap
              regions={regions}
              heightClass="h-[350px]"
              showLegend={true}
              compactHud={false}
            />
          ) : (
            <EmptyState
              title="Chưa có tọa độ vùng giám sát"
              description="Backend chưa trả về danh sách điểm giám sát tại endpoint /api/monitoring/regions."
            />
          )}
        </section>

        <section className="xl:col-span-5 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
                Response Time Telemetry (ms)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Phân bố độ trễ phản hồi theo thời gian thực so với ngưỡng SLA 250ms
              </p>
            </div>
            <Link
              to="/services"
              className="text-xs font-semibold text-sky-700 hover:text-sky-600 dark:text-cyan-400 dark:hover:text-cyan-300 inline-flex items-center gap-1"
            >
              Danh mục Services <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex-1 flex items-center">
            <ResponseTimeChart data={metrics} height={315} />
          </div>
        </section>
      </div>

      {/* Row 2.5: Live Worker Probe Stream (Growing Real-Time Log & Pages) */}
      <LiveProbeStream defaultPageSize={8} />

      {/* Row 3: Provider Status Matrix + Recent Incidents */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Provider Health Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tình trạng khả dụng, tỷ lệ SLA và độ trễ trung bình của từng nhà cung cấp
              </p>
            </div>
            <Link
              to="/services"
              className="text-xs font-semibold text-sky-700 hover:text-sky-600 dark:text-cyan-400 dark:hover:text-cyan-300 shrink-0"
            >
              Xem toàn bộ {summary.totalServices ?? 0} dịch vụ &rarr;
            </Link>
          </div>

          {providers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {providers.map((provider) => (
                <ProviderCard key={provider.id} provider={provider} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Chưa có danh sách nhà cung cấp"
              description="Không nhận được dữ liệu nhà cung cấp từ API /api/providers."
            />
          )}
        </section>

        <section className="xl:col-span-5 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Active &amp; Recent Incidents
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cảnh báo sự cố hạ tầng và tác động chuỗi dịch vụ mới nhất
              </p>
            </div>
            <Link
              to="/incidents"
              className="text-xs font-semibold text-sky-700 hover:text-sky-600 dark:text-cyan-400 dark:hover:text-cyan-300 shrink-0"
            >
              Outage Intelligence &rarr;
            </Link>
          </div>

          {recentIncidents.length > 0 ? (
            <div className="space-y-3">
              {recentIncidents.map((inc) => (
                <IncidentCard key={inc.id} incident={inc} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="Không có sự cố gần đây"
              description="Toàn bộ hạ tầng đang vận hành bình thường."
            />
          )}
        </section>
      </div>
    </div>
  );
}
