import React from 'react';
import { getIncidentStatusBadge, getSeverityMeta, getStatusMeta } from '../utils/statusHelper.js';

export default function StatusBadge({ status, severity, incidentStatus, size = 'sm', showDot = true }) {
  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px]'
      : size === 'md'
      ? 'px-3 py-1 text-xs'
      : 'px-2.5 py-0.5 text-xs';

  if (severity) {
    const meta = getSeverityMeta(severity);
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold rounded-full border uppercase tracking-wider ${sizeClass} ${meta.badgeClass}`}
      >
        {meta.label}
      </span>
    );
  }

  if (incidentStatus) {
    const meta = getIncidentStatusBadge(incidentStatus);
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${sizeClass} ${meta.className}`}
      >
        {meta.label}
      </span>
    );
  }

  const meta = getStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${sizeClass} ${meta.badgeClass}`}
    >
      {showDot && <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />}
      {meta.label}
    </span>
  );
}
