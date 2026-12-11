import React, { useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import EmptyState from './EmptyState.jsx';
import { useMonitoring } from '../hooks/useMonitoring.js';
import { formatDateTime, formatTimeAxis } from '../utils/formatDate.js';

const KNOWN_SERIES = {
  aws: { name: 'AWS', color: '#f59e0b' },
  azure: { name: 'Azure', color: '#0ea5e9' },
  gcp: { name: 'Google Cloud', color: '#10b981' },
  cloudflare: { name: 'Cloudflare', color: '#f43f5e' },
  github: { name: 'GitHub', color: '#8b5cf6' },
  gitlab: { name: 'GitLab', color: '#fb7185' },
  discord: { name: 'Discord', color: '#6366f1' },
  avg_response_time_ms: { name: 'Avg Latency', color: '#06b6d4' },
  min_response_time_ms: { name: 'Min Latency', color: '#10b981' },
  max_response_time_ms: { name: 'Max Latency', color: '#f59e0b' },
};

const FALLBACK_COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#8b5cf6'];
const IGNORED_KEYS = new Set([
  'timestamp',
  'timeLabel',
  'time',
  'date',
  'sample_count',
  'sampleCount',
  'count',
  'samples',
  'id',
  'provider_id',
  'providerId',
]);

function CustomTelemetryTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="rounded-xl bg-white/95 dark:bg-[#081225]/95 backdrop-blur-md border border-slate-200 dark:border-cyan-400/35 p-3 shadow-xl dark:shadow-2xl text-xs space-y-1.5 min-w-[170px]">
      <div className="font-mono font-bold text-sky-700 dark:text-cyan-300 border-b border-slate-200 dark:border-slate-800 pb-1">
        Timeframe: {formatDateTime(label)}
      </div>
      {payload.map((entry) => {
        const numericVal = Number(entry.value);
        const displayVal = Number.isFinite(numericVal) ? Math.round(numericVal) : entry.value;
        return (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: entry.color, boxShadow: `0 0 6px ${entry.color}` }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-bold text-slate-900 dark:text-white">
              {displayVal} ms
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function ResponseTimeChart({
  data = [],
  singleSeriesName = null,
  height = 295,
}) {
  const { theme } = useMonitoring();
  const isLight = theme === 'light';
  const [hiddenKeys, setHiddenKeys] = useState(() => new Set(['max_response_time_ms']));

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <EmptyState
        title="Chưa có dữ liệu Response Time"
        description="Backend chưa trả về chuỗi thời gian độ trễ cho khoảng thời gian này."
      />
    );
  }

  const sample = data[0] || {};
  const xKey = sample.timeLabel ? 'timeLabel' : sample.time ? 'time' : 'timestamp';

  const isSingle =
    Boolean(singleSeriesName) ||
    'responseTime' in sample ||
    'response_time' in sample ||
    'response_time_ms' in sample ||
    'latency' in sample ||
    ('avg_response_time_ms' in sample &&
      !('min_response_time_ms' in sample) &&
      !('max_response_time_ms' in sample));

  const singleKey =
    'avg_response_time_ms' in sample
      ? 'avg_response_time_ms'
      : 'avgResponseTimeMs' in sample
      ? 'avgResponseTimeMs'
      : 'response_time_ms' in sample
      ? 'response_time_ms'
      : 'responseTime' in sample
      ? 'responseTime'
      : 'response_time' in sample
      ? 'response_time'
      : 'latency' in sample
      ? 'latency'
      : 'avg_response_time_ms';

  const detectedSeries = !isSingle
    ? Object.keys(sample)
        .filter((k) => !IGNORED_KEYS.has(k) && typeof sample[k] === 'number')
        .map((key, idx) => ({
          key,
          name: KNOWN_SERIES[key]?.name || key.toUpperCase(),
          color: KNOWN_SERIES[key]?.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        }))
    : [];

  const effectiveHiddenKeys =
    detectedSeries.length > 1 &&
    detectedSeries.some((s) => !hiddenKeys.has(s.key))
      ? hiddenKeys
      : new Set();

  const toggleSeries = (key) => {
    setHiddenKeys((prev) => {
      const base =
        detectedSeries.length > 1 && detectedSeries.some((s) => !prev.has(s.key))
          ? prev
          : new Set();
      const next = new Set(base);
      if (next.has(key)) {
        next.delete(key);
      } else {
        const visibleCount = detectedSeries.filter((s) => !next.has(s.key)).length;
        if (visibleCount > 1) next.add(key);
      }
      return next;
    });
  };

  const singleStroke = isLight ? '#0284c7' : '#22d3ee';
  const dotBorder = isLight ? '#ffffff' : '#050a15';

  return (
    <div className="w-full space-y-2.5">
      {/* Interactive Provider Filter Chips */}
      {!isSingle && detectedSeries.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {detectedSeries.map((s) => {
            const hidden = effectiveHiddenKeys.has(s.key);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleSeries(s.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                  hidden
                    ? 'bg-slate-100/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-60'
                    : 'bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-900/90 border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 dark:hover:border-cyan-500/40'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: s.color,
                    boxShadow: hidden ? 'none' : `0 0 6px ${s.color}`,
                  }}
                />
                {s.name}
              </button>
            );
          })}
        </div>
      )}

      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 14, left: -4, bottom: 4 }}>
            <defs>
              <linearGradient id="gradSingle" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={singleStroke} stopOpacity={isLight ? 0.25 : 0.38} />
                <stop offset="95%" stopColor={singleStroke} stopOpacity={0.0} />
              </linearGradient>
              {detectedSeries.map((s) => (
                <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={s.color} stopOpacity={isLight ? 0.2 : 0.28} />
                  <stop offset="95%" stopColor={s.color} stopOpacity={0.0} />
                </linearGradient>
              ))}
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              stroke={isLight ? '#e2e8f0' : '#162744'}
              vertical={false}
            />
            <XAxis
              dataKey={xKey}
              tickFormatter={formatTimeAxis}
              minTickGap={24}
              stroke={isLight ? '#94a3b8' : '#475569'}
              tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke={isLight ? '#94a3b8' : '#475569'}
              tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              unit=" ms"
              width={58}
            />
            <Tooltip content={<CustomTelemetryTooltip />} />

            <ReferenceLine
              y={250}
              stroke={isLight ? '#d97706' : '#f59e0b'}
              strokeDasharray="4 4"
              strokeOpacity={0.65}
              label={{
                value: 'SLA 250ms',
                position: 'insideTopRight',
                fill: isLight ? '#b45309' : '#fbbf24',
                fontSize: 10,
                fontWeight: 600,
              }}
            />

            {isSingle ? (
              <Area
                type="monotone"
                dataKey={singleKey}
                name={singleSeriesName || 'Response Time'}
                stroke={singleStroke}
                strokeWidth={2.6}
                fillOpacity={1}
                fill="url(#gradSingle)"
                activeDot={{ r: 5, fill: singleStroke, stroke: dotBorder, strokeWidth: 2 }}
              />
            ) : (
              detectedSeries
                .filter((s) => !effectiveHiddenKeys.has(s.key))
                .map((series) => (
                  <Area
                    key={series.key}
                    type="monotone"
                    dataKey={series.key}
                    name={series.name}
                    stroke={series.color}
                    strokeWidth={2.2}
                    fillOpacity={1}
                    fill={`url(#grad-${series.key})`}
                    activeDot={{ r: 4, fill: series.color, stroke: dotBorder, strokeWidth: 2 }}
                  />
                ))
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
