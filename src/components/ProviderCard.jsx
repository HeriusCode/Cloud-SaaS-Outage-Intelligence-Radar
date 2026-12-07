import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { ProviderEmblem } from '../assets/providerIcons.jsx';

export default function ProviderCard({ provider }) {
  if (!provider) return null;

  return (
    <Link
      to={`/providers/${encodeURIComponent(provider.id)}`}
      className="noc-subsurface group bg-noc-panel/80 border border-noc-border hover:border-cyan-500/50 rounded-xl p-4 flex flex-col justify-between gap-3 transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {provider.logoUrl ? (
            <img
              src={provider.logoUrl}
              alt={provider.name}
              className="w-9 h-9 rounded-lg object-contain bg-noc-bg p-1 border border-noc-border"
            />
          ) : (
            <ProviderEmblem providerId={provider.id} name={provider.name} />
          )}
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-slate-100 truncate group-hover:text-cyan-300 transition-colors">
              {provider.name}
            </h4>
            <p className="text-xs text-slate-400 truncate">{provider.category}</p>
          </div>
        </div>
        <StatusBadge status={provider.status} size="xs" />
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-noc-border/70 text-xs">
        <div>
          <span className="text-slate-400 block text-[11px]">Services</span>
          <span className="font-mono font-semibold text-slate-200">{provider.totalServices}</span>
        </div>
        <div>
          <span className="text-slate-400 block text-[11px]">Hoạt động</span>
          <span className="font-mono font-semibold text-emerald-400">
            {provider.operationalServices}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block text-[11px]">Latency TB</span>
          <span className="font-mono font-semibold text-cyan-300">
            {provider.avgResponseTimeMs !== null && provider.avgResponseTimeMs !== undefined
              ? `${provider.avgResponseTimeMs} ms`
              : 'N/A'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
        <span>
          {provider.issueServices > 0 ? (
            <span className="text-amber-400 font-medium">
              {provider.issueServices} dịch vụ cần chú ý
            </span>
          ) : (
            'Tất cả dịch vụ ổn định'
          )}
        </span>
        <span className="inline-flex items-center gap-0.5 text-cyan-400 group-hover:translate-x-0.5 transition-transform">
          Chi tiết <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </Link>
  );
}
