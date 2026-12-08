export const SERVICE_STATUS = {
  OPERATIONAL: 'operational',
  DEGRADED: 'degraded',
  OUTAGE: 'outage',
  UNKNOWN: 'unknown',
};

export const STATUS_META = {
  operational: {
    key: 'operational',
    label: 'Operational',
    viLabel: 'Hoạt động tốt',
    hex: '#10b981',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 border-emerald-500/35 dark:text-emerald-400 dark:border-emerald-500/30',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    borderClass: 'border-emerald-500/40',
  },
  degraded: {
    key: 'degraded',
    label: 'Degraded',
    viLabel: 'Suy giảm hiệu năng',
    hex: '#f59e0b',
    dotClass: 'bg-amber-500',
    badgeClass:
      'bg-amber-500/15 text-amber-700 border-amber-500/35 dark:text-amber-400 dark:border-amber-500/30',
    textClass: 'text-amber-600 dark:text-amber-400',
    borderClass: 'border-amber-500/40',
  },
  outage: {
    key: 'outage',
    label: 'Outage',
    viLabel: 'Gián đoạn dịch vụ',
    hex: '#ef4444',
    dotClass: 'bg-red-500',
    badgeClass:
      'bg-rose-500/15 text-rose-700 border-rose-500/35 dark:text-rose-400 dark:border-rose-500/30',
    textClass: 'text-rose-600 dark:text-rose-400',
    borderClass: 'border-rose-500/40',
  },
  unknown: {
    key: 'unknown',
    label: 'Unknown',
    viLabel: 'Chưa xác định',
    hex: '#64748b',
    dotClass: 'bg-slate-500',
    badgeClass:
      'bg-slate-500/15 text-slate-700 border-slate-400/40 dark:text-slate-300 dark:border-slate-500/30',
    textClass: 'text-slate-600 dark:text-slate-400',
    borderClass: 'border-slate-500/40',
  },
};

export const SEVERITY_META = {
  critical: {
    key: 'critical',
    label: 'Critical',
    badgeClass:
      'bg-rose-500/15 text-rose-700 border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-300',
    textClass: 'text-rose-600 dark:text-rose-400',
  },
  high: {
    key: 'high',
    label: 'High',
    badgeClass:
      'bg-orange-500/15 text-orange-700 border-orange-500/40 dark:bg-orange-500/20 dark:text-orange-300',
    textClass: 'text-orange-600 dark:text-orange-400',
  },
  medium: {
    key: 'medium',
    label: 'Medium',
    badgeClass:
      'bg-amber-500/15 text-amber-700 border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-300',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  low: {
    key: 'low',
    label: 'Low',
    badgeClass:
      'bg-sky-500/15 text-sky-700 border-sky-500/40 dark:bg-cyan-500/20 dark:text-cyan-300',
    textClass: 'text-sky-700 dark:text-cyan-400',
  },
};

export function normalizeStatus(rawStatus) {
  if (!rawStatus) return SERVICE_STATUS.UNKNOWN;
  const val = String(rawStatus).trim().toLowerCase();

  if (['operational', 'healthy', 'up', 'ok', 'online', 'normal'].includes(val)) {
    return SERVICE_STATUS.OPERATIONAL;
  }
  if (
    [
      'degraded',
      'degraded_performance',
      'partial_outage',
      'warning',
      'slow',
      'investigating',
      'monitoring',
    ].includes(val)
  ) {
    return SERVICE_STATUS.DEGRADED;
  }
  if (['outage', 'major_outage', 'down', 'critical', 'offline', 'disrupted'].includes(val)) {
    return SERVICE_STATUS.OUTAGE;
  }
  return SERVICE_STATUS.UNKNOWN;
}

export function getStatusMeta(status) {
  const normalized = normalizeStatus(status);
  return STATUS_META[normalized] || STATUS_META.unknown;
}

export function normalizeSeverity(rawSeverity) {
  if (!rawSeverity) return 'low';
  const val = String(rawSeverity).trim().toLowerCase();
  if (SEVERITY_META[val]) return val;
  if (val === 'sev1' || val === 'p1') return 'critical';
  if (val === 'sev2' || val === 'p2') return 'high';
  if (val === 'sev3' || val === 'p3') return 'medium';
  return 'low';
}

export function getSeverityMeta(severity) {
  const normalized = normalizeSeverity(severity);
  return SEVERITY_META[normalized] || SEVERITY_META.low;
}

export function getIncidentStatusBadge(incidentStatus) {
  const val = String(incidentStatus || '').trim().toLowerCase();
  if (val === 'resolved' || val === 'completed') {
    return {
      label: incidentStatus || 'Resolved',
      className:
        'bg-emerald-500/15 text-emerald-700 border-emerald-500/35 dark:text-emerald-400 dark:border-emerald-500/30',
    };
  }
  if (val === 'monitoring') {
    return {
      label: incidentStatus || 'Monitoring',
      className:
        'bg-sky-500/15 text-sky-700 border-sky-500/35 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30',
    };
  }
  if (val === 'identified') {
    return {
      label: incidentStatus || 'Identified',
      className:
        'bg-amber-500/15 text-amber-700 border-amber-500/35 dark:text-amber-300 dark:border-amber-500/30',
    };
  }
  if (val === 'investigating' || val === 'open' || val === 'active') {
    return {
      label: incidentStatus || 'Investigating',
      className:
        'bg-rose-500/15 text-rose-700 border-rose-500/35 dark:text-rose-300 dark:border-rose-500/30',
    };
  }
  return {
    label: incidentStatus || 'Unknown',
    className:
      'bg-slate-500/15 text-slate-700 border-slate-400/40 dark:text-slate-300 dark:border-slate-500/30',
  };
}
