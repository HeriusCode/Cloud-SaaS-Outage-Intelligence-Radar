import React, { useCallback, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  HardDrive,
  MemoryStick,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  Search,
  ServerCog,
  Terminal,
  Wifi,
  X,
} from 'lucide-react';
import StatusCard from '../components/StatusCard.jsx';
import LiveProbeStream from '../components/LiveProbeStream.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { monitoringApi, parseApiError } from '../services/api.js';
import { useMonitoring, useMonitoringResource } from '../hooks/useMonitoring.js';
import { formatDateTime, formatRelativeTime } from '../utils/formatDate.js';

const WORKER_STATUS_META = {
  online: {
    label: 'Online',
    dotClass: 'bg-emerald-500 animate-pulse',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 border-emerald-500/35 dark:text-emerald-400 dark:border-emerald-500/30',
  },
  busy: {
    label: 'Scanning',
    dotClass: 'bg-sky-500 animate-pulse',
    badgeClass:
      'bg-sky-500/15 text-sky-700 border-sky-500/35 dark:text-cyan-300 dark:border-cyan-400/35',
  },
  degraded: {
    label: 'High Load / Stale',
    dotClass: 'bg-amber-500',
    badgeClass:
      'bg-amber-500/15 text-amber-700 border-amber-500/35 dark:text-amber-300 dark:border-amber-500/30',
  },
  paused: {
    label: 'Paused',
    dotClass: 'bg-slate-400',
    badgeClass:
      'bg-slate-500/15 text-slate-700 border-slate-400/40 dark:text-slate-300 dark:border-slate-500/30',
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-rose-500',
    badgeClass:
      'bg-rose-500/15 text-rose-700 border-rose-500/35 dark:text-rose-400 dark:border-rose-500/30',
  },
  unknown: {
    label: 'Unknown',
    dotClass: 'bg-slate-500',
    badgeClass:
      'bg-slate-500/15 text-slate-700 border-slate-400/40 dark:text-slate-300 dark:border-slate-500/30',
  },
};

function WorkerStatusBadge({ status }) {
  const meta = WORKER_STATUS_META[status] || WORKER_STATUS_META.unknown;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full border ${meta.badgeClass}`}
    >
      <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

function getResourceBarColor(pct) {
  if (pct === null || pct === undefined) return 'bg-slate-400 dark:bg-slate-600';
  if (pct >= 85) return 'bg-gradient-to-r from-rose-500 to-red-600';
  if (pct >= 70) return 'bg-gradient-to-r from-amber-500 to-orange-500';
  return 'bg-gradient-to-r from-emerald-500 to-cyan-500 dark:from-emerald-400 dark:to-cyan-400';
}

function getResourceTextColor(pct) {
  if (pct === null || pct === undefined) return 'text-slate-400 dark:text-slate-500';
  if (pct >= 85) return 'text-rose-600 dark:text-rose-400';
  if (pct >= 70) return 'text-amber-600 dark:text-amber-400';
  return 'text-emerald-600 dark:text-emerald-400';
}

function formatThroughput(kbps) {
  if (kbps === null || kbps === undefined) return 'N/A';
  if (kbps >= 1024) return `${(kbps / 1024).toFixed(2)} MB/s`;
  return `${kbps} KB/s`;
}

export default function Workers() {
  const {
    theme,
    probeStream,
    totalSamples1h,
    dbTotalChecks,
    dbWorkerStats,
    sessionProbesCount,
    activeProbedTargetsCount,
  } = useMonitoring();
  const isLight = theme === 'light';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);

  const fetchWorkers = useCallback(async ({ signal }) => {
    return monitoringApi.getWorkers({ signal });
  }, []);

  const { data: workersData, loading, error, retry } = useMonitoringResource(fetchWorkers, []);
  const workers = workersData || [];

  const roleOptions = useMemo(() => {
    const set = new Set();
    workers.forEach((w) => {
      if (w.role) set.add(w.role);
    });
    return Array.from(set);
  }, [workers]);

  const enrichedWorkers = useMemo(() => {
    const statMap = new Map();
    (dbWorkerStats || []).forEach((st) => {
      const keyById = st.id ?? st.node_id ?? st.worker_id;
      const keyByName = (st.node_name ?? st.name ?? '').toLowerCase();
      if (keyById !== undefined && keyById !== null) statMap.set(`id:${keyById}`, st);
      if (keyByName) statMap.set(`name:${keyByName}`, st);
    });

    return workers.map((w) => {
      const matchedStat =
        statMap.get(`id:${w.id}`) || statMap.get(`name:${String(w.name).toLowerCase()}`);
      const statChecks = matchedStat
        ? Number(
            matchedStat.total_checks ??
              matchedStat.so_ban_ghi ??
              matchedStat.checks_count ??
              0
          )
        : null;
      const statLatest =
        matchedStat?.last_checked_at ??
        matchedStat?.ban_ghi_moi_nhat ??
        matchedStat?.last_heartbeat ??
        null;

      const resolvedTotalChecks =
        w.totalChecks !== null && w.totalChecks !== undefined ? w.totalChecks : statChecks;

      const sessionNodeCount = probeStream.filter(
        (ev) =>
          (ev.workerId && String(ev.workerId) === String(w.id)) ||
          (ev.workerName && String(ev.workerName).toLowerCase() === String(w.name).toLowerCase())
      ).length;

      return {
        ...w,
        resolvedTotalChecks,
        sessionNodeCount,
        lastHeartbeat: w.lastHeartbeat || statLatest,
      };
    });
  }, [workers, dbWorkerStats, probeStream]);

  const filteredWorkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedWorkers.filter((w) => {
      const matchStatus = statusFilter === 'all' || w.status === statusFilter;
      const matchRole = roleFilter === 'all' || w.role === roleFilter;
      const matchQuery =
        !q ||
        w.name.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q) ||
        String(w.location || '').toLowerCase().includes(q) ||
        String(w.ip || '').toLowerCase().includes(q) ||
        String(w.hardware?.hostname || '').toLowerCase().includes(q) ||
        String(w.hardware?.os || '').toLowerCase().includes(q);
      return matchStatus && matchRole && matchQuery;
    });
  }, [enrichedWorkers, searchQuery, statusFilter, roleFilter]);

  const fleetStats = useMemo(() => {
    const total = enrichedWorkers.length;
    const active = enrichedWorkers.filter(
      (w) => w.status === 'online' || w.status === 'busy'
    ).length;
    const attention = enrichedWorkers.filter(
      (w) => w.status === 'offline' || w.status === 'degraded' || w.status === 'paused'
    ).length;
    const sumWorkerChecks = enrichedWorkers.reduce(
      (acc, w) => acc + (Number(w.resolvedTotalChecks) || 0),
      0
    );

    const cpuList = workers
      .map((w) => w.hardware?.cpuPercent)
      .filter((v) => v !== null && v !== undefined);
    const ramList = workers
      .map((w) => w.hardware?.ramPercent)
      .filter((v) => v !== null && v !== undefined);

    const avgCpu = cpuList.length
      ? Math.round(cpuList.reduce((a, b) => a + b, 0) / cpuList.length)
      : null;
    const avgRam = ramList.length
      ? Math.round(ramList.reduce((a, b) => a + b, 0) / ramList.length)
      : null;

    return { total, active, attention, avgCpu, avgRam, sumWorkerChecks };
  }, [enrichedWorkers]);

  const handleOpenDetail = async (worker) => {
    setSelectedWorker(worker);
    setDetailLoading(true);
    try {
      const fresh = await monitoringApi.getWorkerById(worker.id);
      if (fresh) setSelectedWorker(fresh);
    } catch {
      // Giữ thông tin từ danh sách nếu Backend chưa tách endpoint /workers/{id}
    } finally {
      setDetailLoading(false);
    }
  };

  const handleTriggerScan = async (worker) => {
    setActionBusyId(worker.id);
    setActionNotice(null);
    try {
      await monitoringApi.triggerWorkerScan(worker.id);
      setActionNotice({
        ok: true,
        text: `Đã gửi lệnh quét tức thời tới Worker "${worker.name}" (${worker.id}).`,
      });
      retry();
    } catch (err) {
      const parsed = parseApiError(err);
      setActionNotice({
        ok: false,
        text: `Không thể gửi lệnh quét tới "${worker.name}": ${parsed.message}`,
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleTogglePower = async (worker) => {
    const nextAction = worker.status === 'paused' ? 'resume' : 'pause';
    setActionBusyId(worker.id);
    setActionNotice(null);
    try {
      await monitoringApi.setWorkerPowerState(worker.id, nextAction);
      setActionNotice({
        ok: true,
        text:
          nextAction === 'pause'
            ? `Đã gửi yêu cầu tạm dừng Worker "${worker.name}".`
            : `Đã gửi yêu cầu kích hoạt lại Worker "${worker.name}".`,
      });
      retry();
    } catch (err) {
      const parsed = parseApiError(err);
      setActionNotice({
        ok: false,
        text: `Thao tác ${nextAction} thất bại trên "${worker.name}": ${parsed.message}`,
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setRoleFilter('all');
  };

  if (loading && !workersData) {
    return <Loading message="Đang đồng bộ danh sách Worker & thông số phần cứng..." />;
  }

  if (error && !workersData) {
    return (
      <ErrorState
        title="Không thể tải danh sách Worker từ Backend"
        message={error}
        onRetry={retry}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <ServerCog className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
            Worker &amp; Probe Fleet Management
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Giám sát trạng thái sống (Heartbeat), năng suất thực thi tác vụ và tài nguyên phần cứng Linux (CPU, RAM, Disk, Network) của từng Worker.
          </p>
        </div>
        <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-noc-surface border border-slate-200 dark:border-slate-800 px-3.5 py-1.5 rounded-xl">
          Fleet Nodes: {filteredWorkers.length} / {workers.length}
        </span>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatusCard
          title="Registered Workers"
          value={fleetStats.total}
          badge="Fleet"
          subtitle="Tổng node Worker đăng ký"
          icon={ServerCog}
          tone="cyan"
        />
        <StatusCard
          title="Active & Online"
          value={fleetStats.active}
          badge="Healthy"
          subtitle="Đang gửi Heartbeat & thực thi job"
          icon={CheckCircle2}
          tone="operational"
        />
        <StatusCard
          title="Attention / Offline"
          value={fleetStats.attention}
          badge="Check"
          subtitle="Quá tải, tạm dừng hoặc mất kết nối"
          icon={AlertTriangle}
          tone={fleetStats.attention > 0 ? 'outage' : 'operational'}
        />
        {fleetStats.avgCpu !== null ? (
          <StatusCard
            title="Avg Hardware Load"
            value={`${fleetStats.avgCpu}%`}
            badge={fleetStats.avgRam !== null ? `RAM ${fleetStats.avgRam}%` : 'Host'}
            subtitle="Tải CPU & RAM trung bình toàn cụm"
            icon={Cpu}
            tone={fleetStats.avgCpu >= 80 ? 'degraded' : 'blue'}
          />
        ) : (
          <StatusCard
            title={
              dbTotalChecks || fleetStats.sumWorkerChecks > 0
                ? 'Total DB Checks'
                : 'Probe Samples (1h)'
            }
            value={
              dbTotalChecks
                ? dbTotalChecks.toLocaleString('vi-VN')
                : fleetStats.sumWorkerChecks > 0
                ? fleetStats.sumWorkerChecks.toLocaleString('vi-VN')
                : totalSamples1h !== null
                ? totalSamples1h.toLocaleString('vi-VN')
                : `${sessionProbesCount}`
            }
            badge={`+${sessionProbesCount} Live`}
            subtitle="Tổng bản ghi đo kiểm cụm Worker thu thập"
            icon={Database}
            tone="blue"
          />
        )}
      </div>

      {/* Action Feedback Banner */}
      {actionNotice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
            actionNotice.ok
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/35 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{actionNotice.text}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên Worker, ID, Hostname, IP, Location hoặc hệ điều hành Linux..."
            className="w-full bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Lọc trạng thái Worker"
            className="bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="online">Online</option>
            <option value="busy">Scanning / Busy</option>
            <option value="degraded">High Load / Stale</option>
            <option value="paused">Paused</option>
            <option value="offline">Offline</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Lọc vai trò Worker"
            className="bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Tất cả vai trò (Role)</option>
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>

          {(searchQuery || statusFilter !== 'all' || roleFilter !== 'all') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-cyan-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Worker Fleet Cards or EmptyState */}
      {filteredWorkers.length === 0 ? (
        <EmptyState
          title={
            workers.length === 0
              ? 'Chưa có Worker nào đăng ký với Backend'
              : 'Không tìm thấy Worker khớp bộ lọc'
          }
          description={
            workers.length === 0
              ? 'Khi các tiến trình / container Worker bắt đầu gửi gói Heartbeat kèm thông số phần cứng về endpoint /workers của Backend, danh sách sẽ tự động hiển thị tại đây.'
              : 'Hãy thử xóa từ khóa hoặc đặt lại điều kiện lọc trạng thái / vai trò.'
          }
          actionLabel={workers.length > 0 ? 'Đặt lại bộ lọc' : 'Làm mới danh sách'}
          onAction={workers.length > 0 ? resetFilters : retry}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredWorkers.map((worker) => {
            const hw = worker.hardware || {};
            const isBusy = actionBusyId === worker.id;

            return (
              <div
                key={worker.id}
                className="noc-card border border-slate-200/90 dark:border-slate-800 hover:border-sky-400/60 dark:hover:border-cyan-400/40 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all"
              >
                {/* Top Row: Identity & Status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                        {worker.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-sky-500/12 dark:bg-cyan-500/12 border border-sky-400/35 dark:border-cyan-400/25 text-[11px] font-mono font-semibold text-sky-700 dark:text-cyan-300">
                        {worker.role}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                      <span>ID: {worker.id}</span>
                      {worker.ip && <span>• IP: {worker.ip}</span>}
                      {worker.location && <span>• {worker.location}</span>}
                    </div>
                  </div>
                  <WorkerStatusBadge status={worker.status} />
                </div>

                {/* Highlighted Collected Data Counter Box per Worker */}
                {(() => {
                  const hasDbCount =
                    worker.resolvedTotalChecks !== null &&
                    worker.resolvedTotalChecks !== undefined;
                  const est1hPerWorker =
                    !hasDbCount && totalSamples1h !== null && worker.status === 'online'
                      ? Math.round(totalSamples1h / Math.max(1, fleetStats.active))
                      : null;
                  const sharePct =
                    hasDbCount && fleetStats.sumWorkerChecks > 0
                      ? Math.round((worker.resolvedTotalChecks / fleetStats.sumWorkerChecks) * 100)
                      : null;

                  return (
                    <div className="p-3.5 rounded-xl bg-gradient-to-r from-sky-500/[0.08] via-cyan-500/[0.05] to-emerald-500/[0.05] dark:from-cyan-500/[0.12] dark:via-sky-500/[0.06] dark:to-emerald-500/[0.06] border border-sky-400/40 dark:border-cyan-400/30 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                          <Database className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                          {hasDbCount
                            ? 'Tổng bản ghi đã thu thập (PostgreSQL)'
                            : 'Sản lượng mẫu đo thu thập (1h gần nhất)'}
                        </span>

                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-base sm:text-lg font-extrabold text-sky-700 dark:text-cyan-300">
                            {hasDbCount
                              ? `${worker.resolvedTotalChecks.toLocaleString('vi-VN')} bản ghi`
                              : est1hPerWorker !== null
                              ? `~${est1hPerWorker.toLocaleString('vi-VN')} mẫu`
                              : `${worker.sessionNodeCount || sessionProbesCount} mẫu`}
                          </span>
                          {sharePct !== null && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              {sharePct}% tổng cụm
                            </span>
                          )}
                        </div>
                      </div>

                      {sharePct !== null && (
                        <div className="w-full h-1.5 rounded-full bg-slate-200/90 dark:bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 dark:from-cyan-400 dark:to-emerald-400 transition-all duration-500"
                            style={{ width: `${Math.max(6, sharePct)}%` }}
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        <span>
                          Bản ghi mới nhất:{' '}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {formatDateTime(
                              worker.lastHeartbeat ||
                                (worker.status === 'online' ? probeStream[0]?.checkedAt : null)
                            )}
                          </strong>
                        </span>
                        {worker.isStaleHeartbeat ? (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">
                            ⚠ Ngừng gửi dữ liệu &gt; 15 phút
                          </span>
                        ) : worker.sessionNodeCount > 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            +{worker.sessionNodeCount} mới trong phiên
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })()}

                {/* Linux OS / Hostname / Heartbeat Meta Strip */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 block">
                      Host / OS
                    </span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate block">
                      {hw.os || hw.hostname || 'Linux Host'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 block">
                      Kernel / Arch
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 truncate block">
                      {hw.kernel || hw.arch || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 block">
                      {worker.lastHeartbeat ? 'Last Heartbeat' : 'Latest Probe Sync'}
                    </span>
                    <span className="font-mono font-semibold text-sky-700 dark:text-cyan-300 truncate block">
                      {formatRelativeTime(
                        worker.lastHeartbeat ||
                          (worker.status === 'online' ? probeStream[0]?.checkedAt : null)
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 dark:text-slate-500 block">
                      Uptime
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 truncate block">
                      {worker.uptime || 'N/A'}
                    </span>
                  </div>
                </div>

                {/* Hardware Gauges: CPU, RAM, Disk, Network */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                  {/* CPU Gauge */}
                  <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Cpu className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                        CPU {hw.cpuCores ? `(${hw.cpuCores} vCPU)` : ''}
                      </span>
                      <span className={`font-mono font-bold ${getResourceTextColor(hw.cpuPercent)}`}>
                        {hw.cpuPercent !== null && hw.cpuPercent !== undefined
                          ? `${hw.cpuPercent}%`
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${getResourceBarColor(
                          hw.cpuPercent
                        )}`}
                        style={{ width: `${hw.cpuPercent ?? 0}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {hw.loadAvg
                        ? `Load Avg: ${hw.loadAvg.join(' / ')}`
                        : hw.cpuModel || 'Chưa gửi Load Avg'}
                    </div>
                  </div>

                  {/* RAM Gauge */}
                  <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <MemoryStick className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                        RAM Memory
                      </span>
                      <span className={`font-mono font-bold ${getResourceTextColor(hw.ramPercent)}`}>
                        {hw.ramPercent !== null && hw.ramPercent !== undefined
                          ? `${hw.ramPercent}%`
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${getResourceBarColor(
                          hw.ramPercent
                        )}`}
                        style={{ width: `${hw.ramPercent ?? 0}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {hw.ramUsedGb !== null && hw.ramTotalGb !== null
                        ? `${hw.ramUsedGb} GB / ${hw.ramTotalGb} GB`
                        : 'Chưa gửi dung lượng RAM'}
                    </div>
                  </div>

                  {/* Disk Storage Gauge */}
                  <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                        Disk Storage
                      </span>
                      <span
                        className={`font-mono font-bold ${getResourceTextColor(hw.diskPercent)}`}
                      >
                        {hw.diskPercent !== null && hw.diskPercent !== undefined
                          ? `${hw.diskPercent}%`
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${getResourceBarColor(
                          hw.diskPercent
                        )}`}
                        style={{ width: `${hw.diskPercent ?? 0}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {hw.diskUsedGb !== null && hw.diskTotalGb !== null
                        ? `${hw.diskUsedGb} GB / ${hw.diskTotalGb} GB`
                        : 'Chưa gửi dung lượng ổ cứng'}
                    </div>
                  </div>

                  {/* Network I/O & Execution Stats */}
                  <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800/80 flex flex-col justify-between space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Wifi className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                        Network I/O
                      </span>
                      {worker.heartbeatPingMs !== null && (
                        <span className="font-mono text-[11px] text-sky-700 dark:text-cyan-300">
                          Ping {worker.heartbeatPingMs}ms
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between font-mono text-[11px] pt-0.5">
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <ArrowDownToLine className="w-3 h-3" />
                        RX: {formatThroughput(hw.netRxKbps)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-sky-700 dark:text-cyan-300">
                        <ArrowUpFromLine className="w-3 h-3" />
                        TX: {formatThroughput(hw.netTxKbps)}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {worker.jobsCompleted > 0 || worker.jobsFailed > 0 ? (
                        <>
                          Jobs:{' '}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {worker.jobsCompleted}
                          </strong>{' '}
                          OK •{' '}
                          <span
                            className={
                              worker.jobsFailed > 0
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : ''
                            }
                          >
                            {worker.jobsFailed} Err
                          </span>
                        </>
                      ) : totalSamples1h !== null && worker.status === 'online' ? (
                        <>
                          Samples (1h):{' '}
                          <strong className="text-emerald-600 dark:text-emerald-400">
                            ~{Math.round(totalSamples1h / Math.max(1, fleetStats.active)).toLocaleString('vi-VN')}
                          </strong>{' '}
                          checks
                        </>
                      ) : (
                        <>
                          Jobs: <strong className="text-slate-800 dark:text-slate-200">0</strong> OK • 0 Err
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Current Task & Management Actions */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                    {worker.currentTask
                      ? `Task: ${worker.currentTask}`
                      : worker.assignedServicesCount > 0
                      ? `Targets: ${worker.assignedServicesCount} services${
                          worker.scanIntervalSec ? ` • Every ${worker.scanIntervalSec}s` : ''
                        }`
                      : worker.status === 'online' && activeProbedTargetsCount > 0
                      ? `Active Pool: ${activeProbedTargetsCount} endpoints đang quét`
                      : `Targets: ${worker.assignedServicesCount} services`}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy || worker.status === 'offline'}
                      onClick={() => handleTriggerScan(worker)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 dark:bg-cyan-500/15 dark:hover:bg-cyan-500/25 border border-sky-400/45 dark:border-cyan-400/35 text-xs font-semibold text-sky-800 dark:text-cyan-200 disabled:opacity-40 transition-all cursor-pointer"
                      title="Yêu cầu Worker thực hiện chu kỳ quét ngay lập tức"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      Quét ngay
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || worker.status === 'offline'}
                      onClick={() => handleTogglePower(worker)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 transition-all cursor-pointer"
                    >
                      {worker.status === 'paused' ? (
                        <>
                          <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          Tiếp tục
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          Tạm dừng
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenDetail(worker)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-cyan-300 transition-all cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Phần cứng
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Probe Telemetry Stream from Active Workers */}
      <LiveProbeStream defaultPageSize={8} />

      {/* Detailed Hardware & Telemetry Modal */}
      {selectedWorker && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedWorker(null)}
        >
          <div
            className="noc-card border border-slate-200 dark:border-cyan-500/30 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                    {selectedWorker.name}
                  </h3>
                  <WorkerStatusBadge status={selectedWorker.status} />
                </div>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
                  ID: {selectedWorker.id} • Role: {selectedWorker.role}
                  {selectedWorker.version ? ` • Agent v${selectedWorker.version}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWorker(null)}
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Đóng chi tiết Worker"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading && (
              <p className="text-xs font-mono text-sky-700 dark:text-cyan-300">
                Đang truy xuất telemetry mới nhất từ Backend...
              </p>
            )}

            {/* Hardware & Linux System Specs Table */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
                <h4 className="font-bold uppercase tracking-wider text-sky-700 dark:text-cyan-400 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4" />
                  Hệ điều hành &amp; Định danh Linux
                </h4>
                <div className="space-y-1.5 font-mono">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Hostname:</span>
                    <span className="text-slate-900 dark:text-slate-200 font-semibold">
                      {selectedWorker.hardware?.hostname || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">OS Distro:</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {selectedWorker.hardware?.os || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Linux Kernel:</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {selectedWorker.hardware?.kernel || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Architecture:</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {selectedWorker.hardware?.arch || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">IP / Location:</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {[selectedWorker.ip, selectedWorker.location].filter(Boolean).join(' • ') ||
                        'N/A'}
                    </span>
                  </div>
                  {selectedWorker.hardware?.containerId && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Container ID:</span>
                      <span className="text-sky-700 dark:text-cyan-300">
                        {String(selectedWorker.hardware.containerId).slice(0, 12)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
                <h4 className="font-bold uppercase tracking-wider text-sky-700 dark:text-cyan-400 flex items-center gap-1.5">
                  <Cpu className="w-4 h-4" />
                  Tài nguyên Phần cứng tức thời
                </h4>
                <div className="space-y-1.5 font-mono">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">CPU Model:</span>
                    <span className="text-slate-900 dark:text-slate-200 text-right">
                      {selectedWorker.hardware?.cpuModel || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">CPU Load / Cores:</span>
                    <span className="text-slate-900 dark:text-slate-200 font-semibold">
                      {selectedWorker.hardware?.cpuPercent !== null
                        ? `${selectedWorker.hardware.cpuPercent}%`
                        : 'N/A'}
                      {selectedWorker.hardware?.cpuCores
                        ? ` (${selectedWorker.hardware.cpuCores} Cores)`
                        : ''}
                      {selectedWorker.hardware?.cpuTempC !== null &&
                      selectedWorker.hardware?.cpuTempC !== undefined
                        ? ` • ${selectedWorker.hardware.cpuTempC}°C`
                        : ''}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Load Avg (1/5/15m):</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {selectedWorker.hardware?.loadAvg
                        ? selectedWorker.hardware.loadAvg.join(' / ')
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">RAM (Used / Total):</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {selectedWorker.hardware?.ramUsedGb !== null &&
                      selectedWorker.hardware?.ramTotalGb !== null
                        ? `${selectedWorker.hardware.ramUsedGb} / ${selectedWorker.hardware.ramTotalGb} GB (${selectedWorker.hardware.ramPercent}%)`
                        : selectedWorker.hardware?.ramPercent !== null
                        ? `${selectedWorker.hardware.ramPercent}%`
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Disk (Used / Total):</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {selectedWorker.hardware?.diskUsedGb !== null &&
                      selectedWorker.hardware?.diskTotalGb !== null
                        ? `${selectedWorker.hardware.diskUsedGb} / ${selectedWorker.hardware.diskTotalGb} GB (${selectedWorker.hardware.diskPercent}%)`
                        : selectedWorker.hardware?.diskPercent !== null
                        ? `${selectedWorker.hardware.diskPercent}%`
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Last Heartbeat:</span>
                    <span className="text-slate-900 dark:text-slate-200">
                      {formatDateTime(selectedWorker.lastHeartbeat)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Resource History Chart (if provided by Backend) */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
                  Biểu đồ Lịch sử Tài nguyên (% CPU &amp; % RAM)
                </h4>
              </div>

              {selectedWorker.metricsHistory?.length > 0 ? (
                <div style={{ width: '100%', height: 210 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={selectedWorker.metricsHistory}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isLight ? '#e2e8f0' : '#162744'}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="timeLabel"
                        tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        unit="%"
                        tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        width={45}
                      />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="cpuPercent"
                        name="CPU %"
                        stroke="#0ea5e9"
                        fill="#0ea5e9"
                        fillOpacity={0.2}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="ramPercent"
                        name="RAM %"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                  Backend chưa đính kèm chuỗi lịch sử `metricsHistory` cho Worker này (hiện đang hiển thị số đo phần cứng tức thời từ gói Heartbeat mới nhất).
                </p>
              )}
            </div>

            {/* Assigned Targets & Recent Logs */}
            {(selectedWorker.assignedServices?.length > 0 ||
              selectedWorker.recentLogs?.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {selectedWorker.assignedServices?.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
                    <h5 className="font-bold uppercase text-slate-600 dark:text-slate-400">
                      Dịch vụ đang phụ trách ({selectedWorker.assignedServices.length})
                    </h5>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedWorker.assignedServices.map((svc) => (
                        <span
                          key={String(svc)}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                        >
                          {typeof svc === 'object' ? svc.serviceName || svc.name || svc.id : svc}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {selectedWorker.recentLogs?.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2">
                    <h5 className="font-bold uppercase text-slate-600 dark:text-slate-400">
                      Nhật ký thực thi gần nhất
                    </h5>
                    <div className="space-y-1 font-mono text-[11px] text-slate-700 dark:text-slate-300 max-h-32 overflow-y-auto">
                      {selectedWorker.recentLogs.map((log, i) => (
                        <div key={i} className="truncate">
                          {typeof log === 'object' ? log.message || JSON.stringify(log) : log}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setSelectedWorker(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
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
