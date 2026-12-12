import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  Bell,
  Building2,
  Globe,
  History,
  LayoutDashboard,
  Network,
  Server,
  ServerCog,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useMonitoring } from '../hooks/useMonitoring.js';
import { BrandLogo } from '../assets/providerIcons.jsx';

const NAV_GROUPS = [
  {
    groupLabel: 'CORE MONITORING',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { to: '/radar', label: 'Global Radar', icon: Globe },
      { to: '/services', label: 'Services', icon: Server },
      { to: '/providers/aws', label: 'Provider Details', icon: Building2, matchPrefix: '/providers' },
    ],
  },
  {
    groupLabel: 'INTELLIGENCE & OPS',
    items: [
      { to: '/incidents', label: 'Outage Intelligence', icon: ShieldAlert, badgeKey: 'activeIncidents' },
      { to: '/dependencies', label: 'Dependency Map', icon: Network },
      { to: '/history', label: 'Incident History', icon: History },
      { to: '/alerts', label: 'Alert Management', icon: Bell },
    ],
  },
  {
    groupLabel: 'FLEET & SYSTEM',
    items: [
      { to: '/workers', label: 'Worker & Probe Nodes', icon: ServerCog },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const location = useLocation();
  const { summary, liveServiceStats } = useMonitoring();

  const effectiveStats = liveServiceStats || summary;
  const rawTotal = Number(effectiveStats?.totalServices || 0);
  const hasData = Boolean(effectiveStats) && rawTotal > 0;
  const total = Math.max(1, rawTotal);
  const okCount = Number(effectiveStats?.operationalServices ?? 0);
  const degCount = Number(effectiveStats?.degradedServices ?? 0);
  const outCount = Number(effectiveStats?.outageServices ?? 0);
  const healthPct = hasData ? `${Math.round((okCount / total) * 100)}%` : '--%';

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/45 dark:bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 lg:w-64 bg-white/95 dark:bg-[#070e1d]/95 backdrop-blur-xl border-r border-slate-200/90 dark:border-cyan-500/15 flex flex-col transition-transform duration-200 lg:translate-x-0 shadow-xl shadow-slate-300/40 dark:shadow-2xl dark:shadow-black/60 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Identity Header */}
        <div className="h-[70px] px-4 border-b border-slate-200/90 dark:border-slate-800/80 flex items-center justify-between gap-2.5 shrink-0 bg-gradient-to-r from-sky-500/[0.08] via-cyan-500/[0.04] to-transparent dark:from-cyan-500/[0.07] dark:via-blue-500/[0.03]">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" showGlow={true} />
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold tracking-wider bg-gradient-to-r from-sky-700 via-cyan-700 to-blue-700 dark:from-cyan-300 dark:via-sky-300 dark:to-blue-400 bg-clip-text text-transparent whitespace-nowrap">
                CLOUD OUTAGE RADAR
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                <span>GLOBAL NOC MATRIX</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/70"
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Grouped Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.groupLabel} className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold tracking-widest uppercase text-slate-400 dark:text-slate-500 font-mono">
                {group.groupLabel}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isPrefixMatched =
                  item.matchPrefix && location.pathname.startsWith(item.matchPrefix);
                const badgeValue = item.badgeKey && summary ? summary[item.badgeKey] : 0;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.exact}
                    onClick={onCloseMobile}
                    className={({ isActive }) => {
                      const active = isActive || isPrefixMatched;
                      return `group flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-[13px] font-medium transition-all ${
                        active
                          ? 'bg-gradient-to-r from-sky-500/15 via-cyan-500/10 to-transparent text-sky-800 border border-sky-400/45 shadow-xs dark:from-cyan-500/20 dark:via-sky-500/10 dark:text-cyan-200 dark:border-cyan-400/35 dark:shadow-[0_0_20px_rgba(6,182,212,0.14)] font-semibold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/90 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/50 border border-transparent'
                      }`;
                    }}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0 text-sky-600 dark:text-cyan-400/80 group-hover:text-sky-700 dark:group-hover:text-cyan-300 transition-colors" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeValue > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-rose-500/15 text-rose-700 border border-rose-500/35 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40">
                        {badgeValue}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Global Service Health Telemetry */}
        <div className="p-3 border-t border-slate-200/90 dark:border-slate-800/80 shrink-0">
          <NavLink
            to="/services"
            onClick={onCloseMobile}
            className="block noc-subsurface rounded-xl p-3.5 border border-slate-200 hover:border-sky-400/50 dark:border-cyan-500/15 dark:hover:border-cyan-400/40 text-xs space-y-2.5 transition-colors"
            title=" Sức khỏe trực tiếp của toàn bộ Cloud/SaaS Services đang theo dõi"
          >
            <div className="flex items-center justify-between">
              <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5 text-[11px]">
                <Activity className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                Service Health {hasData ? `(${rawTotal})` : ''}
              </span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                {healthPct}
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-900 overflow-hidden flex gap-0.5">
              {hasData && (
                <>
                  <div
                    className="bg-emerald-500 dark:bg-emerald-400 h-full transition-all duration-500"
                    style={{ width: `${(okCount / total) * 100}%` }}
                  />
                  <div
                    className="bg-amber-500 dark:bg-amber-400 h-full transition-all duration-500"
                    style={{ width: `${(degCount / total) * 100}%` }}
                  />
                  <div
                    className="bg-rose-500 h-full transition-all duration-500"
                    style={{ width: `${(outCount / total) * 100}%` }}
                  />
                </>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-0.5 text-[11px] font-mono text-center">
              <div className="rounded-lg bg-emerald-50/90 dark:bg-[#050a15]/80 border border-emerald-300/60 dark:border-emerald-500/20 py-1">
                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                  {hasData ? okCount : '--'}
                </span>
                <span className="block text-[9px] text-slate-500 dark:text-slate-400">ONLINE</span>
              </div>
              <div className="rounded-lg bg-amber-50/90 dark:bg-[#050a15]/80 border border-amber-300/60 dark:border-amber-500/20 py-1">
                <span className="text-amber-700 dark:text-amber-400 font-bold">
                  {hasData ? degCount : '--'}
                </span>
                <span className="block text-[9px] text-slate-500 dark:text-slate-400">DEGRADED</span>
              </div>
              <div className="rounded-lg bg-rose-50/90 dark:bg-[#050a15]/80 border border-rose-300/60 dark:border-rose-500/20 py-1">
                <span className="text-rose-700 dark:text-rose-400 font-bold">
                  {hasData ? outCount : '--'}
                </span>
                <span className="block text-[9px] text-slate-500 dark:text-slate-400">OUTAGE</span>
              </div>
            </div>
          </NavLink>
        </div>
      </aside>
    </>
  );
}
