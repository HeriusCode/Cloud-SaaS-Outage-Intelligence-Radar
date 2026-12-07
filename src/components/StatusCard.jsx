import React from 'react';

const TONE_MAP = {
  cyan: {
    topBar: 'from-cyan-400 via-sky-400 to-blue-500',
    ambientGlow: 'bg-cyan-500/15',
    iconWrap: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30 shadow-[0_0_16px_rgba(6,182,212,0.2)]',
    valueText: 'text-white',
    hoverBorder: 'hover:border-cyan-400/45',
  },
  blue: {
    topBar: 'from-blue-400 via-indigo-400 to-violet-500',
    ambientGlow: 'bg-blue-500/15',
    iconWrap: 'bg-blue-500/15 text-blue-300 border-blue-400/30 shadow-[0_0_16px_rgba(59,130,246,0.2)]',
    valueText: 'text-white',
    hoverBorder: 'hover:border-blue-400/45',
  },
  operational: {
    topBar: 'from-emerald-400 via-teal-400 to-cyan-500',
    ambientGlow: 'bg-emerald-500/15',
    iconWrap: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30 shadow-[0_0_16px_rgba(16,185,129,0.2)]',
    valueText: 'text-emerald-400',
    hoverBorder: 'hover:border-emerald-400/45',
  },
  degraded: {
    topBar: 'from-amber-400 via-orange-400 to-yellow-500',
    ambientGlow: 'bg-amber-500/15',
    iconWrap: 'bg-amber-500/15 text-amber-300 border-amber-400/30 shadow-[0_0_16px_rgba(245,158,11,0.2)]',
    valueText: 'text-amber-400',
    hoverBorder: 'hover:border-amber-400/45',
  },
  outage: {
    topBar: 'from-rose-500 via-red-500 to-orange-500',
    ambientGlow: 'bg-rose-500/18',
    iconWrap: 'bg-rose-500/15 text-rose-300 border-rose-400/35 shadow-[0_0_16px_rgba(244,63,94,0.25)]',
    valueText: 'text-rose-400',
    hoverBorder: 'hover:border-rose-400/50',
  },
  unknown: {
    topBar: 'from-slate-400 to-slate-600',
    ambientGlow: 'bg-slate-500/10',
    iconWrap: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
    valueText: 'text-slate-200',
    hoverBorder: 'hover:border-slate-400/40',
  },
};

export default function StatusCard({ title, value, subtitle, icon: Icon, tone = 'cyan', badge }) {
  const styles = TONE_MAP[tone] || TONE_MAP.cyan;

  return (
    <div
      className={`noc-card relative overflow-hidden border border-slate-800/90 ${styles.hoverBorder} rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5`}
    >
      {/* Top Gradient Accent Hairline */}
      <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${styles.topBar}`} />

      {/* Subtle Corner Glow Orb */}
      <div
        className={`absolute -right-6 -top-6 w-24 h-24 rounded-full blur-2xl pointer-events-none ${styles.ambientGlow}`}
      />

      <div className="relative flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 leading-tight">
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
            <span className="text-[11px] font-mono font-semibold text-slate-400 bg-slate-900/80 border border-slate-700/70 px-2 py-0.5 rounded-md">
              {badge}
            </span>
          )}
        </div>
        {subtitle && <p className="mt-1 text-xs text-slate-400 leading-snug">{subtitle}</p>}
      </div>
    </div>
  );
}
