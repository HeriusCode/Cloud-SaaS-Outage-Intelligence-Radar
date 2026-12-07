import axios from 'axios';
import {
  DEMO_PROVIDERS,
  DEMO_SERVICES,
  DEMO_REGIONS,
  DEMO_INCIDENTS,
  DEMO_DEPENDENCIES,
  DEMO_ALERTS,
  DEMO_RESPONSE_TIME_METRICS,
  buildDemoDashboardSummary,
} from '../data/demoData.js';
import { normalizeStatus, normalizeSeverity } from '../utils/statusHelper.js';

const STORAGE_DEMO_KEY = 'cloud_radar_demo_override';

export const ENV_API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');
export const ENV_API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT) || 10000;
export const ENV_DEMO_DEFAULT = String(import.meta.env.VITE_DEMO_MODE ?? 'true').toLowerCase() === 'true';

/**
 * Kiểm tra chế độ DEMO hiện tại (cho phép override trên trình duyệt ở trang Settings để tiện kiểm thử tích hợp)
 */
export function isDemoModeEnabled() {
  try {
    const saved = localStorage.getItem(STORAGE_DEMO_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  } catch {
    // Bỏ qua lỗi truy cập storage nếu có
  }
  return ENV_DEMO_DEFAULT;
}

export function setDemoModeOverride(value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(STORAGE_DEMO_KEY);
    } else {
      localStorage.setItem(STORAGE_DEMO_KEY, String(Boolean(value)));
    }
  } catch {
    // Bỏ qua lỗi truy cập storage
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

/**
 * Chuẩn hóa lỗi kết nối Axios sang thông báo rõ ràng
 */
export function parseApiError(error) {
  if (axios.isCancel(error) || error?.name === 'CanceledError') {
    return { cancelled: true, message: 'Yêu cầu đã được hủy.' };
  }
  if (error?.code === 'ECONNABORTED' || String(error?.message || '').includes('timeout')) {
    return {
      cancelled: false,
      status: 408,
      message: `Quá thời gian chờ phản hồi từ Backend API (${ENV_API_TIMEOUT / 1000}s). Vui lòng kiểm tra dịch vụ tại ${ENV_API_URL}.`,
    };
  }
  if (!error?.response) {
    return {
      cancelled: false,
      status: 0,
      message: `Không thể kết nối tới Backend API (${ENV_API_URL}). Hãy đảm bảo Backend đang chạy hoặc bật chế độ DEMO trong Settings.`,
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

const simulateDemoLatency = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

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
    regionsCount: Number(raw.regionsCount ?? raw.regions_count ?? 0),
    lastChecked: raw.lastChecked ?? raw.last_checked ?? null,
    isDemo: Boolean(raw.isDemo ?? raw.is_demo ?? false),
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
    endpointType: raw.endpointType ?? raw.endpoint_type ?? 'Backend Check',
    description: raw.description ?? null,
    isDemo: Boolean(raw.isDemo ?? raw.is_demo ?? false),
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
    isDemo: Boolean(raw.isDemo ?? raw.is_demo ?? false),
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
    isDemo: Boolean(raw.isDemo ?? raw.is_demo ?? false),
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
    channel: raw.channel ?? raw.delivery_channel ?? 'Backend Notification Channel',
    createdAt: raw.createdAt ?? raw.created_at ?? null,
    deliveryStatus: raw.deliveryStatus ?? raw.delivery_status ?? 'Pending',
    acknowledgementStatus:
      raw.acknowledgementStatus ?? raw.acknowledgement_status ?? 'Unacknowledged',
    isDemo: Boolean(raw.isDemo ?? raw.is_demo ?? false),
  };
}

/**
 * Các hàm gọi API chính theo đúng API Contract của nhóm
 */
export const monitoringApi = {
  // GET /api/dashboard/summary
  async getDashboardSummary({ signal } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(120);
      return buildDemoDashboardSummary();
    }
    const res = await apiClient.get('/api/dashboard/summary', { signal });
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
      isDemo: false,
    };
  },

  // GET /api/providers
  async getProviders({ signal } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(140);
      return DEMO_PROVIDERS.map(normalizeProvider);
    }
    const res = await apiClient.get('/api/providers', { signal });
    return unwrapArray(res.data).map(normalizeProvider);
  },

  // GET /api/services
  async getServices({ signal, params } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(150);
      return DEMO_SERVICES.map(normalizeService);
    }
    const res = await apiClient.get('/api/services', { signal, params });
    return unwrapArray(res.data).map(normalizeService);
  },

  // GET /api/services/{id}
  async getServiceById(id, { signal } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(100);
      const found = DEMO_SERVICES.find((s) => s.id === String(id));
      return found ? normalizeService(found) : null;
    }
    const res = await apiClient.get(`/api/services/${encodeURIComponent(id)}`, { signal });
    const obj = unwrapObject(res.data);
    return Object.keys(obj).length ? normalizeService(obj) : null;
  },

  // GET /api/monitoring/regions
  async getMonitoringRegions({ signal } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(150);
      return DEMO_REGIONS.map(normalizeRegionPoint).filter((r) => r.lat !== null && r.lng !== null);
    }
    const res = await apiClient.get('/api/monitoring/regions', { signal });
    return unwrapArray(res.data)
      .map(normalizeRegionPoint)
      .filter((r) => r.lat !== null && r.lng !== null);
  },

  // GET /api/incidents
  async getIncidents({ signal, params } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(160);
      return DEMO_INCIDENTS.map(normalizeIncident);
    }
    const res = await apiClient.get('/api/incidents', { signal, params });
    return unwrapArray(res.data).map(normalizeIncident);
  },

  // GET /api/incidents/{id}
  async getIncidentById(id, { signal } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(100);
      const found = DEMO_INCIDENTS.find((inc) => inc.id === String(id));
      return found ? normalizeIncident(found) : null;
    }
    const res = await apiClient.get(`/api/incidents/${encodeURIComponent(id)}`, { signal });
    const obj = unwrapObject(res.data);
    return Object.keys(obj).length ? normalizeIncident(obj) : null;
  },

  // GET /api/dependencies
  async getDependencies({ signal } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(160);
      return {
        isDemo: true,
        updatedAt: DEMO_DEPENDENCIES.updatedAt,
        nodes: DEMO_DEPENDENCIES.nodes.map((n) => ({ ...n, data: { ...n.data } })),
        edges: DEMO_DEPENDENCIES.edges.map((e) => ({ ...e })),
      };
    }
    const res = await apiClient.get('/api/dependencies', { signal });
    const raw = unwrapObject(res.data);
    const nodes = Array.isArray(raw.nodes)
      ? raw.nodes.map((n, index) => ({
          id: String(n.id ?? `node-${index}`),
          type: 'dependencyNode',
          position: n.position ?? { x: (index % 3) * 320 + 50, y: Math.floor(index / 3) * 180 + 60 },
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
      isDemo: false,
      updatedAt: raw.updatedAt ?? raw.updated_at ?? new Date().toISOString(),
      nodes,
      edges,
    };
  },

  // GET /api/alerts
  async getAlerts({ signal } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(140);
      return DEMO_ALERTS.map(normalizeAlert);
    }
    const res = await apiClient.get('/api/alerts', { signal });
    return unwrapArray(res.data).map(normalizeAlert);
  },

  // GET /api/metrics/response-time
  async getResponseTimeMetrics({ signal, providerId } = {}) {
    if (isDemoModeEnabled()) {
      await simulateDemoLatency(130);
      if (providerId) {
        return DEMO_RESPONSE_TIME_METRICS.map((item) => ({
          timestamp: item.timestamp,
          timeLabel: item.timeLabel,
          responseTime: item[providerId] ?? 120,
        }));
      }
      return DEMO_RESPONSE_TIME_METRICS;
    }
    const res = await apiClient.get('/api/metrics/response-time', {
      signal,
      params: providerId ? { provider_id: providerId } : undefined,
    });
    return unwrapArray(res.data);
  },

  // Kiểm tra nhanh kết nối tới Backend API thật (dùng trong Settings)
  async pingBackend({ signal } = {}) {
    const start = performance.now();
    await apiClient.get('/api/dashboard/summary', { signal });
    return Math.round(performance.now() - start);
  },
};
