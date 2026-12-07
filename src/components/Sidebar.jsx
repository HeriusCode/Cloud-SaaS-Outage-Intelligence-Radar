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
  Radio,
  Server,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useMonitoring } from '../hooks/useMonitoring.js';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/radar', label: 'Global Radar', icon: Globe },
  { to: '/services', label: 'Services', icon: Server },
  { to: '/providers/aws', label: 'Provider Details', icon: Building2, matchPrefix: '/providers' },
  { to: '/incidents', label: 'Outage Intelligence', icon: ShieldAlert, badgeKey: 'activeIncidents' },
  { to: '/dependencies', label: 'Dependency Map', icon: Network },
  { to: '/history', label: 'Incident History', icon: History },
  { to: '/alerts', label: 'Alert Management', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const location = useLocation();
  const { summary, demoMode } = useMonitoring();

  const renderLinks = () =>
    NAV_ITEMS.map((item) => {
      const Icon = item.icon;
      const isPrefixMatched = item.matchPrefix && location.pathname.startsWith(item.matchPrefix);
      const badgeValue = item.badgeKey && summary ? summary[item.badgeKey] : 0;

      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.exact}
          onClick={onCloseMobile}
          className={({ isActive }) => {
            const active = isActive || isPrefixMatched;
            return `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              active
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-100 hover:bg-noc-panel border border-transparent'
            }`;
          }}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </span>
          {badgeValue > 0 && (
            <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded-full bg-red-500/20 text-red-300 border border-red-500/40">
              {badgeValue}
            </span>
          )}
        </NavLink>
      );
    });

  return (
    <>
      {/* Backdrop cho Mobile/Tablet */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 lg:w-64 bg-noc-surface border-r border-noc-border flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Logo Header */}
        <div className="h-16 px-4 border-b border-noc-border flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <Radio className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold tracking-wide text-cyan-400 whitespace-nowrap">
                CLOUD OUTAGE RADAR
              </div>
              <div className="text-[10px] text-slate-400 font-mono truncate">
                NOC INTELLIGENCE v1.0
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-noc-panel"
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">{renderLinks()}</nav>

        {/* Footer Telemetry Status */}
        <div className="p-3 border-t border-noc-border shrink-0">
          <div className="noc-subsurface bg-noc-panel rounded-lg p-3 border border-noc-border text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
                Chế độ dữ liệu
              </span>
              {demoMode ? (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-[10px] font-semibold">
                  DEMO
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-semibold">
                  LIVE API
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1 pt-1 border-t border-noc-border/60 text-[11px] font-mono text-center">
              <div className="rounded bg-noc-bg/60 py-1">
                <span className="text-emerald-400 font-semibold">
                  {summary?.operationalServices ?? '--'}
                </span>
                <span className="block text-[9px] text-slate-400">OK</span>
              </div>
              <div className="rounded bg-noc-bg/60 py-1">
                <span className="text-amber-400 font-semibold">
                  {summary?.degradedServices ?? '--'}
                </span>
                <span className="block text-[9px] text-slate-400">DEG</span>
              </div>
              <div className="rounded bg-noc-bg/60 py-1">
                <span className="text-red-400 font-semibold">
                  {summary?.outageServices ?? '--'}
                </span>
                <span className="block text-[9px] text-slate-400">OUT</span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
