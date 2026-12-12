/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        noc: {
          bg: '#070d19',
          surface: '#0d1627',
          panel: '#111d33',
          elevated: '#172642',
          border: '#1e3152',
          cyan: '#06b6d4',
          blue: '#3b82f6',
          operational: '#10b981',
          degraded: '#f59e0b',
          outage: '#ef4444',
          unknown: '#64748b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      opacity: {
        6: '0.06',
        8: '0.08',
        12: '0.12',
        14: '0.14',
        18: '0.18',
        22: '0.22',
        28: '0.28',
        88: '0.88',
        92: '0.92',
      },
    },
  },
  plugins: [],
};
