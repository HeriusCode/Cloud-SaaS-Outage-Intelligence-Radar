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
    groupLabel: 'SYSTEM',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }],
  },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const location = useLocation();
  const { summary } = useMonitoring();

  const total = Math.max(1, Number(summary?.totalServices || 20));
  const okCount = Number(summary?.operationalServices ?? 0);
  const degCount = Number(summary?.degradedServices ?? 0);
  const outCount = Number(summary?.outageServices ?? 0);
  const healthPct = summary ? Math.round((okCount / total) * 100) : 100;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 lg:w-64 bg-[#070e1d]/95 backdrop-blur-xl border-r border-cyan-500/15 flex flex-col transition-transform duration-200 lg:translate-x-0 shadow-2xl shadow-black/60 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Identity Header with New Logo */}
        <div className="h-[70px] px-4 border-b border-slate-800/80 flex items-center justify-between gap-2.5 shrink-0 bg-gradient-to-r from-cyan-500/[0.07] via-blue-500/[0.03] to-transparent">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" showGlow={true} />
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold tracking-wider bg-gradient-to-r from-cyan-300 via-sky-300 to-blue-400 bg-clip-text text-transparent whitespace-nowrap">
                CLOUD OUTAGE RADAR
              </div>
              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>GLOBAL NOC MATRIX</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70"
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Grouped Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.groupLabel} className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold tracking-widest uppercase text-slate-500 font-mono">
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
                          ? 'bg-gradient-to-r from-cyan-500/20 via-sky-500/10 to-transparent text-cyan-200 border border-cyan-400/35 shadow-[0_0_20px_rgba(6,182,212,0.14)]'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                      }`;
                    }}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0 text-cyan-400/80 group-hover:text-cyan-300 transition-colors" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeValue > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-[0_0_10px_rgba(244,63,94,0.25)]">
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
        <div className="p-3 border-t border-slate-800/80 shrink-0">
          <div className="noc-subsurface rounded-xl p-3.5 border border-cyan-500/15 text-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-300 font-medium flex items-center gap-1.5 text-[11px]">
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
                Fleet Availability
              </span>
              <span className="font-mono font-bold text-emerald-400 text-xs">{healthPct}%</span>
            </div>

            {/* Multi-segment Health Progress Bar */}
            <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden flex gap-0.5">
              <div
                className="bg-emerald-400 h-full transition-all duration-500"
                style={{ width: `${(okCount / total) * 100}%` }}
              />
              <div
                className="bg-amber-400 h-full transition-all duration-500"
                style={{ width: `${(degCount / total) * 100}%` }}
              />
              <div
                className="bg-rose-500 h-full transition-all duration-500"
                style={{ width: `${(outCount / total) * 100}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-0.5 text-[11px] font-mono text-center">
              <div className="rounded-lg bg-[#050a15]/80 border border-emerald-500/20 py-1">
                <span className="text-emerald-400 font-bold">{summary?.operationalServices ?? '--'}</span>
                <span className="block text-[9px] text-slate-400">ONLINE</span>
              </div>
              <div className="rounded-lg bg-[#050a15]/80 border border-amber-500/20 py-1">
                <span className="text-amber-400 font-bold">{summary?.degradedServices ?? '--'}</span>
                <span className="block text-[9px] text-slate-400">DEGRADED</span>
              </div>
              <div className="rounded-lg bg-[#050a15]/80 border border-rose-500/20 py-1">
                <span className="text-rose-400 font-bold">{summary?.outageServices ?? '--'}</span>
                <span className="block text-[9px] text-slate-400">OUTAGE</span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
