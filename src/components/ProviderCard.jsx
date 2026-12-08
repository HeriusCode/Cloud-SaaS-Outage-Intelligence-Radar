import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Gauge } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { ProviderEmblem } from '../assets/providerIcons.jsx';

export default function ProviderCard({ provider }) {
  if (!provider) return null;

  const total = Math.max(1, provider.totalServices || 1);
  const healthyRatio = Math.round(((provider.operationalServices || 0) / total) * 100);

  const latencyColor =
    provider.avgResponseTimeMs > 350
      ? 'text-rose-600 dark:text-rose-400'
      : provider.avgResponseTimeMs > 200
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-sky-700 dark:text-cyan-300';

  return (
    <Link
      to={`/providers/${encodeURIComponent(provider.id)}`}
      className="noc-subsurface group relative overflow-hidden border border-slate-200/90 dark:border-slate-800 hover:border-sky-400/60 dark:hover:border-cyan-400/45 rounded-2xl p-4 flex flex-col justify-between gap-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:hover:shadow-lg dark:hover:shadow-cyan-950/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {provider.logoUrl ? (
            <img
              src={provider.logoUrl}
              alt={provider.name}
              className="w-10 h-10 rounded-xl object-contain bg-white dark:bg-noc-bg p-1.5 border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <ProviderEmblem providerId={provider.id} name={provider.name} className="w-10 h-10" />
          )}
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-sky-700 dark:group-hover:text-cyan-300 transition-colors">
              {provider.name}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {provider.category}
            </p>
          </div>
        </div>
        <StatusBadge status={provider.status} size="xs" />
      </div>

      {/* Availability Health Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">
            Operational:{' '}
            <strong className="text-slate-800 dark:text-slate-200 font-mono">
              {provider.operationalServices}/{provider.totalServices}
            </strong>
          </span>
          <span className="font-mono text-slate-700 dark:text-slate-300">
            {provider.uptimePct ? `SLA ${provider.uptimePct}%` : `${healthyRatio}% Healthy`}
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-900/90 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              provider.status === 'outage'
                ? 'bg-gradient-to-r from-rose-500 to-orange-500'
                : provider.status === 'degraded'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-500'
                : 'bg-gradient-to-r from-emerald-500 to-cyan-500 dark:from-emerald-400 dark:to-cyan-400'
            }`}
            style={{ width: `${Math.max(12, healthyRatio)}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-slate-800/80 text-xs">
        <span className="inline-flex items-center gap-1.5 font-mono">
          <Gauge className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span className={`font-semibold ${latencyColor}`}>
            {provider.avgResponseTimeMs !== null && provider.avgResponseTimeMs !== undefined
              ? `${provider.avgResponseTimeMs} ms`
              : 'N/A'}
          </span>
        </span>

        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-sky-700 dark:text-cyan-400 group-hover:translate-x-0.5 transition-transform">
          Inspect <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );
}
