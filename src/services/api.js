import axios from 'axios';
import {
  INITIAL_PROVIDERS,
  INITIAL_SERVICES,
  INITIAL_REGIONS,
  INITIAL_INCIDENTS,
  INITIAL_DEPENDENCIES,
  INITIAL_ALERTS,
  INITIAL_RESPONSE_TIME_METRICS,
  buildInitialDashboardSummary,
} from '../data/demoData.js';
import { normalizeStatus, normalizeSeverity } from '../utils/statusHelper.js';

const STORAGE_STRICT_API_KEY = 'cloud_radar_strict_backend';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const API_PATH_PREFIX = API_BASE_URL ? '' : '/api';

export const ENV_API_URL = (
  API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '');
export const ENV_API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT) || 10000;
export const ENV_STRICT_DEFAULT =
  String(import.meta.env.VITE_STRICT_BACKEND ?? 'false').toLowerCase() === 'true';

export function isStrictBackendEnabled() {
  try {
    const saved = localStorage.getItem(STORAGE_STRICT_API_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return ENV_STRICT_DEFAULT;
}

export function setStrictBackendOverride(value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(STORAGE_STRICT_API_KEY);
    } else {
      localStorage.setItem(STORAGE_STRICT_API_KEY, String(Boolean(value)));
    }
  } catch {
    // ignore
  }
}

export const apiClient = axios.create({
  baseURL: ENV_API_URL,
  timeout: ENV_API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Bộ nhớ đệm ngắn hạn cho trạng thái khả dụng của Backend nhằm tránh spam kết nối lỗi liên tục khi chạy độc lập
let backendReachableCache = {
  checkedAt: 0,
  online: false,
};

async function requestWithFallback(apiCall, fallbackBuilder, { signal } = {}) {
  const strict = isStrictBackendEnabled();

  if (strict) {
    const res = await apiCall(signal);
    backendReachableCache = { checkedAt: Date.now(), online: true };
    return res;
  }

  const now = Date.now();
  // Kiểm tra thăm dò Backend mỗi 45 giây nếu trước đó Backend chưa bật
  if (!backendReachableCache.online && now - backendReachableCache.checkedAt < 45000 && backendReachableCache.checkedAt !== 0) {
    return fallbackBuilder();
  }

  try {
    const res = await apiCall(signal);
    backendReachableCache = { checkedAt: Date.now(), online: true };
    return res;
  } catch (err) {
    if (axios.isCancel(err) || err?.name === 'CanceledError') {
      throw err;
    }
    backendReachableCache = { checkedAt: Date.now(), online: false };
    return fallbackBuilder();
  }
}

export function isBackendCurrentlyOnline() {
  return backendReachableCache.online;
}

export function resetBackendProbeCache() {
  backendReachableCache = { checkedAt: 0, online: false };
}

export function parseApiError(error) {
  if (axios.isCancel(error) || error?.name === 'CanceledError') {
    return { cancelled: true, message: 'Yêu cầu đã được hủy.' };
  }
  if (error?.code === 'ECONNABORTED' || String(error?.message || '').includes('timeout')) {
    return {
      cancelled: false,
      status: 408,
      message: `Quá thời gian chờ phản hồi từ Backend API (${ENV_API_TIMEOUT / 1000}s) tại ${ENV_API_URL}.`,
    };
  }
  if (!error?.response) {
    return {
      cancelled: false,
      status: 0,
      message: `Chưa phát hiện dịch vụ Backend tại ${ENV_API_URL}. Hãy khởi chạy Backend hoặc tắt chế độ Strict API trong Settings.`,
    };
  }
  const status = error.response.status;
  const detail =
    error.response.data?.message ||
    error.response.data?.detail ||
    error.response.statusText ||
    'Lỗi phản hồi từ máy chủ';
  return {
    cancelled: false,
    status,
    message: `Lỗi API (HTTP ${status}): ${detail}`,
  };
}

const unwrapArray = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
};

const unwrapObject = (payload) => {
  if (!payload || typeof payload !== 'object') return {};
  if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    return payload.data;
  }
  return payload;
};

export function normalizeProvider(raw = {}) {
  return {
    id: String(raw.id ?? raw.provider_id ?? raw.slug ?? 'unknown-provider'),
    name: raw.name ?? raw.provider_name ?? 'Unknown Provider',
    shortName: raw.shortName ?? raw.short_name ?? raw.name ?? 'Provider',
    category: raw.category ?? raw.type ?? 'Cloud / SaaS',
    logoUrl: raw.logoUrl ?? raw.logo_url ?? null,
    status: normalizeStatus(raw.status),
    statusPageUrl: raw.statusPageUrl ?? raw.status_page_url ?? null,
    totalServices: Number(raw.totalServices ?? raw.total_services ?? 0),
    operationalServices: Number(raw.operationalServices ?? raw.operational_services ?? 0),
    issueServices: Number(raw.issueServices ?? raw.issue_services ?? 0),
    avgResponseTimeMs:
      raw.avgResponseTimeMs ?? raw.avg_response_time_ms ?? raw.response_time ?? null,
    uptimePct: raw.uptimePct ?? raw.uptime_pct ?? null,
    regionsCount: Number(raw.regionsCount ?? raw.regions_count ?? 0),
    lastChecked: raw.lastChecked ?? raw.last_checked ?? null,
  };
}

export function normalizeService(raw = {}) {
  return {
    id: String(raw.id ?? raw.service_id ?? ''),
    providerId: String(raw.providerId ?? raw.provider_id ?? raw.provider ?? 'unknown'),
    providerName: raw.providerName ?? raw.provider_name ?? raw.provider ?? 'Unknown Provider',
    serviceName: raw.serviceName ?? raw.service_name ?? raw.name ?? 'Unnamed Service',
    region: raw.region ?? raw.region_code ?? 'global',
    status: normalizeStatus(raw.status),
    responseTime:
      raw.responseTime !== undefined && raw.responseTime !== null
        ? Number(raw.responseTime)
        : raw.response_time !== undefined && raw.response_time !== null
        ? Number(raw.response_time)
        : null,
    lastChecked: raw.lastChecked ?? raw.last_checked ?? null,
    endpointType: raw.endpointType ?? raw.endpoint_type ?? 'Active Probe',
    description: raw.description ?? null,
  };
}

export function normalizeRegionPoint(raw = {}) {
  const lat = Number(raw.lat ?? raw.latitude);
  const lng = Number(raw.lng ?? raw.lon ?? raw.longitude);
  return {
    id: String(raw.id ?? raw.region_id ?? `${raw.provider_id || 'reg'}-${raw.region_code || Math.random()}`),
    providerId: String(raw.providerId ?? raw.provider_id ?? 'unknown'),
    providerName: raw.providerName ?? raw.provider_name ?? raw.provider ?? 'Unknown Provider',
    regionCode: raw.regionCode ?? raw.region_code ?? raw.region ?? 'unknown',
    regionName: raw.regionName ?? raw.region_name ?? raw.name ?? raw.region ?? 'Monitoring Region',
    continent: raw.continent ?? 'Global',
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    status: normalizeStatus(raw.status),
    responseTime:
      raw.responseTime !== undefined && raw.responseTime !== null
        ? Number(raw.responseTime)
        : raw.response_time !== undefined && raw.response_time !== null
        ? Number(raw.response_time)
        : null,
    servicesCount: Number(raw.servicesCount ?? raw.services_count ?? 0),
    activeIncidents: Number(raw.activeIncidents ?? raw.active_incidents ?? 0),
    lastChecked: raw.lastChecked ?? raw.last_checked ?? null,
  };
}

export function normalizeIncident(raw = {}) {
  const sources = raw.intelligenceSources ?? raw.intelligence_sources ?? {};
  const publicSrc = sources.publicStatus ?? sources.public_status ?? raw.public_source ?? null;
  const probeSrc = sources.activeProbe ?? sources.active_probe ?? raw.probe_result ?? null;
  const depSrc = sources.dependencyAnalysis ?? sources.dependency_analysis ?? raw.dependency_impact ?? null;

  return {
    id: String(raw.id ?? raw.incident_id ?? ''),
    title: raw.title ?? raw.incident_title ?? 'Untitled Incident',
    providerId: String(raw.providerId ?? raw.provider_id ?? raw.provider ?? 'unknown'),
    providerName: raw.providerName ?? raw.provider_name ?? raw.provider ?? 'Unknown Provider',
    affectedServices: Array.isArray(raw.affectedServices ?? raw.affected_services)
      ? raw.affectedServices ?? raw.affected_services
      : [],
    severity: normalizeSeverity(raw.severity),
    status: raw.status ?? raw.incident_status ?? 'Unknown',
    serviceStatus: normalizeStatus(raw.serviceStatus ?? raw.service_status ?? raw.status),
    startedAt: raw.startedAt ?? raw.started_at ?? raw.start_time ?? null,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? null,
    resolvedAt: raw.resolvedAt ?? raw.resolved_at ?? raw.resolved_time ?? null,
    duration: raw.duration ?? null,
    description: raw.description ?? null,
    impactAnalysis: raw.impactAnalysis ?? raw.impact_analysis ?? null,
    intelligenceSources: {
      publicStatus: publicSrc
        ? {
            available: Boolean(publicSrc.available ?? true),
            sourceName: publicSrc.sourceName ?? publicSrc.source_name ?? 'Public Status Feed',
            reportedStatus: publicSrc.reportedStatus ?? publicSrc.reported_status ?? null,
            reportedAt: publicSrc.reportedAt ?? publicSrc.reported_at ?? null,
            summary: publicSrc.summary ?? null,
          }
        : { available: false, sourceName: null, reportedStatus: null, reportedAt: null, summary: null },
      activeProbe: probeSrc
        ? {
            available: Boolean(probeSrc.available ?? true),
            probeLocation: probeSrc.probeLocation ?? probeSrc.probe_location ?? null,
            httpStatus: probeSrc.httpStatus ?? probeSrc.http_status ?? null,
            latencyMs: probeSrc.latencyMs ?? probeSrc.latency_ms ?? null,
            packetLossPct: probeSrc.packetLossPct ?? probeSrc.packet_loss_pct ?? null,
            checkedAt: probeSrc.checkedAt ?? probeSrc.checked_at ?? null,
            summary: probeSrc.summary ?? null,
          }
        : { available: false, probeLocation: null, httpStatus: null, latencyMs: null, packetLossPct: null, checkedAt: null, summary: null },
      dependencyAnalysis: depSrc
        ? {
            available: Boolean(depSrc.available ?? true),
            engineName: depSrc.engineName ?? depSrc.engine_name ?? 'Backend Dependency Analyzer',
            downstreamNodes: Array.isArray(depSrc.downstreamNodes ?? depSrc.downstream_nodes)
              ? depSrc.downstreamNodes ?? depSrc.downstream_nodes
              : [],
            summary: depSrc.summary ?? null,
          }
        : { available: false, engineName: null, downstreamNodes: [], summary: null },
    },
  };
}

export function normalizeAlert(raw = {}) {
  return {
    id: String(raw.id ?? raw.alert_id ?? ''),
    title: raw.title ?? raw.alert_title ?? 'System Alert',
    providerId: String(raw.providerId ?? raw.provider_id ?? raw.provider ?? 'unknown'),
    providerName: raw.providerName ?? raw.provider_name ?? raw.provider ?? 'Unknown Provider',
    severity: normalizeSeverity(raw.severity),
    message: raw.message ?? '',
    channel: raw.channel ?? raw.delivery_channel ?? 'NOC Notification Channel',
    createdAt: raw.createdAt ?? raw.created_at ?? null,
    deliveryStatus: raw.deliveryStatus ?? raw.delivery_status ?? 'Pending',
    acknowledgementStatus:
      raw.acknowledgementStatus ?? raw.acknowledgement_status ?? 'Unacknowledged',
  };
}

export const monitoringApi = {
  async getDashboardSummary({ signal } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(`${API_PATH_PREFIX}/dashboard/summary`, { signal: sig });
        const raw = unwrapObject(res.data);
        return {
          totalProviders: Number(raw.totalProviders ?? raw.total_providers ?? 0),
          totalServices: Number(raw.totalServices ?? raw.total_services ?? 0),
          operationalServices: Number(raw.operationalServices ?? raw.operational_services ?? 0),
          degradedServices: Number(raw.degradedServices ?? raw.degraded_services ?? 0),
          outageServices: Number(raw.outageServices ?? raw.outage_services ?? 0),
          unknownServices: Number(raw.unknownServices ?? raw.unknown_services ?? 0),
          activeIncidents: Number(raw.activeIncidents ?? raw.active_incidents ?? 0),
          updatedAt: raw.updatedAt ?? raw.updated_at ?? new Date().toISOString(),
        };
      },
      () => buildInitialDashboardSummary(),
      { signal }
    );
  },

  async getProviders({ signal } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(`${API_PATH_PREFIX}/providers`, { signal: sig });
        return unwrapArray(res.data).map(normalizeProvider);
      },
      () => INITIAL_PROVIDERS.map(normalizeProvider),
      { signal }
    );
  },

  async getServices({ signal, params } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(`${API_PATH_PREFIX}/services`, { signal: sig, params });
        return unwrapArray(res.data).map(normalizeService);
      },
      () => INITIAL_SERVICES.map(normalizeService),
      { signal }
    );
  },

  async getServiceById(id, { signal } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(
          `${API_PATH_PREFIX}/services/${encodeURIComponent(id)}`,
          { signal: sig }
        );
        const obj = unwrapObject(res.data);
        return Object.keys(obj).length ? normalizeService(obj) : null;
      },
      () => {
        const found = INITIAL_SERVICES.find((s) => s.id === String(id));
        return found ? normalizeService(found) : null;
      },
      { signal }
    );
  },

  async getMonitoringRegions({ signal } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(`${API_PATH_PREFIX}/monitoring/regions`, { signal: sig });
        return unwrapArray(res.data)
          .map(normalizeRegionPoint)
          .filter((r) => r.lat !== null && r.lng !== null);
      },
      () =>
        INITIAL_REGIONS.map(normalizeRegionPoint).filter((r) => r.lat !== null && r.lng !== null),
      { signal }
    );
  },

  async getIncidents({ signal, params } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(`${API_PATH_PREFIX}/incidents`, { signal: sig, params });
        return unwrapArray(res.data).map(normalizeIncident);
      },
      () => INITIAL_INCIDENTS.map(normalizeIncident),
      { signal }
    );
  },

  async getIncidentById(id, { signal } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(
          `${API_PATH_PREFIX}/incidents/${encodeURIComponent(id)}`,
          { signal: sig }
        );
        const obj = unwrapObject(res.data);
        return Object.keys(obj).length ? normalizeIncident(obj) : null;
      },
      () => {
        const found = INITIAL_INCIDENTS.find((inc) => inc.id === String(id));
        return found ? normalizeIncident(found) : null;
      },
      { signal }
    );
  },

  async getDependencies({ signal } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(`${API_PATH_PREFIX}/dependencies`, { signal: sig });
        const raw = unwrapObject(res.data);
        const nodes = Array.isArray(raw.nodes)
          ? raw.nodes.map((n, index) => ({
              id: String(n.id ?? `node-${index}`),
              type: 'dependencyNode',
              position:
                n.position ?? { x: (index % 3) * 340 + 50, y: Math.floor(index / 3) * 190 + 60 },
              data: {
                label: n.data?.label ?? n.label ?? n.name ?? `Node ${index + 1}`,
                category: n.data?.category ?? n.category ?? n.type ?? 'Service',
                provider: n.data?.provider ?? n.provider ?? 'Unknown',
                status: normalizeStatus(n.data?.status ?? n.status),
                incidentRelated: Boolean(n.data?.incidentRelated ?? n.incident_related ?? false),
                incidentId: n.data?.incidentId ?? n.incident_id ?? null,
                metrics: n.data?.metrics ?? n.metrics ?? null,
                notes: n.data?.notes ?? n.description ?? null,
              },
            }))
          : [];

        const edges = Array.isArray(raw.edges)
          ? raw.edges.map((e, index) => ({
              id: String(e.id ?? `edge-${index}`),
              source: String(e.source),
              target: String(e.target),
              label: e.label ?? e.relationship ?? '',
              impacted: Boolean(e.impacted ?? e.incident_related ?? false),
            }))
          : [];

        return {
          updatedAt: raw.updatedAt ?? raw.updated_at ?? new Date().toISOString(),
          nodes,
          edges,
        };
      },
      () => ({
        updatedAt: INITIAL_DEPENDENCIES.updatedAt,
        nodes: INITIAL_DEPENDENCIES.nodes.map((n) => ({ ...n, data: { ...n.data } })),
        edges: INITIAL_DEPENDENCIES.edges.map((e) => ({ ...e })),
      }),
      { signal }
    );
  },

  async getAlerts({ signal } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(`${API_PATH_PREFIX}/alerts`, { signal: sig });
        return unwrapArray(res.data).map(normalizeAlert);
      },
      () => INITIAL_ALERTS.map(normalizeAlert),
      { signal }
    );
  },

  async getResponseTimeMetrics({ signal, providerId } = {}) {
    return requestWithFallback(
      async (sig) => {
        const res = await apiClient.get(`${API_PATH_PREFIX}/metrics/response-time`, {
          signal: sig,
          params: providerId ? { provider_id: providerId } : undefined,
        });
        return unwrapArray(res.data);
      },
      () => {
        if (providerId) {
          return INITIAL_RESPONSE_TIME_METRICS.map((item) => ({
            timestamp: item.timestamp,
            timeLabel: item.timeLabel,
            responseTime: item[providerId] ?? 118,
          }));
        }
        return INITIAL_RESPONSE_TIME_METRICS;
      },
      { signal }
    );
  },

  async pingBackend({ signal } = {}) {
    const start = performance.now();
    await apiClient.get(`${API_PATH_PREFIX}/dashboard/summary`, { signal });
    backendReachableCache = { checkedAt: Date.now(), online: true };
    return Math.round(performance.now() - start);
  },
};
