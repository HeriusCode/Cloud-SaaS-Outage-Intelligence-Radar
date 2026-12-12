import React from 'react';

/**
 * Bộ biểu tượng Vector SVG sắc nét cho các nhà cung cấp Cloud & SaaS (Hỗ trợ cả Light & Dark Mode)
 */
export function ProviderEmblem({ providerId, name = '', className = 'w-10 h-10' }) {
  const key = `${providerId || ''} ${name || ''}`.toLowerCase();

  if (key.includes('aws') || key.includes('amazon')) {
    return (
      <div
        className={`${className} rounded-xl bg-gradient-to-br from-amber-500/20 via-orange-500/10 to-white dark:via-slate-900/80 dark:to-slate-950 border border-amber-400/45 dark:border-amber-400/30 flex items-center justify-center shadow-inner shadow-amber-500/10 shrink-0`}
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path
            d="M8 15.5L18 10L28 15.5V24.5L18 30L8 24.5V15.5Z"
            stroke="#f59e0b"
            strokeWidth="2"
            fill="rgba(245, 158, 11, 0.16)"
          />
          <path d="M8 15.5L18 21L28 15.5" stroke="#d97706" strokeWidth="1.8" />
          <path d="M18 21V30" stroke="#d97706" strokeWidth="1.8" />
          <path
            d="M7 27.5C13.5 31.8 22.5 31.8 29 27.5"
            stroke="#ea580c"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  if (key.includes('azure') || key.includes('microsoft')) {
    return (
      <div
        className={`${className} rounded-xl bg-gradient-to-br from-sky-500/20 via-blue-600/10 to-white dark:via-slate-900/80 dark:to-slate-950 border border-sky-400/45 dark:border-sky-400/35 flex items-center justify-center shadow-inner shadow-sky-500/10 shrink-0`}
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M15.5 7L7 26H14L19.5 13.5L15.5 7Z" fill="#0ea5e9" />
          <path d="M20.2 9.5L15.2 21.5L21.5 27H29.5L20.2 9.5Z" fill="#0284c7" />
          <path d="M14 26L21.5 27L17.8 22.2L14 26Z" fill="#38bdf8" />
        </svg>
      </div>
    );
  }

  if (key.includes('gcp') || key.includes('google')) {
    return (
      <div
        className={`${className} rounded-xl bg-gradient-to-br from-blue-500/20 via-emerald-500/10 to-white dark:via-slate-900/80 dark:to-slate-950 border border-blue-400/45 dark:border-blue-400/35 flex items-center justify-center shadow-inner shadow-blue-500/10 shrink-0`}
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path
            d="M23.5 14.5A7.5 7.5 0 0 0 10.6 17.2"
            stroke="#ef4444"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M10.6 17.2A5.5 5.5 0 0 0 12 28H18"
            stroke="#eab308"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M18 28H24.5A5.2 5.2 0 0 0 24.8 17.7"
            stroke="#3b82f6"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path d="M15 28H21" stroke="#22c55e" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (key.includes('cloudflare')) {
    return (
      <div
        className={`${className} rounded-xl bg-gradient-to-br from-orange-500/20 via-amber-500/10 to-white dark:via-slate-900/80 dark:to-slate-950 border border-orange-400/45 dark:border-orange-400/35 flex items-center justify-center shadow-inner shadow-orange-500/10 shrink-0`}
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path
            d="M10.5 25.5H26.5C29 25.5 31 23.5 31 21C31 18.7 29.2 16.8 27 16.6C26.1 12.8 22.7 10 18.6 10C14.1 10 10.4 13.5 10.2 18C7.8 18.3 6 20.3 6 22.8C6 24.3 8 25.5 10.5 25.5Z"
            fill="#f97316"
            fillOpacity="0.92"
          />
          <path
            d="M23 15.5L20.5 21H24.5L22 26"
            stroke="#fef08a"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (key.includes('github')) {
    return (
      <div
        className={`${className} rounded-xl bg-gradient-to-br from-slate-400/20 via-slate-500/10 to-white dark:via-slate-900/80 dark:to-slate-950 border border-slate-400/45 dark:border-slate-400/35 flex items-center justify-center shadow-inner shrink-0`}
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-slate-800 dark:fill-slate-100">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
          />
        </svg>
      </div>
    );
  }

  if (key.includes('gitlab')) {
    return (
      <div
        className={`${className} rounded-xl bg-gradient-to-br from-rose-500/20 via-orange-500/10 to-white dark:via-slate-900/80 dark:to-slate-950 border border-rose-400/45 dark:border-rose-400/35 flex items-center justify-center shadow-inner shrink-0`}
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M18 29L24.5 14H11.5L18 29Z" fill="#e11d48" />
          <path d="M18 29L11.5 14H6.5L18 29Z" fill="#fb7185" />
          <path d="M6.5 14L9.2 6.5L11.5 14H6.5Z" fill="#f97316" />
          <path d="M18 29L24.5 14H29.5L18 29Z" fill="#fb7185" />
          <path d="M29.5 14L26.8 6.5L24.5 14H29.5Z" fill="#f97316" />
        </svg>
      </div>
    );
  }

  if (key.includes('discord')) {
    return (
      <div
        className={`${className} rounded-xl bg-gradient-to-br from-indigo-500/20 via-violet-500/10 to-white dark:via-slate-900/80 dark:to-slate-950 border border-indigo-400/45 dark:border-indigo-400/35 flex items-center justify-center shadow-inner shrink-0`}
      >
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <rect
            x="7"
            y="10"
            width="22"
            height="16"
            rx="6"
            fill="#6366f1"
            fillOpacity="0.25"
            stroke="#6366f1"
            strokeWidth="2"
          />
          <circle cx="14" cy="18" r="2.1" fill="#6366f1" />
          <circle cx="22" cy="18" r="2.1" fill="#6366f1" />
          <path
            d="M13 23C16 24.5 20 24.5 23 23"
            stroke="#818cf8"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${className} rounded-xl bg-gradient-to-br from-cyan-500/20 via-blue-500/10 to-white dark:via-slate-900/80 dark:to-slate-950 border border-cyan-400/45 dark:border-cyan-400/35 flex items-center justify-center shrink-0`}
    >
      <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
        <path
          d="M11 24H25A4.5 4.5 0 0 0 25.5 15.1A6.5 6.5 0 0 0 13 13.8A4.8 4.8 0 0 0 11 24Z"
          stroke="#0891b2"
          strokeWidth="2"
          fill="rgba(6, 182, 212, 0.16)"
        />
      </svg>
    </div>
  );
}

/**
 * Component Logo chính của hệ thống CLOUD OUTAGE RADAR
 * Thiết kế Vector đa lớp sắc nét với hiệu ứng quét Radar NOC
 */
export function BrandLogo({ size = 'md', showGlow = true }) {
  const dim =
    size === 'lg' ? 'w-14 h-14' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';

  return (
    <div className={`relative ${dim} shrink-0 flex items-center justify-center group`}>
      {showGlow && (
        <div className="absolute -inset-1.5 rounded-2xl bg-gradient-to-tr from-cyan-500/35 via-sky-500/20 to-indigo-500/35 blur-md opacity-70 dark:opacity-90 group-hover:opacity-100 transition-opacity pointer-events-none" />
      )}
      <div
        className={`relative ${dim} rounded-xl bg-gradient-to-br from-[#0c1a32] via-[#071020] to-[#0f2342] border border-sky-500/50 dark:border-cyan-400/45 shadow-md dark:shadow-lg dark:shadow-cyan-950/70 flex items-center justify-center overflow-hidden`}
      >
        <svg viewBox="0 0 120 120" className="w-full h-full p-1" fill="none">
          <defs>
            <linearGradient id="brandCloud" x1="30" y1="40" x2="90" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
            <linearGradient id="brandSweep" x1="60" y1="60" x2="104" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.04" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.6" />
            </linearGradient>
          </defs>

          <circle cx="60" cy="60" r="48" stroke="#22d3ee" strokeOpacity="0.26" strokeWidth="1.8" strokeDasharray="5 4" />
          <circle cx="60" cy="60" r="34" stroke="#38bdf8" strokeOpacity="0.38" strokeWidth="1.6" />
          <circle cx="60" cy="60" r="20" stroke="#818cf8" strokeOpacity="0.3" strokeWidth="1.4" />

          <g className="origin-center animate-[spin_7s_linear_infinite]">
            <path d="M60 60 L94 26 A48 48 0 0 1 108 60 Z" fill="url(#brandSweep)" />
            <line x1="60" y1="60" x2="95" y2="25" stroke="#67e8f9" strokeWidth="2.4" strokeLinecap="round" />
          </g>

          <path
            d="M42 75H78C84.6 75 90 69.6 90 63C90 56.9 85.4 51.8 79.4 51.1C77.5 43 70.2 37 61.5 37C51.4 37 43.1 45.2 43.1 55.3C37.9 56 34 60.5 34 66C34 71 37.6 75 42 75Z"
            fill="#081426"
            fillOpacity="0.92"
            stroke="url(#brandCloud)"
            strokeWidth="3.4"
            strokeLinejoin="round"
          />

          <circle cx="60" cy="59" r="5" fill="#22d3ee" />
          <circle cx="90" cy="30" r="4.5" fill="#10b981" />
          <circle cx="31" cy="38" r="3.5" fill="#38bdf8" />
        </svg>
      </div>
    </div>
  );
}
