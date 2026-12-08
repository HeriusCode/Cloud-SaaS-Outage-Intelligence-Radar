import React from 'react';

const TONE_MAP = {
  cyan: {
    topBar: 'from-cyan-500 via-sky-500 to-blue-600 dark:from-cyan-400 dark:via-sky-400 dark:to-blue-500',
    ambientGlow: 'bg-cyan-500/10 dark:bg-cyan-500/15',
    iconWrap:
      'bg-sky-500/12 text-sky-700 border-sky-400/35 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-400/30',
    valueText: 'text-slate-900 dark:text-white',
    hoverBorder: 'hover:border-sky-400/60 dark:hover:border-cyan-400/45',
  },
  blue: {
    topBar: 'from-blue-500 via-indigo-500 to-violet-600 dark:from-blue-400 dark:via-indigo-400 dark:to-violet-500',
    ambientGlow: 'bg-blue-500/10 dark:bg-blue-500/15',
    iconWrap:
      'bg-blue-500/12 text-blue-700 border-blue-400/35 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/30',
    valueText: 'text-slate-900 dark:text-white',
    hoverBorder: 'hover:border-blue-400/60 dark:hover:border-blue-400/45',
  },
  operational: {
    topBar: 'from-emerald-500 via-teal-500 to-cyan-500 dark:from-emerald-400 dark:via-teal-400 dark:to-cyan-500',
    ambientGlow: 'bg-emerald-500/10 dark:bg-emerald-500/15',
    iconWrap:
      'bg-emerald-500/12 text-emerald-700 border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30',
    valueText: 'text-emerald-600 dark:text-emerald-400',
    hoverBorder: 'hover:border-emerald-400/60 dark:hover:border-emerald-400/45',
  },
  degraded: {
    topBar: 'from-amber-500 via-orange-500 to-yellow-500 dark:from-amber-400 dark:via-orange-400 dark:to-yellow-500',
    ambientGlow: 'bg-amber-500/10 dark:bg-amber-500/15',
    iconWrap:
      'bg-amber-500/15 text-amber-700 border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
    valueText: 'text-amber-600 dark:text-amber-400',
    hoverBorder: 'hover:border-amber-400/60 dark:hover:border-amber-400/45',
  },
  outage: {
    topBar: 'from-rose-500 via-red-500 to-orange-500',
    ambientGlow: 'bg-rose-500/10 dark:bg-rose-500/18',
    iconWrap:
      'bg-rose-500/12 text-rose-700 border-rose-400/40 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/35',
    valueText: 'text-rose-600 dark:text-rose-400',
    hoverBorder: 'hover:border-rose-400/60 dark:hover:border-rose-400/50',
  },
  unknown: {
    topBar: 'from-slate-400 to-slate-600',
    ambientGlow: 'bg-slate-500/10',
    iconWrap:
      'bg-slate-500/12 text-slate-700 border-slate-400/35 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-400/30',
    valueText: 'text-slate-700 dark:text-slate-200',
    hoverBorder: 'hover:border-slate-400/50',
  },
};

export default function StatusCard({ title, value, subtitle, icon: Icon, tone = 'cyan', badge }) {
  const styles = TONE_MAP[tone] || TONE_MAP.cyan;

  return (
    <div
      className={`noc-card relative overflow-hidden border border-slate-200/90 dark:border-slate-800/90 ${styles.hoverBorder} rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5`}
    >
      <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${styles.topBar}`} />

      <div
        className={`absolute -right-6 -top-6 w-24 h-24 rounded-full blur-2xl pointer-events-none ${styles.ambientGlow}`}
      />

      <div className="relative flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 leading-tight">
          {title}
        </p>
        {Icon && (
          <div className={`p-2 rounded-xl border shrink-0 ${styles.iconWrap}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="relative">
        <div className="flex items-baseline justify-between gap-2">
          <p className={`text-3xl font-extrabold font-mono tracking-tight ${styles.valueText}`}>
            {value ?? 0}
          </p>
          {badge && (
            <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/70 px-2 py-0.5 rounded-md">
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-snug">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
