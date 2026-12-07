import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ENV_API_URL,
  isBackendCurrentlyOnline,
  isStrictBackendEnabled,
  monitoringApi,
  parseApiError,
  resetBackendProbeCache,
  setStrictBackendOverride,
} from '../services/api.js';

const STORAGE_REFRESH_KEY = 'cloud_radar_refresh_seconds';
const STORAGE_THEME_KEY = 'cloud_radar_theme';
const STORAGE_PREFS_KEY = 'cloud_radar_preferences';

const DEFAULT_REFRESH = Number(import.meta.env.VITE_DEFAULT_REFRESH_SECONDS) || 30;

const MonitoringContext = createContext(null);

export function MonitoringProvider({ children }) {
  const [strictBackend, setStrictBackendState] = useState(() => isStrictBackendEnabled());
  const [refreshInterval, setRefreshIntervalState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_REFRESH_KEY);
      if (saved !== null) return Number(saved);
    } catch {
      // ignore
    }
    return DEFAULT_REFRESH;
  });

  const [theme, setThemeState] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) || 'dark';
    } catch {
      return 'dark';
    }
  });

  const [preferences, setPreferencesState] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      compactTables: false,
      showBackboneArcs: true,
      highlightDegradedRows: true,
    };
  });

  const [refreshTick, setRefreshTick] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [connectionError, setConnectionError] = useState(null);
  const [summary, setSummary] = useState(null);

  const inFlightRef = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setRefreshInterval = useCallback((seconds) => {
    const parsed = Number(seconds);
    setRefreshIntervalState(parsed);
    try {
      localStorage.setItem(STORAGE_REFRESH_KEY, String(parsed));
    } catch {
      // ignore
    }
  }, []);

  const setStrictBackend = useCallback((enabled) => {
    const next = Boolean(enabled);
    setStrictBackendOverride(next);
    resetBackendProbeCache();
    setStrictBackendState(next);
    setConnectionStatus('connecting');
    setConnectionError(null);
    setRefreshTick((t) => t + 1);
  }, []);

  const updatePreferences = useCallback((patch) => {
    setPreferencesState((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const refreshNow = useCallback(() => {
    if (inFlightRef.current) return;
    resetBackendProbeCache();
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHeartbeat() {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setIsRefreshing(true);

      try {
        const data = await monitoringApi.getDashboardSummary({ signal: controller.signal });
        setSummary(data);
        setLastUpdated(data?.updatedAt || new Date().toISOString());
        setConnectionStatus(isBackendCurrentlyOnline() ? 'connected' : 'standby');
        setConnectionError(null);
      } catch (err) {
        const parsed = parseApiError(err);
        if (!parsed.cancelled) {
          setConnectionStatus('error');
          setConnectionError(parsed.message);
        }
      } finally {
        inFlightRef.current = false;
        setIsRefreshing(false);
      }
    }

    checkHeartbeat();

    return () => {
      controller.abort();
      inFlightRef.current = false;
    };
  }, [refreshTick, strictBackend]);

  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return undefined;

    const timerId = window.setInterval(() => {
      if (!inFlightRef.current) {
        setRefreshTick((t) => t + 1);
      }
    }, refreshInterval * 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [refreshInterval]);

  const value = useMemo(
    () => ({
      apiUrl: ENV_API_URL,
      strictBackend,
      setStrictBackend,
      refreshInterval,
      setRefreshInterval,
      refreshTick,
      refreshNow,
      isRefreshing,
      lastUpdated,
      setLastUpdated,
      connectionStatus,
      connectionError,
      summary,
      theme,
      setTheme: setThemeState,
      preferences,
      updatePreferences,
    }),
    [
      strictBackend,
      setStrictBackend,
      refreshInterval,
      setRefreshInterval,
      refreshTick,
      refreshNow,
      isRefreshing,
      lastUpdated,
      connectionStatus,
      connectionError,
      summary,
      theme,
      preferences,
      updatePreferences,
    ]
  );

  return React.createElement(MonitoringContext.Provider, { value }, children);
}

export function useMonitoring() {
  const ctx = useContext(MonitoringContext);
  if (!ctx) {
    throw new Error('useMonitoring phải được sử dụng bên trong MonitoringProvider');
  }
  return ctx;
}

export function useMonitoringResource(fetcher, deps = []) {
  const { refreshTick, strictBackend, setLastUpdated } = useMonitoring();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState(null);
  const busyRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);

  const execute = useCallback(
    async (signal) => {
      if (busyRef.current) return;
      busyRef.current = true;

      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      } else {
        setIsUpdating(true);
      }
      setError(null);

      try {
        const result = await fetcher({ signal });
        setData(result);
        hasLoadedOnceRef.current = true;
        setLastUpdated(new Date().toISOString());
      } catch (err) {
        const parsed = parseApiError(err);
        if (!parsed.cancelled) {
          setError(parsed.message);
        }
      } finally {
        busyRef.current = false;
        setLoading(false);
        setIsUpdating(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [strictBackend, ...deps]
  );

  useEffect(() => {
    const controller = new AbortController();
    execute(controller.signal);
    return () => {
      controller.abort();
      busyRef.current = false;
    };
  }, [execute, refreshTick]);

  const retry = useCallback(() => {
    const controller = new AbortController();
    execute(controller.signal);
  }, [execute]);

  return { data, loading, isUpdating, error, retry };
}
