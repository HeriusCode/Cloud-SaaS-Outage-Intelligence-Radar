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

const KNOWN_SERIES = {
  aws: { name: 'AWS', color: '#f59e0b' },
  azure: { name: 'Azure', color: '#38bdf8' },
  gcp: { name: 'Google Cloud', color: '#10b981' },
  cloudflare: { name: 'Cloudflare', color: '#f43f5e' },
  github: { name: 'GitHub', color: '#a855f7' },
  gitlab: { name: 'GitLab', color: '#fb7185' },
  discord: { name: 'Discord', color: '#818cf8' },
};

const FALLBACK_COLORS = ['#22d3ee', '#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#a855f7'];
const IGNORED_KEYS = new Set(['timestamp', 'timeLabel', 'time', 'date']);

function CustomTelemetryTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="rounded-xl bg-[#081225]/95 backdrop-blur-md border border-cyan-400/35 p-3 shadow-2xl text-xs space-y-1.5 min-w-[170px]">
      <div className="font-mono font-bold text-cyan-300 border-b border-slate-800 pb-1">
        Timeframe: {label}
      </div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-200">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color, boxShadow: `0 0 6px ${entry.color}` }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-bold text-white">{entry.value} ms</span>
        </div>
      ))}
    </div>
  );
}

export default function ResponseTimeChart({
  data = [],
  singleSeriesName = null,
  height = 295,
}) {
  const [hiddenKeys, setHiddenKeys] = useState(() => new Set());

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
    'latency' in sample;

  const singleKey =
    'responseTime' in sample
      ? 'responseTime'
      : 'response_time' in sample
      ? 'response_time'
      : 'latency' in sample
      ? 'latency'
      : 'responseTime';

  const detectedSeries = !isSingle
    ? Object.keys(sample)
        .filter((k) => !IGNORED_KEYS.has(k) && typeof sample[k] === 'number')
        .map((key, idx) => ({
          key,
          name: KNOWN_SERIES[key]?.name || key.toUpperCase(),
          color: KNOWN_SERIES[key]?.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
        }))
    : [];

  const toggleSeries = (key) => {
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (next.size < detectedSeries.length - 1) next.add(key);
      return next;
    });
  };

  return (
    <div className="w-full space-y-2.5">
      {/* Interactive Provider Filter Chips */}
      {!isSingle && detectedSeries.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {detectedSeries.map((s) => {
            const hidden = hiddenKeys.has(s.key);
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleSeries(s.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                  hidden
                    ? 'bg-slate-900/50 border-slate-800 text-slate-500 opacity-55'
                    : 'bg-slate-900/90 border-slate-700/80 text-slate-200 hover:border-cyan-500/40'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: s.color, boxShadow: hidden ? 'none' : `0 0 6px ${s.color}` }}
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
                <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.38} />
                <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.0} />
              </linearGradient>
              {detectedSeries.map((s) => (
                <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={s.color} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={s.color} stopOpacity={0.0} />
                </linearGradient>
              ))}
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#162744" vertical={false} />
            <XAxis
              dataKey={xKey}
              stroke="#475569"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="#475569"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              unit=" ms"
              width={58}
            />
            <Tooltip content={<CustomTelemetryTooltip />} />

            <ReferenceLine
              y={250}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              strokeOpacity={0.55}
              label={{
                value: 'SLA 250ms',
                position: 'insideTopRight',
                fill: '#fbbf24',
                fontSize: 10,
              }}
            />

            {isSingle ? (
              <Area
                type="monotone"
                dataKey={singleKey}
                name={singleSeriesName || 'Response Time'}
                stroke="#22d3ee"
                strokeWidth={2.6}
                fillOpacity={1}
                fill="url(#gradSingle)"
                activeDot={{ r: 5, fill: '#22d3ee', stroke: '#050a15', strokeWidth: 2 }}
              />
            ) : (
              detectedSeries
                .filter((s) => !hiddenKeys.has(s.key))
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
                    activeDot={{ r: 4, fill: series.color, stroke: '#050a15', strokeWidth: 2 }}
                  />
                ))
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
