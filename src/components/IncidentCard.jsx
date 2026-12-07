import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { formatDateTime } from '../utils/formatDate.js';

export default function IncidentCard({ incident, onSelect }) {
  if (!incident) return null;

  return (
    <div className="noc-subsurface bg-noc-panel/80 border border-noc-border rounded-lg p-3.5 hover:border-cyan-500/40 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge severity={incident.severity} size="xs" />
          <StatusBadge incidentStatus={incident.status} size="xs" />
          <span className="text-xs font-mono text-cyan-400">{incident.providerName}</span>
        </div>
        <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {formatDateTime(incident.startedAt)}
        </span>
      </div>

      <h4 className="mt-2 text-sm font-semibold text-slate-100 leading-snug">{incident.title}</h4>

      {incident.affectedServices?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {incident.affectedServices.map((svc) => (
            <span
              key={svc}
              className="px-2 py-0.5 rounded bg-noc-bg/70 border border-noc-border text-[11px] text-slate-300"
            >
              {svc}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-noc-border/60">
        <span className="text-[11px] font-mono text-slate-400">ID: {incident.id}</span>
        {onSelect ? (
          <button
            type="button"
            onClick={() => onSelect(incident)}
            className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
          >
            Phân tích chi tiết <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Link
            to={`/incidents?selected=${encodeURIComponent(incident.id)}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
          >
            Xem phân tích <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
