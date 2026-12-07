import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { formatRelativeTime } from '../utils/formatDate.js';

const SEVERITY_BORDER = {
  critical: 'border-l-rose-500',
  high: 'border-l-orange-500',
  medium: 'border-l-amber-400',
  low: 'border-l-cyan-400',
};

export default function IncidentCard({ incident, onSelect }) {
  if (!incident) return null;

  const accentBorder = SEVERITY_BORDER[incident.severity] || 'border-l-cyan-400';

  return (
    <div
      className={`noc-subsurface border border-slate-800 border-l-4 ${accentBorder} rounded-xl p-3.5 hover:border-cyan-400/40 transition-all`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge severity={incident.severity} size="xs" />
          <StatusBadge incidentStatus={incident.status} size="xs" />
          <span className="text-xs font-semibold text-cyan-300">{incident.providerName}</span>
        </div>
        <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
          <Clock className="w-3 h-3 text-cyan-400" />
          {formatRelativeTime(incident.startedAt)}
        </span>
      </div>

      <h4 className="mt-2 text-sm font-semibold text-slate-100 leading-snug">{incident.title}</h4>

      {incident.affectedServices?.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {incident.affectedServices.map((svc) => (
            <span
              key={svc}
              className="px-2 py-0.5 rounded-md bg-slate-900/80 border border-slate-700/80 text-[11px] text-slate-300"
            >
              {svc}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
        <span className="text-[11px] font-mono text-slate-400">{incident.id}</span>
        {onSelect ? (
          <button
            type="button"
            onClick={() => onSelect(incident)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            Phân tích <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Link
            to={`/incidents?selected=${encodeURIComponent(incident.id)}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            Root-Cause &amp; Evidence <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
