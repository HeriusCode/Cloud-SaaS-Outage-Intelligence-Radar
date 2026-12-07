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
  Server,
  ShieldAlert,
} from 'lucide-react';
import StatusCard from '../components/StatusCard.jsx';
import MonitoringMap from '../components/MonitoringMap.jsx';
import ResponseTimeChart from '../components/ResponseTimeChart.jsx';
import IncidentCard from '../components/IncidentCard.jsx';
import ProviderCard from '../components/ProviderCard.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { monitoringApi } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';

export default function Dashboard() {
  const fetchDashboardBundle = useCallback(async ({ signal }) => {
    const [summary, providers, regions, incidents, metrics] = await Promise.all([
      monitoringApi.getDashboardSummary({ signal }),
      monitoringApi.getProviders({ signal }),
      monitoringApi.getMonitoringRegions({ signal }),
      monitoringApi.getIncidents({ signal }),
      monitoringApi.getResponseTimeMetrics({ signal }),
    ]);
    return { summary, providers, regions, incidents, metrics };
  }, []);

  const { data, loading, error, retry } = useMonitoringResource(fetchDashboardBundle, []);

  if (loading && !data) {
    return <Loading message="Đang khởi tạo bảng điều khiển trung tâm (NOC Dashboard)..." />;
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

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-100">Global Operations Overview</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Giám sát tập trung tình trạng hạ tầng đám mây, dịch vụ SaaS và cảnh báo đứt gãy chuỗi dịch vụ.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/radar"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-noc-surface hover:bg-noc-panel border border-noc-border text-xs font-medium text-cyan-300 transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            Mở Global Radar
          </Link>
          <Link
            to="/dependencies"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-noc-surface hover:bg-noc-panel border border-noc-border text-xs font-medium text-slate-200 transition-colors"
          >
            Sơ đồ phụ thuộc
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 6 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <StatusCard
          title="Cloud Providers"
          value={summary.totalProviders ?? providers.length}
          subtitle="Nhà cung cấp giám sát"
          icon={Building2}
          tone="cyan"
        />
        <StatusCard
          title="Total Services"
          value={summary.totalServices ?? 0}
          subtitle="Endpoints & dịch vụ"
          icon={Server}
          tone="blue"
        />
        <StatusCard
          title="Operational"
          value={summary.operationalServices ?? 0}
          subtitle="Hoạt động ổn định"
          icon={CheckCircle2}
          tone="operational"
        />
        <StatusCard
          title="Degraded"
          value={summary.degradedServices ?? 0}
          subtitle="Suy giảm hiệu năng"
          icon={AlertTriangle}
          tone="degraded"
        />
        <StatusCard
          title="Outage"
          value={summary.outageServices ?? 0}
          subtitle="Gián đoạn dịch vụ"
          icon={AlertOctagon}
          tone="outage"
        />
        <StatusCard
          title="Active Incidents"
          value={summary.activeIncidents ?? 0}
          subtitle="Sự cố chưa đóng"
          icon={ShieldAlert}
          tone={summary.activeIncidents > 0 ? 'outage' : 'operational'}
        />
      </div>

      {/* Row 2: Global Monitoring Map + Response Time Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 noc-card bg-noc-surface border border-noc-border rounded-xl p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-100 flex items-center gap-2">
                <Globe className="w-4 h-4 text-cyan-400" />
                Global Monitoring Map
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Phân bố các vùng giám sát Cloud/SaaS theo tọa độ từ Backend
              </p>
            </div>
            <Link
              to="/radar"
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
            >
              Chế độ toàn màn hình <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {regions.length > 0 ? (
            <MonitoringMap regions={regions} heightClass="h-[310px]" showLegend={true} />
          ) : (
            <EmptyState
              title="Chưa có tọa độ vùng giám sát"
              description="Backend chưa trả về danh sách điểm giám sát tại endpoint /api/monitoring/regions."
            />
          )}
        </section>

        <section className="xl:col-span-5 noc-card bg-noc-surface border border-noc-border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-100 flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                Response Time Telemetry (ms)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Biến thiên thời gian phản hồi trung bình của các nhà cung cấp chính
              </p>
            </div>
            <Link
              to="/services"
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1"
            >
              Chi tiết dịch vụ <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="flex-1 flex items-center">
            <ResponseTimeChart data={metrics} height={310} />
          </div>
        </section>
      </div>

      {/* Row 3: Provider Status Grid + Recent Incidents */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 noc-card bg-noc-surface border border-noc-border rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-100">
                Provider Status Matrix
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Nhấn vào từng nhà cung cấp để xem danh sách dịch vụ, lịch sử sự cố và biểu đồ độ trễ
              </p>
            </div>
            <Link
              to="/services"
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300 shrink-0"
            >
              Tất cả dịch vụ &rarr;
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

        <section className="xl:col-span-5 noc-card bg-noc-surface border border-noc-border rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-100">
                Recent Incidents
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Cập nhật sự cố mới nhất từ hệ thống thu thập và phân tích
              </p>
            </div>
            <Link
              to="/incidents"
              className="text-xs font-medium text-cyan-400 hover:text-cyan-300 shrink-0"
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
              description="Hiện tại không ghi nhận sự cố nào từ Backend API."
            />
          )}
        </section>
      </div>
    </div>
  );
}
