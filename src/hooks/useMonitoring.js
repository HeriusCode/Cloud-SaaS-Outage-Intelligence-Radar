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
const PERSISTENT_STREAM_KEY = 'cloud_radar_persistent_probe_stream_v2';

const MAX_STREAM_EVENTS = 600;
const DEFAULT_REFRESH = Number(import.meta.env.VITE_DEFAULT_REFRESH_SECONDS) || 10;

const MonitoringContext = createContext(null);

function loadPersistentStream() {
  try {
    const raw = localStorage.getItem(PERSISTENT_STREAM_KEY);
    if (!raw) return { events: [], sessionCaptured: 0, nextSeq: 1, seenById: null };
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.events)) {
      return {
        events: parsed.events.slice(0, MAX_STREAM_EVENTS).map((e) => ({ ...e, isFresh: false })),
        sessionCaptured: Number(parsed.sessionCaptured || parsed.events.length || 0),
        nextSeq: Number(parsed.nextSeq || parsed.events.length + 1),
        seenById:
          parsed.seenById && typeof parsed.seenById === 'object' ? parsed.seenById : null,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { events: [], sessionCaptured: 0, nextSeq: 1, seenById: null };
}

function serializeSeenMap(map) {
  if (!map) return {};
  const obj = {};
  map.forEach((val, key) => {
    obj[key] = val;
  });
  return obj;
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

  const initialStream = useMemo(() => loadPersistentStream(), []);

  const [refreshTick, setRefreshTick] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [connectionError, setConnectionError] = useState(null);
  const [summary, setSummary] = useState(null);

  // Persistent + Database-backed Live Worker Probe Stream
  const [probeStream, setProbeStream] = useState(initialStream.events);
  const [sessionProbesCount, setSessionProbesCount] = useState(initialStream.sessionCaptured);
  const [lastBatchCount, setLastBatchCount] = useState(0);
  const [totalSamples1h, setTotalSamples1h] = useState(null);
  const [dbChecksSupported, setDbChecksSupported] = useState(false);
  const [dbTotalChecks, setDbTotalChecks] = useState(null);
  const [dbWorkerStats, setDbWorkerStats] = useState([]);
  const [activeProbedTargetsCount, setActiveProbedTargetsCount] = useState(0);
  const [liveServiceStats, setLiveServiceStats] = useState(null);
  const [recentlyUpdatedIds, setRecentlyUpdatedIds] = useState(() => new Set());

  const inFlightRef = useRef(false);
  const heartbeatControllerRef = useRef(null);
  const lastSeenMapRef = useRef(() => {
    if (!initialStream.seenById) return null;
    const m = new Map();
    Object.entries(initialStream.seenById).forEach(([k, v]) => m.set(k, v));
    return m;
  });
  if (typeof lastSeenMapRef.current === 'function') {
    lastSeenMapRef.current = lastSeenMapRef.current();
  }

  const seqRef = useRef(initialStream.nextSeq);
  const lastMetricsFetchMsRef = useRef(0);
  const checksProbeStatusRef = useRef('unknown'); // 'unknown' | 'supported' | 'unsupported'
  const lastChecksProbeAttemptMsRef = useRef(0);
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

  // Đồng bộ thời gian thực giữa nhiều Tab trình duyệt mở cùng lúc
  useEffect(() => {
    const handleStorageSync = (e) => {
      if (e.key === STORAGE_REFRESH_KEY && e.newValue !== null) {
        setRefreshIntervalState(Number(e.newValue));
      }
      if (e.key === PERSISTENT_STREAM_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed?.events)) {
            setProbeStream(parsed.events.slice(0, MAX_STREAM_EVENTS));
            setSessionProbesCount(Number(parsed.sessionCaptured || parsed.events.length));
            seqRef.current = Math.max(
              seqRef.current,
              Number(parsed.nextSeq || parsed.events.length + 1)
            );
            if (parsed.seenById && typeof parsed.seenById === 'object') {
              const m = new Map();
              Object.entries(parsed.seenById).forEach(([k, v]) => m.set(k, v));
              lastSeenMapRef.current = m;
            }
          }
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  useEffect(() => {
    heartbeatControllerRef.current = new AbortController();
    return () => {
      if (heartbeatControllerRef.current) {
        heartbeatControllerRef.current.abort();
      }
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
      localStorage.removeItem(PERSISTENT_STREAM_KEY);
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
    const recentWindowMs = 15 * 60 * 1000;

    const activeCount = servicesList.filter((svc) => {
      if (!svc.lastChecked) return false;
      const ms = new Date(svc.lastChecked).getTime();
      return Number.isFinite(ms) && nowMs - ms <= recentWindowMs;
    }).length;
    setActiveProbedTargetsCount(activeCount);

    setLiveServiceStats({
      totalServices: servicesList.length,
      operationalServices: servicesList.filter((s) => s.status === 'operational').length,
      degradedServices: servicesList.filter((s) => s.status === 'degraded').length,
      outageServices: servicesList.filter((s) => s.status === 'outage').length,
    });

    // Khởi tạo lần đầu tiên khi trình duyệt chưa từng lưu localStorage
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
            workerName: svc.workerName || null,
            isFresh: false,
          };
        });

        const reversed = seeded.reverse();
        try {
          localStorage.setItem(
            PERSISTENT_STREAM_KEY,
            JSON.stringify({
              events: reversed,
              sessionCaptured: reversed.length,
              nextSeq: seqRef.current,
              seenById: serializeSeenMap(initMap),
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

    // Khi mở lại trình duyệt hoặc sang chu kỳ Poll mới: chồng tiếp mọi mẫu mới lên danh sách đã lưu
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
        workerName: svc.workerName || null,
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

      setSessionProbesCount((prevCount) => {
        const nextTotal = Math.max(prevCount + dedupedNew.length, merged.length);
        try {
          localStorage.setItem(
            PERSISTENT_STREAM_KEY,
            JSON.stringify({
              events: merged,
              sessionCaptured: nextTotal,
              nextSeq: seqRef.current,
              seenById: serializeSeenMap(seenMap),
            })
          );
        } catch {
          // ignore
        }
        return nextTotal;
      });

      return merged;
    });
  }, []);

  useEffect(() => {
    const activeSignal = heartbeatControllerRef.current?.signal;

    async function checkHeartbeat() {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setIsRefreshing(true);

      try {
        const now = Date.now();
        const shouldFetchMetrics = now - lastMetricsFetchMsRef.current >= 25000;
        const shouldProbeDbChecks =
          checksProbeStatusRef.current === 'supported' ||
          checksProbeStatusRef.current === 'unknown' ||
          now - lastChecksProbeAttemptMsRef.current >= 60000;

        if (shouldProbeDbChecks) {
          lastChecksProbeAttemptMsRef.current = now;
        }

        const [sumRes, svcRes, metRes, chkRes] = await Promise.allSettled([
          monitoringApi.getDashboardSummary({ signal: activeSignal }),
          monitoringApi.getServices({ signal: activeSignal }),
          shouldFetchMetrics
            ? monitoringApi.getResponseTimeMetrics({ signal: activeSignal })
            : Promise.resolve(null),
          shouldProbeDbChecks
            ? monitoringApi.getServiceChecks({
                page: 1,
                pageSize: 8,
                signal: activeSignal,
              })
            : Promise.resolve(null),
        ]);

        if (sumRes.status === 'rejected' && svcRes.status === 'rejected') {
          throw sumRes.reason;
        }

        if (sumRes.status === 'fulfilled') {
          setSummary(sumRes.value);
          if (sumRes.value?.totalChecks !== null && sumRes.value?.totalChecks !== undefined) {
            setDbTotalChecks(sumRes.value.totalChecks);
          }
        }
        setLastUpdated(new Date().toISOString());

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

        if (shouldProbeDbChecks && chkRes.status === 'fulfilled' && chkRes.value) {
          if (chkRes.value.supported) {
            checksProbeStatusRef.current = 'supported';
            setDbChecksSupported(true);
            if (chkRes.value.total !== null) {
              setDbTotalChecks(chkRes.value.total);
            }
            if (chkRes.value.workerStats?.length) {
              setDbWorkerStats(chkRes.value.workerStats);
            }
          } else {
            checksProbeStatusRef.current = 'unsupported';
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
      dbChecksSupported,
      dbTotalChecks,
      dbWorkerStats,
      activeProbedTargetsCount,
      liveServiceStats,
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
      dbChecksSupported,
      dbTotalChecks,
      dbWorkerStats,
      activeProbedTargetsCount,
      liveServiceStats,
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
  const controllerRef = useRef(null);
  const mountedTickRef = useRef(refreshTick);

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

  // Chỉ hủy request khi component unmount hoặc khi tham số deps (vd route :id) thay đổi
  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    mountedTickRef.current = refreshTick;
    execute(controller.signal);
    return () => {
      controller.abort();
      busyRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [execute]);

  // Khi đến chu kỳ Poll mới: nếu request trước chưa tải xong (busyRef = true) thì KHÔNG hủy request đang chạy
  useEffect(() => {
    if (refreshTick === mountedTickRef.current) return;
    if (!busyRef.current && controllerRef.current) {
      execute(controllerRef.current.signal);
    }
  }, [refreshTick, execute]);

  const retry = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    busyRef.current = false;
    execute(controller.signal);
  }, [execute]);

  return { data, loading, isUpdating, error, retry };
}
