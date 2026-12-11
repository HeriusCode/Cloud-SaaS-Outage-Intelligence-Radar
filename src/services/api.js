import axios from 'axios';
import { normalizeStatus, normalizeSeverity } from '../utils/statusHelper.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
export const API_PATH_PREFIX = API_BASE_URL ? '' : '/api';

export const ENV_API_URL = (
  API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  'http://localhost:8000'
).replace(/\/+$/, '');

export const ENV_API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT) || 10000;

export const apiClient = axios.create({
  baseURL: ENV_API_URL,
  timeout: ENV_API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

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
      message: `Không thể kết nối tới Backend API tại ${ENV_API_URL}. Hãy kiểm tra dịch vụ Backend / Worker đã khởi chạy và mở cổng mạng (CORS / Tailscale).`,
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
  if (Array.isArray(payload?.workers)) return payload.workers;
  return [];
};

const unwrapObject = (payload) => {
  if (!payload || typeof payload !== 'object') return {};
  if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
    return payload.data;
  }
  return payload;
};

const toNumOrNull = (val) => {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

const clampPct = (val) => {
  const n = toNumOrNull(val);
  if (n === null) return null;
  return Math.max(0, Math.min(100, Math.round(n * 10) / 10));
};

function formatUptimeValue(rawUptime) {
  if (!rawUptime && rawUptime !== 0) return null;
  if (typeof rawUptime === 'string' && /[a-zA-Z]/.test(rawUptime)) return rawUptime;
  const sec = Number(rawUptime);
  if (!Number.isFinite(sec) || sec < 0) return String(rawUptime);
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function normalizeWorkerStatus(rawStatus) {
  if (!rawStatus) return 'unknown';
  const val = String(rawStatus).trim().toLowerCase();
  if (['online', 'active', 'healthy', 'running', 'idle', 'up', 'ready'].includes(val)) {
    return 'online';
  }
  if (['busy', 'scanning', 'working', 'processing'].includes(val)) {
    return 'busy';
  }
  if (['degraded', 'warning', 'high_load', 'stale', ' overloaded', 'slow'].includes(val)) {
    return 'degraded';
  }
  if (['paused', 'stopped', 'suspended', 'disabled', 'maintenance'].includes(val)) {
    return 'paused';
  }
  if (['offline', 'down', 'dead', 'disconnected', 'error', 'failed'].includes(val)) {
    return 'offline';
  }
  return 'unknown';
}

export function normalizeWorker(raw = {}) {
  const hw = raw.hardware ?? raw.system ?? raw.resources ?? raw.host_info ?? {};

  // Parse Load Average [1m, 5m, 15m]
  let loadAvg = null;
  const rawLoad = hw.loadAvg ?? hw.load_avg ?? raw.load_avg ?? raw.loadAvg;
  if (Array.isArray(rawLoad) && rawLoad.length > 0) {
    loadAvg = rawLoad.slice(0, 3).map((x) => Number(Number(x).toFixed(2)));
  } else if (typeof rawLoad === 'string' && rawLoad.trim()) {
    const parts = rawLoad
      .split(/[\s,/]+/)
      .map(Number)
      .filter(Number.isFinite);
    if (parts.length) loadAvg = parts.slice(0, 3);
  } else if (rawLoad && typeof rawLoad === 'object') {
    const l1 = toNumOrNull(rawLoad.load1 ?? rawLoad['1m']);
    const l5 = toNumOrNull(rawLoad.load5 ?? rawLoad['5m']);
    const l15 = toNumOrNull(rawLoad.load15 ?? rawLoad['15m']);
    if (l1 !== null) loadAvg = [l1, l5 ?? 0, l15 ?? 0];
  }

  // RAM (hỗ trợ cả GB hoặc MB)
  let ramUsedGb = toNumOrNull(hw.ramUsedGb ?? hw.ram_used_gb ?? raw.ram_used_gb);
  let ramTotalGb = toNumOrNull(hw.ramTotalGb ?? hw.ram_total_gb ?? raw.ram_total_gb);
  const ramUsedMb = toNumOrNull(
    hw.ramUsedMb ?? hw.ram_used_mb ?? hw.memory_used_mb ?? raw.memory_used_mb
  );
  const ramTotalMb = toNumOrNull(
    hw.ramTotalMb ?? hw.ram_total_mb ?? hw.memory_total_mb ?? raw.memory_total_mb
  );
  if (ramUsedGb === null && ramUsedMb !== null) {
    ramUsedGb = Math.round((ramUsedMb / 1024) * 100) / 100;
  }
  if (ramTotalGb === null && ramTotalMb !== null) {
    ramTotalGb = Math.round((ramTotalMb / 1024) * 100) / 100;
  }
  let ramPercent = clampPct(
    hw.ramPercent ?? hw.ram_percent ?? hw.memory_percent ?? raw.ram_percent ?? raw.memory_percent
  );
  if (ramPercent === null && ramUsedGb !== null && ramTotalGb && ramTotalGb > 0) {
    ramPercent = clampPct((ramUsedGb / ramTotalGb) * 100);
  }

  // Disk (hỗ trợ GB hoặc %)
  let diskUsedGb = toNumOrNull(hw.diskUsedGb ?? hw.disk_used_gb ?? raw.disk_used_gb);
  let diskTotalGb = toNumOrNull(hw.diskTotalGb ?? hw.disk_total_gb ?? raw.disk_total_gb);
  let diskPercent = clampPct(hw.diskPercent ?? hw.disk_percent ?? raw.disk_percent);
  if (diskPercent === null && diskUsedGb !== null && diskTotalGb && diskTotalGb > 0) {
    diskPercent = clampPct((diskUsedGb / diskTotalGb) * 100);
  }

  // Swap (tùy chọn trên Linux)
  const swapUsedGb = toNumOrNull(hw.swapUsedGb ?? hw.swap_used_gb ?? raw.swap_used_gb);
  const swapTotalGb = toNumOrNull(hw.swapTotalGb ?? hw.swap_total_gb ?? raw.swap_total_gb);

  // Network RX / TX (KB/s)
  let netRxKbps = toNumOrNull(
    hw.netRxKbps ?? hw.net_rx_kbps ?? hw.rx_kbps ?? raw.net_rx_kbps
  );
  let netTxKbps = toNumOrNull(
    hw.netTxKbps ?? hw.net_tx_kbps ?? hw.tx_kbps ?? raw.net_tx_kbps
  );
  if (netRxKbps === null && toNumOrNull(hw.net_rx_bytes_sec) !== null) {
    netRxKbps = Math.round((Number(hw.net_rx_bytes_sec) / 1024) * 10) / 10;
  }
  if (netTxKbps === null && toNumOrNull(hw.net_tx_bytes_sec) !== null) {
    netTxKbps = Math.round((Number(hw.net_tx_bytes_sec) / 1024) * 10) / 10;
  }

  const cpuPercent = clampPct(
    hw.cpuPercent ?? hw.cpu_percent ?? hw.cpu_usage ?? raw.cpu_percent ?? raw.cpu_usage
  );

  const assignedList = Array.isArray(raw.assignedServices ?? raw.assigned_services ?? raw.targets)
    ? raw.assignedServices ?? raw.assigned_services ?? raw.targets
    : [];

  return {
    id: String(raw.id ?? raw.worker_id ?? raw.node_id ?? 'unknown-worker'),
    name: raw.name ?? raw.worker_name ?? hw.hostname ?? raw.hostname ?? 'Worker Node',
    role: raw.role ?? raw.type ?? raw.worker_type ?? 'Active Probe Worker',
    status: normalizeWorkerStatus(raw.status ?? raw.state),
    version: raw.version ?? raw.agent_version ?? null,
    location: raw.location ?? raw.region ?? raw.zone ?? null,
    ip: raw.ip ?? raw.ip_address ?? hw.ip ?? null,
    lastHeartbeat:
      raw.lastHeartbeat ?? raw.last_heartbeat ?? raw.last_seen ?? raw.updated_at ?? null,
    uptime: formatUptimeValue(raw.uptime ?? raw.uptime_seconds ?? hw.uptime_seconds),
    heartbeatPingMs: toNumOrNull(
      raw.heartbeatPingMs ?? raw.heartbeat_ping_ms ?? raw.ping_ms ?? raw.latency_ms
    ),
    scanIntervalSec: toNumOrNull(
      raw.scanIntervalSec ?? raw.scan_interval_sec ?? raw.scan_interval ?? raw.interval
    ),
    assignedServicesCount:
      toNumOrNull(
        raw.assignedServicesCount ?? raw.assigned_services_count ?? raw.targets_count
      ) ?? assignedList.length,
    assignedServices: assignedList,
    jobsCompleted: Number(
      raw.jobsCompleted ?? raw.jobs_completed ?? raw.total_checks ?? raw.checks_run ?? 0
    ),
    jobsFailed: Number(
      raw.jobsFailed ?? raw.jobs_failed ?? raw.failed_checks ?? raw.errors_count ?? 0
    ),
    queueSize: Number(raw.queueSize ?? raw.queue_size ?? raw.pending_jobs ?? 0),
    currentTask: raw.currentTask ?? raw.current_task ?? raw.last_task ?? null,
    hardware: {
      hostname: hw.hostname ?? raw.hostname ?? null,
      os: hw.os ?? hw.os_name ?? raw.os ?? null,
      kernel: hw.kernel ?? hw.kernel_version ?? raw.kernel ?? null,
      arch: hw.arch ?? hw.architecture ?? raw.arch ?? null,
      containerId: hw.containerId ?? hw.container_id ?? raw.container_id ?? null,
      cpuModel: hw.cpuModel ?? hw.cpu_model ?? raw.cpu_model ?? null,
      cpuCores: toNumOrNull(hw.cpuCores ?? hw.cpu_cores ?? raw.cpu_cores),
      cpuPercent,
      cpuTempC: toNumOrNull(hw.cpuTempC ?? hw.cpu_temp_c ?? hw.cpu_temp ?? raw.cpu_temp),
      loadAvg,
      ramUsedGb,
      ramTotalGb,
      ramPercent,
      swapUsedGb,
      swapTotalGb,
      diskUsedGb,
      diskTotalGb,
      diskPercent,
      netRxKbps,
      netTxKbps,
    },
    metricsHistory: Array.isArray(raw.metricsHistory ?? raw.metrics_history ?? raw.history)
      ? (raw.metricsHistory ?? raw.metrics_history ?? raw.history).map((pt, idx) => ({
          timeLabel: pt.timeLabel ?? pt.time_label ?? pt.time ?? pt.timestamp ?? `#${idx + 1}`,
          cpuPercent: clampPct(pt.cpuPercent ?? pt.cpu_percent ?? pt.cpu) ?? 0,
          ramPercent: clampPct(pt.ramPercent ?? pt.ram_percent ?? pt.ram ?? pt.memory) ?? 0,
        }))
      : [],
    recentLogs: Array.isArray(raw.recentLogs ?? raw.recent_logs ?? raw.logs)
      ? raw.recentLogs ?? raw.recent_logs ?? raw.logs
      : [],
  };
}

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
    workerId: raw.workerId ?? raw.worker_id ?? null,
  };
}

export function normalizeRegionPoint(raw = {}) {
  const lat = Number(raw.lat ?? raw.latitude);
  const lng = Number(raw.lng ?? raw.lon ?? raw.longitude);
  return {
    id: String(
      raw.id ?? raw.region_id ?? `${raw.provider_id || 'reg'}-${raw.region_code || Math.random()}`
    ),
    providerId: String(raw.providerId ?? raw.provider_id ?? 'unknown'),
    providerName: raw.providerName ?? raw.provider_name ?? raw.provider ?? 'Unknown Provider',
    regionCode: raw.regionCode ?? raw.region_code ?? raw.region ?? 'unknown',
    regionName:
      raw.regionName ?? raw.region_name ?? raw.name ?? raw.region ?? 'Monitoring Region',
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
  const depSrc =
    sources.dependencyAnalysis ?? sources.dependency_analysis ?? raw.dependency_impact ?? null;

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
        : {
            available: false,
            sourceName: null,
            reportedStatus: null,
            reportedAt: null,
            summary: null,
          },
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
        : {
            available: false,
            probeLocation: null,
            httpStatus: null,
            latencyMs: null,
            packetLossPct: null,
            checkedAt: null,
            summary: null,
          },
      dependencyAnalysis: depSrc
        ? {
            available: Boolean(depSrc.available ?? true),
            engineName:
              depSrc.engineName ?? depSrc.engine_name ?? 'Backend Dependency Analyzer',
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

/**
 * Tất cả API kết nối trực tiếp 100% tới Backend & hệ thống Worker thực tế (không dùng dữ liệu cứng)
 */
export const monitoringApi = {
  async getDashboardSummary({ signal } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/dashboard/summary`, { signal });
    const raw = unwrapObject(res.data);
    return {
      totalProviders: Number(raw.totalProviders ?? raw.total_providers ?? 0),
      totalServices: Number(raw.totalServices ?? raw.total_services ?? 0),
      operationalServices: Number(raw.operationalServices ?? raw.operational_services ?? 0),
      degradedServices: Number(raw.degradedServices ?? raw.degraded_services ?? 0),
      outageServices: Number(raw.outageServices ?? raw.outage_services ?? 0),
      unknownServices: Number(raw.unknownServices ?? raw.unknown_services ?? 0),
      activeIncidents: Number(raw.activeIncidents ?? raw.active_incidents ?? 0),
      totalWorkers: toNumOrNull(raw.totalWorkers ?? raw.total_workers),
      onlineWorkers: toNumOrNull(raw.onlineWorkers ?? raw.online_workers),
      updatedAt: raw.updatedAt ?? raw.updated_at ?? new Date().toISOString(),
    };
  },

  async getProviders({ signal } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/providers`, { signal });
    return unwrapArray(res.data).map(normalizeProvider);
  },

  async getServices({ signal, params } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/services`, { signal, params });
    return unwrapArray(res.data).map(normalizeService);
  },

  async getServiceById(id, { signal } = {}) {
    const res = await apiClient.get(
      `${API_PATH_PREFIX}/services/${encodeURIComponent(id)}`,
      { signal }
    );
    const obj = unwrapObject(res.data);
    return Object.keys(obj).length ? normalizeService(obj) : null;
  },

  async getMonitoringRegions({ signal } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/monitoring/regions`, { signal });
    return unwrapArray(res.data)
      .map(normalizeRegionPoint)
      .filter((r) => r.lat !== null && r.lng !== null);
  },

  async getIncidents({ signal, params } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/incidents`, { signal, params });
    return unwrapArray(res.data).map(normalizeIncident);
  },

  async getIncidentById(id, { signal } = {}) {
    const res = await apiClient.get(
      `${API_PATH_PREFIX}/incidents/${encodeURIComponent(id)}`,
      { signal }
    );
    const obj = unwrapObject(res.data);
    return Object.keys(obj).length ? normalizeIncident(obj) : null;
  },

  async getDependencies({ signal } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/dependencies`, { signal });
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

  async getAlerts({ signal } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/alerts`, { signal });
    return unwrapArray(res.data).map(normalizeAlert);
  },

  async getResponseTimeMetrics({ signal, providerId } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/metrics/response-time`, {
      signal,
      params: providerId ? { provider_id: providerId } : undefined,
    });
    return unwrapArray(res.data);
  },

  // ======================== WORKER & HARDWARE MANAGEMENT ========================
  async getWorkers({ signal, params } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/workers`, { signal, params });
    return unwrapArray(res.data).map(normalizeWorker);
  },

  async getWorkerById(id, { signal } = {}) {
    const res = await apiClient.get(
      `${API_PATH_PREFIX}/workers/${encodeURIComponent(id)}`,
      { signal }
    );
    const obj = unwrapObject(res.data);
    return Object.keys(obj).length ? normalizeWorker(obj) : null;
  },

  async triggerWorkerScan(id) {
    const res = await apiClient.post(
      `${API_PATH_PREFIX}/workers/${encodeURIComponent(id)}/trigger`
    );
    return unwrapObject(res.data);
  },

  async setWorkerPowerState(id, action) {
    // action: 'pause' | 'resume'
    try {
      const res = await apiClient.post(
        `${API_PATH_PREFIX}/workers/${encodeURIComponent(id)}/${encodeURIComponent(action)}`
      );
      return unwrapObject(res.data);
    } catch (err) {
      if (err?.response?.status === 404 || err?.response?.status === 405) {
        const res = await apiClient.patch(
          `${API_PATH_PREFIX}/workers/${encodeURIComponent(id)}`,
          { status: action === 'pause' ? 'paused' : 'online', action }
        );
        return unwrapObject(res.data);
      }
      throw err;
    }
  },

  async pingBackend({ signal } = {}) {
    const start = performance.now();
    await apiClient.get(`${API_PATH_PREFIX}/dashboard/summary`, { signal });
    return Math.round(performance.now() - start);
  },
};
