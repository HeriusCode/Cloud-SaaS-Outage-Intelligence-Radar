import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Radio,
  Trash2,
} from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import EmptyState from './EmptyState.jsx';
import { ProviderEmblem } from '../assets/providerIcons.jsx';
import { useMonitoring } from '../hooks/useMonitoring.js';
import { formatRelativeTime, formatTimeShort } from '../utils/formatDate.js';

function buildPageNumbers(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages = [1];
  const start = Math.max(2, current - 2);
  const end = Math.min(total - 1, current + 2);
  if (start > 2) pages.push('...');
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (end < total - 1) pages.push('...');
  pages.push(total);
  return pages;
}

export default function LiveProbeStream({ defaultPageSize = 8, compact = false }) {
  const {
    probeStream,
    sessionProbesCount,
    lastBatchCount,
    totalSamples1h,
    activeProbedTargetsCount,
    refreshInterval,
    isRefreshing,
    clearProbeStream,
  } = useMonitoring();

  const [statusFilter, setStatusFilter] = useState('all');
  const [pausedView, setPausedView] = useState(false);
  const [frozenSnapshot, setFrozenSnapshot] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  useEffect(() => {
    if (pausedView) {
      setFrozenSnapshot((prev) => prev || probeStream);
    } else {
      setFrozenSnapshot(null);
    }
  }, [pausedView, probeStream]);

  const sourceList = pausedView && frozenSnapshot ? frozenSnapshot : probeStream;

  const filteredEvents = useMemo(() => {
    if (statusFilter === 'all') return sourceList;
    if (statusFilter === 'issues') {
      return sourceList.filter((e) => e.status === 'degraded' || e.status === 'outage');
    }
    return sourceList.filter((e) => e.status === statusFilter);
  }, [sourceList, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / pageSize));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedEvents = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredEvents.slice(start, start + pageSize);
  }, [filteredEvents, currentPage, pageSize]);

  const pageTabs = useMemo(
    () => buildPageNumbers(currentPage, totalPages),
    [currentPage, totalPages]
  );

  const pendingBehindPause =
    pausedView && frozenSnapshot ? Math.max(0, probeStream.length - frozenSnapshot.length) : 0;

  return (
    <section className="noc-card border border-slate-200/90 dark:border-cyan-500/25 rounded-2xl overflow-hidden shadow-xs dark:shadow-lg dark:shadow-cyan-950/20">
      {/* Top Telemetry Banner */}
      <div className="p-4 sm:p-5 border-b border-slate-200/90 dark:border-slate-800/90 bg-gradient-to-r from-sky-500/[0.06] via-cyan-500/[0.03] to-transparent dark:from-cyan-500/[0.08] dark:via-blue-500/[0.03] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold uppercase tracking-wider">
              <span
                className={`w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 ${
                  refreshInterval > 0 ? 'animate-ping' : ''
                }`}
              />
              <Radio className="w-3 h-3" />
              {refreshInterval > 0 ? `ACTIVE PROBE STREAM (${refreshInterval}s)` : 'MANUAL SNAPSHOT'}
            </span>

            {lastBatchCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/15 dark:bg-cyan-500/20 border border-sky-400/45 dark:border-cyan-400/40 text-sky-800 dark:text-cyan-200 text-[10px] font-mono font-bold">
                +{lastBatchCount} mẫu đo vừa thu thập
              </span>
            )}

            {isRefreshing && (
              <span className="text-[11px] font-mono text-sky-600 dark:text-cyan-300 animate-pulse">
                • Đang đồng bộ Worker...
              </span>
            )}
          </div>

          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            Live Worker Probe Telemetry Stream (Luồng thu thập liên tục)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mỗi khi Worker hoàn tất một lượt đo mới (`last_checked_at` thay đổi), bản ghi sẽ tự động nối thêm vào nhật ký và tăng số trang theo thời gian thực.
          </p>
        </div>

        {/* Live Growing Counters & Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {totalSamples1h !== null && (
            <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#081224] border border-slate-200 dark:border-slate-800 text-xs font-mono">
              <span className="text-slate-500 dark:text-slate-400">Tổng mẫu (1h): </span>
              <strong className="text-sky-700 dark:text-cyan-300">
                {totalSamples1h.toLocaleString('vi-VN')}
              </strong>
            </div>
          )}

          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#081224] border border-emerald-400/45 dark:border-emerald-500/30 text-xs font-mono">
            <span className="text-slate-500 dark:text-slate-400">Đã thu thập phiên này: </span>
            <strong className="text-emerald-600 dark:text-emerald-400">
              {sessionProbesCount.toLocaleString('vi-VN')} lượt
            </strong>
            <span className="text-slate-400 dark:text-slate-500">
              {' '}
              ({totalPages} trang • {activeProbedTargetsCount} active targets)
            </span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Lọc trạng thái lượt đo"
            className="bg-white dark:bg-[#081224] border border-slate-200 dark:border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-cyan-400"
          >
            <option value="all">Tất cả lượt đo ({sourceList.length})</option>
            <option value="issues">Chỉ Degraded / Outage</option>
            <option value="operational">Chỉ Operational</option>
          </select>

          <button
            type="button"
            onClick={() => setPausedView((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
              pausedView
                ? 'bg-amber-500/15 border-amber-500/45 text-amber-800 dark:text-amber-300'
                : 'bg-white hover:bg-slate-100 dark:bg-[#081224] dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200'
            }`}
            title="Tạm dừng cuộn bảng để xem các trang cũ trong khi Worker vẫn tiếp tục thu thập ngầm"
          >
            {pausedView ? (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Tiếp tục luồng {pendingBehindPause > 0 ? `(+${pendingBehindPause})` : ''}
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Giữ trang
              </>
            )}
          </button>

          {probeStream.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearProbeStream();
                setCurrentPage(1);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-500/10 dark:bg-[#081224] dark:hover:bg-rose-500/15 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-300 transition-colors cursor-pointer"
              title="Đặt lại bộ đếm phiên theo dõi"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Stream Table */}
      {filteredEvents.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="Đang chờ lượt đo tiếp theo từ Worker..."
            description="Ngay khi các node Worker gửi kết quả kiểm tra mới về Backend, từng bản ghi sẽ tự động xuất hiện liên tục tại đây."
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-[#081121] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  <th className="px-4 py-3">#Seq</th>
                  <th className="px-4 py-3">Thời điểm đo</th>
                  <th className="px-4 py-3">Provider &amp; Endpoint</th>
                  {!compact && <th className="px-4 py-3">Region / Phương thức</th>}
                  <th className="px-4 py-3">Response Time</th>
                  <th className="px-4 py-3 text-right">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-xs sm:text-sm">
                {paginatedEvents.map((ev) => {
                  const pad = compact ? 'px-4 py-2.5' : 'px-4 py-3';
                  return (
                    <tr
                      key={ev.eventKey}
                      className={`transition-all duration-500 ${
                        ev.isFresh
                          ? 'bg-emerald-500/[0.10] dark:bg-cyan-500/[0.11]'
                          : 'hover:bg-sky-500/[0.05] dark:hover:bg-cyan-500/[0.04]'
                      }`}
                    >
                      <td className={`${pad} font-mono text-xs whitespace-nowrap`}>
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            #{ev.seq}
                          </span>
                          {ev.isFresh && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500 text-white dark:bg-cyan-400 dark:text-slate-950 text-[9px] font-extrabold uppercase tracking-wider animate-pulse">
                              NEW
                            </span>
                          )}
                        </div>
                      </td>

                      <td className={`${pad} font-mono text-xs whitespace-nowrap`}>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatTimeShort(ev.checkedAt)}
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {formatRelativeTime(ev.checkedAt)}
                        </span>
                      </td>

                      <td className={pad}>
                        <div className="flex items-center gap-2.5">
                          <ProviderEmblem
                            providerId={ev.providerId}
                            name={ev.providerName}
                            className="w-7 h-7 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                              {ev.serviceName}
                            </div>
                            <Link
                              to={`/providers/${encodeURIComponent(ev.providerId)}`}
                              className="text-[11px] font-mono font-semibold text-sky-700 hover:underline dark:text-cyan-400"
                            >
                              {ev.providerName}
                            </Link>
                          </div>
                        </div>
                      </td>

                      {!compact && (
                        <td className={`${pad} font-mono text-xs whitespace-nowrap`}>
                          <span className="text-slate-800 dark:text-slate-200 font-semibold">
                            {ev.region}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                            {ev.endpointType || 'Active Probe'}
                            {ev.workerId ? ` • Node #${ev.workerId}` : ''}
                          </span>
                        </td>
                      )}

                      <td className={`${pad} font-mono whitespace-nowrap`}>
                        {ev.responseTime !== null && ev.responseTime !== undefined ? (
                          <div className="inline-flex items-center gap-2">
                            <span
                              className={`font-bold ${
                                ev.responseTime > 350
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : ev.responseTime > 200
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {ev.responseTime} ms
                            </span>
                            {ev.deltaMs !== null && ev.deltaMs !== 0 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                                  ev.deltaMs > 0
                                    ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                    : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {ev.deltaMs > 0 ? `+${ev.deltaMs}ms` : `${ev.deltaMs}ms`}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            Status Feed
                          </span>
                        )}
                      </td>

                      <td className={`${pad} text-right whitespace-nowrap`}>
                        <StatusBadge status={ev.status} size="xs" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Growing Numbered Page Tabs Footer */}
          <div className="px-4 py-3 bg-slate-50/90 dark:bg-[#081121]/90 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span>Hiển thị:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-800 dark:text-slate-200 font-mono"
              >
                <option value={6}>6 / trang</option>
                <option value={8}>8 / trang</option>
                <option value={12}>12 / trang</option>
                <option value={20}>20 / trang</option>
              </select>
              <span className="font-mono">
                • Tổng <strong className="text-slate-900 dark:text-white">{filteredEvents.length}</strong> bản ghi ({totalPages} tab trang)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 disabled:opacity-40 hover:border-sky-400 dark:hover:border-cyan-500/40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Trước
              </button>

              {pageTabs.map((tab, idx) =>
                tab === '...' ? (
                  <span key={`ellipsis-${idx}`} className="px-1.5 font-mono text-slate-400">
                    ...
                  </span>
                ) : (
                  <button
                    key={`page-${tab}`}
                    type="button"
                    onClick={() => setCurrentPage(tab)}
                    className={`min-w-[32px] px-2.5 py-1.5 rounded-xl font-mono font-bold border transition-all cursor-pointer ${
                      currentPage === tab
                        ? 'bg-gradient-to-r from-sky-500 to-blue-600 dark:from-cyan-500 dark:to-blue-600 text-white dark:text-slate-950 border-transparent shadow-xs'
                        : 'bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 disabled:opacity-40 hover:border-sky-400 dark:hover:border-cyan-500/40 cursor-pointer"
              >
                Sau
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
