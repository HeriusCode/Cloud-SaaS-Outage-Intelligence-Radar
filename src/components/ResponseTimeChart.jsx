import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import EmptyState from './EmptyState.jsx';

const KNOWN_SERIES = {
  aws: { name: 'AWS', color: '#f59e0b' },
  azure: { name: 'Azure', color: '#38bdf8' },
  gcp: { name: 'Google Cloud', color: '#3b82f6' },
  cloudflare: { name: 'Cloudflare', color: '#ef4444' },
  github: { name: 'GitHub', color: '#a855f7' },
  gitlab: { name: 'GitLab', color: '#fb7185' },
  discord: { name: 'Discord', color: '#818cf8' },
};

const FALLBACK_COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#a855f7'];
const IGNORED_KEYS = new Set(['timestamp', 'timeLabel', 'time', 'date', 'isDemo', 'is_demo']);

export default function ResponseTimeChart({
  data = [],
  singleSeriesName = null,
  height = 290,
}) {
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

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e3152" vertical={false} />
          <XAxis
            dataKey={xKey}
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            tickLine={false}
          />
          <YAxis
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            tickLine={false}
            unit=" ms"
            width={62}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0d1627',
              borderColor: '#1e3152',
              borderRadius: '8px',
              fontSize: '12px',
              color: '#f1f5f9',
            }}
            formatter={(value) => [`${value} ms`, undefined]}
          />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />

          {isSingle ? (
            <Line
              type="monotone"
              dataKey={singleKey}
              name={singleSeriesName || 'Response Time'}
              stroke="#06b6d4"
              strokeWidth={2.5}
              dot={{ r: 3, fill: '#06b6d4' }}
              activeDot={{ r: 5 }}
            />
          ) : (
            detectedSeries.map((series) => (
              <Line
                key={series.key}
                type="monotone"
                dataKey={series.key}
                name={series.name}
                stroke={series.color}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            ))
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
