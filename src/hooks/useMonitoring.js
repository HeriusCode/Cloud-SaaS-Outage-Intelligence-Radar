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
  monitoringApi,
  parseApiError,
} from '../services/api.js';

const STORAGE_REFRESH_KEY = 'cloud_radar_refresh_v2_seconds';
const STORAGE_THEME_KEY = 'cloud_radar_theme';
const STORAGE_PREFS_KEY = 'cloud_radar_preferences';
const SESSION_STREAM_KEY = 'cloud_radar_live_probe_stream_v1';

const MAX_STREAM_EVENTS = 400;
const DEFAULT_REFRESH = Number(import.meta.env.VITE_DEFAULT_REFRESH_SECONDS) || 10;

const MonitoringContext = createContext(null);

function loadInitialSessionStream() {
  try {
    const raw = sessionStorage.getItem(SESSION_STREAM_KEY);
    if (!raw) return { events: [], sessionCaptured: 0, nextSeq: 1 };
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.events)) {
      return {
        events: parsed.events.slice(0, MAX_STREAM_EVENTS).map((e) => ({ ...e, isFresh: false })),
        sessionCaptured: Number(parsed.sessionCaptured || 0),
        nextSeq: Number(parsed.nextSeq || parsed.events.length + 1),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { events: [], sessionCaptured: 0, nextSeq: 1 };
}

export function MonitoringProvider({ children }) {
  const [refreshInterval, setRefreshIntervalState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_REFRESH_KEY);
      if (saved !== null) return Number(saved);
    } catch {
      // ignore
    }
    return Math.min(DEFAULT_REFRESH, 10);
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

  const initialStream = useMemo(() => loadInitialSessionStream(), []);

  const [refreshTick, setRefreshTick] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [connectionError, setConnectionError] = useState(null);
  const [summary, setSummary] = useState(null);

  // Live Worker Probe Stream & Telemetry Counters
  const [probeStream, setProbeStream] = useState(initialStream.events);
  const [sessionProbesCount, setSessionProbesCount] = useState(initialStream.sessionCaptured);
  const [lastBatchCount, setLastBatchCount] = useState(0);
  const [totalSamples1h, setTotalSamples1h] = useState(null);
  const [activeProbedTargetsCount, setActiveProbedTargetsCount] = useState(0);
  const [recentlyUpdatedIds, setRecentlyUpdatedIds] = useState(() => new Set());

  const inFlightRef = useRef(false);
  const lastSeenMapRef = useRef(null);
  const seqRef = useRef(initialStream.nextSeq);
  const lastMetricsFetchMsRef = useRef(0);
  const clearFreshTimerRef = useRef(null);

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

  useEffect(() => {
    return () => {
      if (clearFreshTimerRef.current) {
        window.clearTimeout(clearFreshTimerRef.current);
      }
    };
  }, []);

  const setRefreshInterval = useCallback((seconds) => {
    const parsed = Number(seconds);
    setRefreshIntervalState(parsed);
    try {
      localStorage.setItem(STORAGE_REFRESH_KEY, String(parsed));
    } catch {
      // ignore
    }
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

  const clearProbeStream = useCallback(() => {
    setProbeStream([]);
    setSessionProbesCount(0);
    setLastBatchCount(0);
    seqRef.current = 1;
    try {
      sessionStorage.removeItem(SESSION_STREAM_KEY);
    } catch {
      // ignore
    }
  }, []);

  const refreshNow = useCallback(() => {
    if (inFlightRef.current) return;
    setRefreshTick((t) => t + 1);
  }, []);

  const ingestLiveServicesSnapshot = useCallback((servicesList = []) => {
    if (!Array.isArray(servicesList) || servicesList.length === 0) return;

    const nowMs = Date.now();
    const recentWindowMs = 15 * 60 * 1000; // 15 phút gần nhất để xác định target đang được quét sống

    const activeCount = servicesList.filter((svc) => {
      if (!svc.lastChecked) return false;
      const ms = new Date(svc.lastChecked).getTime();
      return Number.isFinite(ms) && nowMs - ms <= recentWindowMs;
    }).length;
    setActiveProbedTargetsCount(activeCount);

    // Khởi tạo map đối chiếu ở lần tải đầu tiên
    if (lastSeenMapRef.current === null) {
      const initMap = new Map();
      servicesList.forEach((svc) => {
        if (svc.id && svc.lastChecked) {
          initMap.set(svc.id, {
            checkedAt: svc.lastChecked,
            checkedMs: new Date(svc.lastChecked).getTime(),
            responseTime: svc.responseTime,
          });
        }
      });
      lastSeenMapRef.current = initMap;

      // Nếu chưa có sẵn dữ liệu trong sessionStorage thì nạp các mẫu đo thực tế mới nhất của Worker
      setProbeStream((prev) => {
        if (prev.length > 0) return prev;

        const recentChecked = servicesList
          .filter((svc) => {
            if (!svc.lastChecked) return false;
            const ms = new Date(svc.lastChecked).getTime();
            return Number.isFinite(ms) && nowMs - ms <= recentWindowMs;
          })
          .sort((a, b) => new Date(a.lastChecked).getTime() - new Date(b.lastChecked).getTime());

        const seeded = recentChecked.map((svc) => {
          const seq = seqRef.current;
          seqRef.current += 1;
          return {
            eventKey: `${svc.id}-${svc.lastChecked}`,
            seq,
            serviceId: svc.id,
            serviceName: svc.serviceName,
            providerId: svc.providerId,
            providerName: svc.providerName,
            region: svc.region,
            status: svc.status,
            responseTime: svc.responseTime,
            deltaMs: null,
            checkedAt: svc.lastChecked,
            endpointType: svc.endpointType,
            workerId: svc.workerId,
            isFresh: false,
          };
        });

        const reversed = seeded.reverse();
        try {
          sessionStorage.setItem(
            SESSION_STREAM_KEY,
            JSON.stringify({
              events: reversed,
              sessionCaptured: reversed.length,
              nextSeq: seqRef.current,
            })
          );
        } catch {
          // ignore
        }
        setSessionProbesCount(reversed.length);
        return reversed;
      });
      return;
    }

    // Các chu kỳ Poll tiếp theo: phát hiện mọi bản ghi vừa có last_checked_at mới từ Worker
    const seenMap = lastSeenMapRef.current;
    const newlyDetected = [];
    const freshServiceIds = new Set();

    servicesList.forEach((svc) => {
      if (!svc.id || !svc.lastChecked) return;
      const currentMs = new Date(svc.lastChecked).getTime();
      if (!Number.isFinite(currentMs)) return;

      const prevEntry = seenMap.get(svc.id);
      const isNewCheck =
        !prevEntry ||
        (Number.isFinite(prevEntry.checkedMs)
          ? currentMs > prevEntry.checkedMs
          : svc.lastChecked !== prevEntry.checkedAt);

      if (isNewCheck) {
        const deltaMs =
          prevEntry &&
          prevEntry.responseTime !== null &&
          prevEntry.responseTime !== undefined &&
          svc.responseTime !== null &&
          svc.responseTime !== undefined
            ? svc.responseTime - prevEntry.responseTime
            : null;

        seenMap.set(svc.id, {
          checkedAt: svc.lastChecked,
          checkedMs: currentMs,
          responseTime: svc.responseTime,
        });

        freshServiceIds.add(svc.id);
        newlyDetected.push({ svc, currentMs, deltaMs });
      }
    });

    if (newlyDetected.length === 0) return;

    newlyDetected.sort((a, b) => a.currentMs - b.currentMs);

    const newEvents = newlyDetected.map(({ svc, deltaMs }) => {
      const seq = seqRef.current;
      seqRef.current += 1;
      return {
        eventKey: `${svc.id}-${svc.lastChecked}-${seq}`,
        seq,
        serviceId: svc.id,
        serviceName: svc.serviceName,
        providerId: svc.providerId,
        providerName: svc.providerName,
        region: svc.region,
        status: svc.status,
        responseTime: svc.responseTime,
        deltaMs,
        checkedAt: svc.lastChecked,
        endpointType: svc.endpointType,
        workerId: svc.workerId,
        isFresh: true,
      };
    });

    const prependedDesc = [...newEvents].reverse();

    setLastBatchCount(prependedDesc.length);
    setRecentlyUpdatedIds(freshServiceIds);

    if (clearFreshTimerRef.current) {
      window.clearTimeout(clearFreshTimerRef.current);
    }
    clearFreshTimerRef.current = window.setTimeout(() => {
      setRecentlyUpdatedIds(new Set());
      setProbeStream((curr) =>
        curr.some((item) => item.isFresh)
          ? curr.map((item) => (item.isFresh ? { ...item, isFresh: false } : item))
          : curr
      );
    }, 4500);

    setSessionProbesCount((prevCount) => {
      const updatedCount = prevCount + prependedDesc.length;
      setProbeStream((prevEvents) => {
        const existingKeys = new Set(prevEvents.map((e) => `${e.serviceId}-${e.checkedAt}`));
        const dedupedNew = prependedDesc.filter(
          (e) => !existingKeys.has(`${e.serviceId}-${e.checkedAt}`)
        );
        if (dedupedNew.length === 0) return prevEvents;

        const merged = [
          ...dedupedNew,
          ...prevEvents.map((e) => (e.isFresh ? { ...e, isFresh: false } : e)),
        ].slice(0, MAX_STREAM_EVENTS);

        try {
          sessionStorage.setItem(
            SESSION_STREAM_KEY,
            JSON.stringify({
              events: merged,
              sessionCaptured: updatedCount,
              nextSeq: seqRef.current,
            })
          );
        } catch {
          // ignore
        }
        return merged;
      });
      return updatedCount;
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHeartbeat() {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setIsRefreshing(true);

      try {
        const shouldFetchMetrics = Date.now() - lastMetricsFetchMsRef.current >= 25000;
        const tasks = [
          monitoringApi.getDashboardSummary({ signal: controller.signal }),
          monitoringApi.getServices({ signal: controller.signal }),
          shouldFetchMetrics
            ? monitoringApi.getResponseTimeMetrics({ signal: controller.signal })
            : Promise.resolve(null),
        ];

        const [sumRes, svcRes, metRes] = await Promise.allSettled(tasks);

        if (sumRes.status === 'rejected' && svcRes.status === 'rejected') {
          throw sumRes.reason;
        }

        if (sumRes.status === 'fulfilled') {
          setSummary(sumRes.value);
          setLastUpdated(new Date().toISOString());
        } else {
          setLastUpdated(new Date().toISOString());
        }

        if (svcRes.status === 'fulfilled') {
          ingestLiveServicesSnapshot(svcRes.value);
        }

        if (shouldFetchMetrics && metRes.status === 'fulfilled' && Array.isArray(metRes.value)) {
          lastMetricsFetchMsRef.current = Date.now();
          const sumSamples = metRes.value.reduce(
            (acc, pt) => acc + (Number(pt?.sample_count ?? pt?.sampleCount ?? 0) || 0),
            0
          );
          if (sumSamples > 0) {
            setTotalSamples1h(sumSamples);
          }
        }

        setConnectionStatus('connected');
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
  }, [refreshTick, ingestLiveServicesSnapshot]);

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
      probeStream,
      sessionProbesCount,
      lastBatchCount,
      totalSamples1h,
      activeProbedTargetsCount,
      recentlyUpdatedIds,
      clearProbeStream,
    }),
    [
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
      probeStream,
      sessionProbesCount,
      lastBatchCount,
      totalSamples1h,
      activeProbedTargetsCount,
      recentlyUpdatedIds,
      clearProbeStream,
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
  const { refreshTick, setLastUpdated } = useMonitoring();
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
    [...deps]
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
