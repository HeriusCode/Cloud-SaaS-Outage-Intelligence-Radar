import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Database,
  Pause,
  Play,
  Radio,
  Trash2,
} from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import EmptyState from './EmptyState.jsx';
import { ProviderEmblem } from '../assets/providerIcons.jsx';
import { monitoringApi } from '../services/api.js';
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
    dbChecksSupported,
    dbTotalChecks,
    activeProbedTargetsCount,
    refreshInterval,
    refreshTick,
    isRefreshing,
    clearProbeStream,
  } = useMonitoring();

  const [statusFilter, setStatusFilter] = useState('all');
  const [pausedView, setPausedView] = useState(false);
  const [frozenSnapshot, setFrozenSnapshot] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  // Server-side PostgreSQL pagination state when GET /api/checks is available
  const [dbPageData, setDbPageData] = useState({ items: [], total: 0, loading: false });
  const highestDbIdRef = useRef(null);
  const [freshDbIds, setFreshDbIds] = useState(() => new Set());

  useEffect(() => {
    if (!dbChecksSupported || pausedView) return undefined;

    const controller = new AbortController();
    setDbPageData((prev) => ({ ...prev, loading: prev.items.length === 0 }));

    monitoringApi
      .getServiceChecks({
        page: currentPage,
        pageSize,
        status: statusFilter,
        signal: controller.signal,
      })
      .then((res) => {
        if (!res.supported) return;
        const items = res.items || [];

        if (currentPage === 1 && items.length > 0) {
          const maxId = Math.max(...items.map((i) => Number(i.seq) || 0));
          if (highestDbIdRef.current !== null && maxId > highestDbIdRef.current) {
            const prevMax = highestDbIdRef.current;
            const newlyInserted = new Set(
              items.filter((i) => Number(i.seq) > prevMax).map((i) => i.eventKey)
            );
            setFreshDbIds(newlyInserted);
            window.setTimeout(() => setFreshDbIds(new Set()), 4500);
          }
          if (maxId > 0) {
            highestDbIdRef.current = Math.max(highestDbIdRef.current ?? 0, maxId);
          }
        }

        setDbPageData({
          items,
          total: res.total ?? items.length,
          loading: false,
        });
      })
      .catch(() => {
        setDbPageData((prev) => ({ ...prev, loading: false }));
      });

    return () => controller.abort();
  }, [dbChecksSupported, currentPage, pageSize, statusFilter, refreshTick, pausedView]);

  useEffect(() => {
    if (pausedView) {
      setFrozenSnapshot((prev) => prev || probeStream);
    } else {
      setFrozenSnapshot(null);
    }
  }, [pausedView, probeStream]);

  // Fallback localStorage stream when Backend has not exposed GET /api/checks yet
  const sourceList = pausedView && frozenSnapshot ? frozenSnapshot : probeStream;

  const filteredLocalEvents = useMemo(() => {
    if (statusFilter === 'all') return sourceList;
    if (statusFilter === 'issues') {
      return sourceList.filter((e) => e.status === 'degraded' || e.status === 'outage');
    }
    return sourceList.filter((e) => e.status === statusFilter);
  }, [sourceList, statusFilter]);

  const syncedDbTotal = Math.max(dbPageData.total || 0, dbTotalChecks || 0);
  const totalRecords = dbChecksSupported ? syncedDbTotal : filteredLocalEvents.length;

  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedEvents = useMemo(() => {
    if (dbChecksSupported) {
      return dbPageData.items.map((item) => ({
        ...item,
        isFresh: freshDbIds.has(item.eventKey),
      }));
    }
    const start = (currentPage - 1) * pageSize;
    return filteredLocalEvents.slice(start, start + pageSize);
  }, [dbChecksSupported, dbPageData.items, freshDbIds, filteredLocalEvents, currentPage, pageSize]);

  const pageTabs = useMemo(
    () => buildPageNumbers(currentPage, totalPages),
    [currentPage, totalPages]
  );

  const pendingBehindPause =
    !dbChecksSupported && pausedView && frozenSnapshot
      ? Math.max(0, probeStream.length - frozenSnapshot.length)
      : 0;

  return (
    <section className="noc-card border border-slate-200/90 dark:border-cyan-500/25 rounded-2xl overflow-hidden shadow-xs dark:shadow-lg dark:shadow-cyan-950/20">
      {/* Top Telemetry Banner */}
      <div className="p-4 sm:p-5 border-b border-slate-200/90 dark:border-slate-800/90 bg-gradient-to-r from-sky-500/[0.06] via-cyan-500/[0.03] to-transparent dark:from-cyan-500/[0.08] dark:via-blue-500/[0.03] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold uppercase tracking-wider">
              <span
                className={`w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 ${
                  refreshInterval > 0 && !pausedView ? 'animate-ping' : ''
                }`}
              />
              <Radio className="w-3 h-3" />
              {refreshInterval > 0
                ? `ACTIVE PROBE STREAM (${refreshInterval}s)`
                : 'MANUAL SNAPSHOT'}
            </span>

            {dbChecksSupported && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/40 text-purple-800 dark:text-purple-200 text-[10px] font-mono font-bold">
                <Database className="w-3 h-3" />
                POSTGRESQL LIVE SYNC
              </span>
            )}

            {lastBatchCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/15 dark:bg-cyan-500/20 border border-sky-400/45 dark:border-cyan-400/40 text-sky-800 dark:text-cyan-200 text-[10px] font-mono font-bold">
                +{lastBatchCount} mẫu mới vừa chồng lên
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
            Live Worker Probe Telemetry Stream (Lịch sử &amp; Luồng thu thập liên tục)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dbChecksSupported
              ? 'Tải trực tiếp toàn bộ lịch sử từ bảng service_checks trong PostgreSQL và tự động chồng thêm các bản ghi mới nhất theo thời gian thực.'
              : 'Đồng bộ xuyên suốt giữa các trang & tab trình duyệt (lưu bền vững trên trình duyệt, tắt mở lại vẫn giữ nguyên và tiếp tục chồng bản ghi mới lên trên).'}
          </p>
        </div>

        {/* Live Growing Counters & Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {(syncedDbTotal > 0 || totalSamples1h !== null) && (
            <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#081224] border border-slate-200 dark:border-slate-800 text-xs font-mono">
              <span className="text-slate-500 dark:text-slate-400">
                {syncedDbTotal > 0 ? 'Tổng bản ghi DB: ' : 'Mẫu đo (1h): '}
              </span>
              <strong className="text-sky-700 dark:text-cyan-300">
                {(syncedDbTotal > 0 ? syncedDbTotal : totalSamples1h).toLocaleString('vi-VN')}
              </strong>
            </div>
          )}

          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#081224] border border-emerald-400/45 dark:border-emerald-500/30 text-xs font-mono">
            <span className="text-slate-500 dark:text-slate-400">
              {dbChecksSupported ? 'Tổng trang lịch sử: ' : 'Đã tích lũy: '}
            </span>
            <strong className="text-emerald-600 dark:text-emerald-400">
              {dbChecksSupported
                ? `${totalPages.toLocaleString('vi-VN')} trang`
                : `${sessionProbesCount.toLocaleString('vi-VN')} lượt`}
            </strong>
            <span className="text-slate-400 dark:text-slate-500">
              {dbChecksSupported
                ? ` (${activeProbedTargetsCount} active targets)`
                : ` (${totalPages} trang • ${activeProbedTargetsCount} active targets)`}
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
            <option value="all">
              Tất cả lượt đo ({totalRecords.toLocaleString('vi-VN')})
            </option>
            {!dbChecksSupported && <option value="issues">Chỉ Degraded / Outage</option>}
            <option value="degraded">Chỉ Degraded</option>
            <option value="outage">Chỉ Outage</option>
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
            title="Tạm dừng cập nhật bảng để xem các trang cũ"
          >
            {pausedView ? (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Tiếp tục {pendingBehindPause > 0 ? `(+${pendingBehindPause})` : ''}
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Giữ trang
              </>
            )}
          </button>

          {!dbChecksSupported && probeStream.length > 0 && (
            <button
              type="button"
              onClick={() => {
                clearProbeStream();
                setCurrentPage(1);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-500/10 dark:bg-[#081224] dark:hover:bg-rose-500/15 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-300 transition-colors cursor-pointer"
              title="Xóa bộ nhớ đệm cục bộ"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Stream Table */}
      {paginatedEvents.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title={
              dbPageData.loading
                ? 'Đang tải lịch sử bản ghi đo kiểm từ Database...'
                : 'Đang chờ lượt đo tiếp theo từ Worker...'
            }
            description="Ngay khi các node Worker gửi kết quả kiểm tra mới về Backend, từng bản ghi sẽ tự động chồng nối tiếp tại đây."
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-[#081121] border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  <th className="px-4 py-3">#Record ID</th>
                  <th className="px-4 py-3">Thời điểm đo</th>
                  <th className="px-4 py-3">Provider &amp; Endpoint</th>
                  {!compact && <th className="px-4 py-3">Region / Worker Node</th>}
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
                            #{ev.seq !== null && ev.seq !== undefined ? ev.seq.toLocaleString('vi-VN') : '--'}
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
                            {ev.workerName
                              ? ev.workerName
                              : ev.workerId
                              ? `Node #${ev.workerId}`
                              : ev.endpointType || 'Active Probe'}
                            {ev.httpStatus ? ` • HTTP ${ev.httpStatus}` : ''}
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
                <option value={25}>25 / trang</option>
              </select>
              <span className="font-mono">
                • Tổng{' '}
                <strong className="text-slate-900 dark:text-white">
                  {totalRecords.toLocaleString('vi-VN')}
                </strong>{' '}
                bản ghi ({totalPages.toLocaleString('vi-VN')} tab trang)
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
                    {tab.toLocaleString('vi-VN')}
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
