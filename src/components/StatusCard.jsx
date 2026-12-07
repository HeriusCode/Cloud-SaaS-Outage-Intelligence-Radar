import React from 'react';

const TONE_MAP = {
  cyan: {
    iconWrap: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/25',
    borderAccent: 'border-l-cyan-500',
    valueText: 'text-slate-100',
  },
  blue: {
    iconWrap: 'bg-blue-500/10 text-blue-400 border-blue-500/25',
    borderAccent: 'border-l-blue-500',
    valueText: 'text-slate-100',
  },
  operational: {
    iconWrap: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    borderAccent: 'border-l-emerald-500',
    valueText: 'text-emerald-400',
  },
  degraded: {
    iconWrap: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    borderAccent: 'border-l-amber-500',
    valueText: 'text-amber-400',
  },
  outage: {
    iconWrap: 'bg-red-500/10 text-red-400 border-red-500/25',
    borderAccent: 'border-l-red-500',
    valueText: 'text-red-400',
  },
  unknown: {
    iconWrap: 'bg-slate-500/10 text-slate-400 border-slate-500/25',
    borderAccent: 'border-l-slate-500',
    valueText: 'text-slate-300',
  },
};

export default function StatusCard({ title, value, subtitle, icon: Icon, tone = 'cyan' }) {
  const styles = TONE_MAP[tone] || TONE_MAP.cyan;

  return (
    <div
      className={`noc-card bg-noc-surface border border-noc-border border-l-4 ${styles.borderAccent} rounded-xl p-4 flex flex-col justify-between gap-2 transition-colors hover:border-cyan-500/40`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 leading-tight">
          {title}
        </p>
        {Icon && (
          <div className={`p-2 rounded-lg border shrink-0 ${styles.iconWrap}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div>
        <p className={`text-2xl sm:text-3xl font-bold font-mono ${styles.valueText}`}>
          {value ?? 0}
        </p>
        {subtitle && <p className="mt-1 text-xs text-slate-400 leading-snug">{subtitle}</p>}
      </div>
    </div>
  );
}
