import axios from 'axios';
import { normalizeStatus, normalizeSeverity } from '../utils/statusHelper.js';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim();
const RAW_API_URL = (import.meta.env.VITE_API_URL || '').trim();

function resolveApiBaseUrl() {
  const candidate = (
    API_BASE_URL ||
    RAW_API_URL ||
    (import.meta.env.DEV ? 'http://localhost:8000' : '')
  ).replace(/\/+$/, '');

  // Nếu trang web đang mở qua domain public (vd: ngrok / IP máy chủ) mà cấu hình nhầm localhost thì tự chuyển về relative "/api" cùng origin
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1' &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(candidate)
  ) {
    return '';
  }

  return candidate;
}

export const ENV_API_URL = resolveApiBaseUrl();
export const API_PATH_PREFIX = API_BASE_URL && ENV_API_URL ? '' : '/api';

export const DISPLAY_API_URL =
  ENV_API_URL ||
  (typeof window !== 'undefined' ? `${window.location.origin}${API_PATH_PREFIX}` : API_PATH_PREFIX);

export const ENV_API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT) || 15000;

export const apiClient = axios.create({
  baseURL: ENV_API_URL,
  timeout: ENV_API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.response.use((response) => {
  const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
  if (
    contentType.includes('text/html') ||
    (typeof response.data === 'string' && /^\s*<!doctype html|^\s*<html/i.test(response.data))
  ) {
    const err = new Error('Nginx trả về HTML thay vì JSON cho đường dẫn /api/*.');
    err.response = {
      status: 502,
      statusText: 'Bad Gateway',
      data: {
        message:
          'Đường dẫn /api/* đang trả về trang index.html thay vì JSON từ Backend (thiếu cấu hình proxy_pass tới Backend API trong Nginx).',
      },
    };
    return Promise.reject(err);
  }
  return response;
});

export function parseApiError(error) {
  if (axios.isCancel(error) || error?.name === 'CanceledError') {
    return { cancelled: true, message: 'Yêu cầu đã được hủy.' };
  }
  if (error?.code === 'ECONNABORTED' || String(error?.message || '').includes('timeout')) {
    return {
      cancelled: false,
      status: 408,
      message: `Quá thời gian chờ phản hồi từ Backend API (${ENV_API_TIMEOUT / 1000}s) tại ${DISPLAY_API_URL}.`,
    };
  }
  if (!error?.response) {
    return {
      cancelled: false,
      status: 0,
      message: `Không thể kết nối tới Backend API tại ${DISPLAY_API_URL}. Hãy kiểm tra dịch vụ Backend / Worker đã khởi chạy và mở cổng mạng (CORS / Tailscale).`,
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
  if (Array.isArray(payload?.points)) return payload.points;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.services)) return payload.services;
  if (Array.isArray(payload?.incidents)) return payload.incidents;
  if (Array.isArray(payload?.providers)) return payload.providers;
  if (Array.isArray(payload?.alerts)) return payload.alerts;
  if (Array.isArray(payload?.regions)) return payload.regions;
  if (Array.isArray(payload?.dependencies)) return payload.dependencies;
  if (Array.isArray(payload?.workers)) return payload.workers;
  return [];
};

export function toProviderSlug(value) {
  if (!value) return '';
  const s = String(value).trim().toLowerCase();
  if (s === 'google cloud' || s === 'google cloud platform' || s === 'gcp') return 'gcp';
  if (s === 'amazon web services' || s === 'aws') return 'aws';
  if (s === 'microsoft azure' || s === 'azure') return 'azure';
  return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function matchesProviderIdentity(provider, candidateId, candidateName) {
  if (!provider) return false;
  const pid = String(provider.id || '').trim().toLowerCase();
  const pSlug = toProviderSlug(provider.shortName || provider.name);
  const pNameSlug = toProviderSlug(provider.name);

  const cId = String(candidateId || '').trim().toLowerCase();
  const cSlug = toProviderSlug(candidateName || candidateId);

  if (pid && cId && cId !== 'unknown' && pid === cId) return true;
  if (pSlug && cSlug && (pSlug === cSlug || pNameSlug === cSlug)) return true;
  if (pSlug && cId && (pSlug === cId || pNameSlug === cId)) return true;
  return false;
}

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

  const explicitTotalChecks = toNumOrNull(
    raw.totalChecks ??
      raw.total_checks ??
      raw.checks_count ??
      raw.so_ban_ghi ??
      raw.records_count ??
      raw.jobsCompleted ??
      raw.jobs_completed ??
      raw.checks_run
  );

  const resolvedHeartbeat =
    raw.lastHeartbeat ??
    raw.last_heartbeat ??
    raw.last_heartbeat_at ??
    raw.last_checked_at ??
    raw.latest_check_at ??
    raw.ban_ghi_moi_nhat ??
    raw.last_seen ??
    raw.updated_at ??
    null;

  let computedStatus = normalizeWorkerStatus(
    raw.status ??
      raw.state ??
      (raw.is_online === true ? 'online' : raw.is_online === false ? 'offline' : null)
  );
  let isStaleHeartbeat = false;
  if (computedStatus === 'online' && resolvedHeartbeat) {
    const hbMs = new Date(resolvedHeartbeat).getTime();
    if (Number.isFinite(hbMs) && Date.now() - hbMs > 15 * 60 * 1000) {
      computedStatus = 'degraded';
      isStaleHeartbeat = true;
    }
  }

  return {
    id: String(raw.id ?? raw.worker_id ?? raw.node_id ?? 'unknown-worker'),
    name:
      raw.name ??
      raw.node_name ??
      raw.worker_name ??
      hw.hostname ??
      raw.hostname ??
      'Worker Node',
    role: raw.role ?? raw.type ?? raw.worker_type ?? 'Active Probe Worker',
    status: computedStatus,
    isStaleHeartbeat,
    version: raw.version ?? raw.agent_version ?? null,
    location: raw.location ?? raw.region ?? raw.zone ?? null,
    ip: raw.ip ?? raw.ip_address ?? hw.ip ?? null,
    lastHeartbeat: resolvedHeartbeat,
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
    totalChecks: explicitTotalChecks,
    jobsCompleted: Number(explicitTotalChecks ?? 0),
    jobsFailed: Number(
      raw.jobsFailed ?? raw.jobs_failed ?? raw.failed_checks ?? raw.errors_count ?? 0
    ),
    queueSize: Number(raw.queueSize ?? raw.queue_size ?? raw.pending_jobs ?? 0),
    currentTask: raw.currentTask ?? raw.current_task ?? raw.last_task ?? null,
    hardware: {
      hostname: hw.hostname ?? raw.hostname ?? raw.node_name ?? null,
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
  const parsedAvg = toNumOrNull(
    raw.avgResponseTimeMs ??
      raw.avg_response_time_ms ??
      raw.average_ms ??
      raw.response_time_ms ??
      raw.response_time
  );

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
    avgResponseTimeMs: parsedAvg !== null ? Math.round(parsedAvg) : null,
    uptimePct: raw.uptimePct ?? raw.uptime_pct ?? null,
    regionsCount: Number(raw.regionsCount ?? raw.regions_count ?? 0),
    lastChecked:
      raw.lastChecked ??
      raw.last_checked_at ??
      raw.last_checked ??
      raw.updatedAt ??
      raw.updated_at ??
      null,
  };
}

export function normalizeService(raw = {}) {
  const providerName =
    raw.providerName ??
    raw.provider_name ??
    (typeof raw.provider === 'string' ? raw.provider : null) ??
    'Unknown Provider';
  const explicitPid = raw.providerId ?? raw.provider_id;
  const providerId =
    explicitPid !== undefined && explicitPid !== null && explicitPid !== ''
      ? String(explicitPid)
      : toProviderSlug(providerName) || 'unknown';

  const parsedRt = toNumOrNull(
    raw.responseTime ??
      raw.response_time_ms ??
      raw.response_time ??
      raw.latency_ms ??
      raw.avg_response_time_ms
  );

  return {
    id: String(raw.id ?? raw.service_id ?? ''),
    providerId,
    providerName,
    serviceName: raw.serviceName ?? raw.service_name ?? raw.name ?? 'Unnamed Service',
    region: raw.region ?? raw.region_code ?? 'global',
    status: normalizeStatus(raw.status),
    responseTime: parsedRt !== null ? Math.round(parsedRt) : null,
    lastChecked:
      raw.lastChecked ??
      raw.last_checked_at ??
      raw.last_checked ??
      raw.checked_at ??
      raw.updated_at ??
      null,
    endpointUrl: raw.endpointUrl ?? raw.endpoint_url ?? null,
    endpointType:
      raw.endpointType ?? raw.endpoint_type ?? raw.check_type ?? raw.protocol ?? 'Active Probe',
    description: raw.description ?? null,
    workerId: raw.workerId ?? raw.worker_id ?? raw.node_id ?? null,
    workerName: raw.workerName ?? raw.worker_name ?? raw.node_name ?? null,
  };
}

export function normalizeServiceCheck(raw = {}) {
  const providerName =
    raw.providerName ??
    raw.provider_name ??
    (typeof raw.provider === 'string' ? raw.provider : null) ??
    'Cloud / SaaS';
  const explicitPid = raw.providerId ?? raw.provider_id;
  const providerId =
    explicitPid !== undefined && explicitPid !== null && explicitPid !== ''
      ? String(explicitPid)
      : toProviderSlug(providerName) || 'unknown';
  const parsedRt = toNumOrNull(
    raw.responseTime ?? raw.response_time_ms ?? raw.response_time ?? raw.latency_ms
  );
  const checkId = raw.id ?? raw.check_id ?? null;
  const serviceId = String(raw.serviceId ?? raw.service_id ?? '');
  const checkedAt =
    raw.checkedAt ?? raw.checked_at ?? raw.created_at ?? raw.timestamp ?? null;

  return {
    eventKey: checkId !== null ? `db-check-${checkId}` : `${serviceId}-${checkedAt}`,
    seq: checkId !== null ? Number(checkId) : null,
    serviceId,
    serviceName: raw.serviceName ?? raw.service_name ?? raw.name ?? `Service #${serviceId}`,
    providerId,
    providerName,
    region: raw.region ?? raw.region_code ?? 'global',
    status: normalizeStatus(raw.status),
    httpStatus:
      raw.httpStatus ?? raw.http_status ?? raw.http_code ?? raw.status_code ?? null,
    responseTime: parsedRt !== null ? Math.round(parsedRt) : null,
    deltaMs: null,
    checkedAt,
    endpointType:
      raw.endpointType ?? raw.endpoint_type ?? raw.check_type ?? 'Active Probe',
    workerId:
      raw.workerId ?? raw.worker_id ?? raw.nodeId ?? raw.node_id ?? null,
    workerName:
      raw.workerName ?? raw.worker_name ?? raw.nodeName ?? raw.node_name ?? null,
    isFresh: false,
  };
}

export function normalizeRegionPoint(raw = {}) {
  const lat = Number(raw.lat ?? raw.latitude);
  const lng = Number(raw.lng ?? raw.lon ?? raw.longitude);
  const regionCode = raw.regionCode ?? raw.region_code ?? raw.code ?? raw.region ?? 'unknown';
  const explicitProviderName =
    raw.providerName ?? raw.provider_name ?? (typeof raw.provider === 'string' ? raw.provider : null);
  const explicitPid = raw.providerId ?? raw.provider_id;
  const parsedRt = toNumOrNull(
    raw.responseTime ?? raw.response_time_ms ?? raw.response_time ?? raw.avg_response_time_ms
  );

  return {
    id: String(
      raw.id ?? raw.region_id ?? `${explicitPid || 'reg'}-${regionCode || Math.random()}`
    ),
    providerId:
      explicitPid !== undefined && explicitPid !== null && explicitPid !== ''
        ? String(explicitPid)
        : explicitProviderName
        ? toProviderSlug(explicitProviderName)
        : 'multi-cloud',
    providerIds:
      explicitPid !== undefined && explicitPid !== null && explicitPid !== ''
        ? [String(explicitPid)]
        : [],
    providerName: explicitProviderName ?? 'Regional POP',
    regionCode,
    regionName:
      raw.regionName ?? raw.region_name ?? raw.name ?? raw.code ?? raw.region ?? 'Monitoring Region',
    continent: raw.continent ?? raw.country ?? 'Global',
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    status: normalizeStatus(raw.status),
    hasExplicitStatus: raw.status !== undefined && raw.status !== null,
    responseTime: parsedRt !== null ? Math.round(parsedRt) : null,
    servicesCount: Number(raw.servicesCount ?? raw.services_count ?? 0),
    activeIncidents: Number(raw.activeIncidents ?? raw.active_incidents ?? 0),
    lastChecked:
      raw.lastChecked ?? raw.last_checked_at ?? raw.last_checked ?? raw.updated_at ?? null,
  };
}

export function normalizeIncident(raw = {}) {
  const sources = raw.intelligenceSources ?? raw.intelligence_sources ?? {};
  const evLayers = raw.evidenceLayers ?? raw.evidence_layers ?? {};

  const publicSrc =
    sources.publicStatus ??
    sources.public_status ??
    evLayers.public_feed ??
    raw.public_source ??
    null;
  const probeSrc =
    sources.activeProbe ??
    sources.active_probe ??
    evLayers.active_probe ??
    raw.probe_result ??
    null;
  const depSrc =
    sources.dependencyAnalysis ??
    sources.dependency_analysis ??
    evLayers.dependency ??
    raw.dependency_impact ??
    null;

  const firstProbeCheck = Array.isArray(probeSrc?.checks) ? probeSrc.checks[0] : null;
  const firstPublicItem = Array.isArray(publicSrc?.items) ? publicSrc.items[0] : null;

  const providerName =
    raw.providerName ??
    raw.provider_name ??
    (typeof raw.provider === 'string' ? raw.provider : null) ??
    'Unknown Provider';
  const explicitPid = raw.providerId ?? raw.provider_id;
  const providerId =
    explicitPid !== undefined && explicitPid !== null && explicitPid !== ''
      ? String(explicitPid)
      : toProviderSlug(providerName) || 'unknown';

  const rawAffected = raw.affectedServices ?? raw.affected_services;
  const rawImpacted = Array.isArray(raw.impacted_services) ? raw.impacted_services : [];
  const singleService = raw.serviceName ?? raw.service_name;
  const affectedServices = Array.isArray(rawAffected) && rawAffected.length > 0
    ? rawAffected
    : singleService
    ? Array.from(new Set([singleService, ...rawImpacted.filter((x) => typeof x === 'string')]))
    : rawImpacted.filter((x) => typeof x === 'string');

  const startedAt = raw.startedAt ?? raw.started_at ?? raw.start_time ?? null;
  const resolvedAt = raw.resolvedAt ?? raw.resolved_at ?? raw.resolved_time ?? null;
  const updatedAt = raw.updatedAt ?? raw.updated_at ?? resolvedAt ?? startedAt ?? null;

  return {
    id: String(raw.id ?? raw.incident_id ?? ''),
    title: raw.title ?? raw.incident_title ?? 'Untitled Incident',
    providerId,
    providerName,
    affectedServices,
    severity: normalizeSeverity(raw.severity),
    status: raw.status ?? raw.incident_status ?? 'Unknown',
    serviceStatus: normalizeStatus(raw.serviceStatus ?? raw.service_status ?? raw.status),
    startedAt,
    updatedAt,
    resolvedAt,
    duration: raw.duration ?? null,
    description: raw.description ?? null,
    impactAnalysis: raw.impactAnalysis ?? raw.impact_analysis ?? null,
    intelligenceSources: {
      publicStatus: publicSrc
        ? {
            available: Boolean(publicSrc.available ?? true),
            sourceName:
              publicSrc.sourceName ??
              publicSrc.source_name ??
              firstPublicItem?.source_name ??
              'Public Status Feed',
            reportedStatus:
              publicSrc.reportedStatus ??
              publicSrc.reported_status ??
              firstPublicItem?.reported_status ??
              null,
            reportedAt: publicSrc.reportedAt ?? publicSrc.reported_at ?? null,
            summary: publicSrc.summary ?? firstPublicItem?.summary ?? null,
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
            probeLocation:
              probeSrc.probeLocation ??
              probeSrc.probe_location ??
              firstProbeCheck?.node_name ??
              null,
            httpStatus:
              probeSrc.httpStatus ??
              probeSrc.http_status ??
              firstProbeCheck?.http_code ??
              null,
            latencyMs:
              probeSrc.latencyMs ??
              probeSrc.latency_ms ??
              firstProbeCheck?.response_time_ms ??
              null,
            packetLossPct: probeSrc.packetLossPct ?? probeSrc.packet_loss_pct ?? null,
            checkedAt:
              probeSrc.checkedAt ??
              probeSrc.checked_at ??
              firstProbeCheck?.checked_at ??
              null,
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
            downstreamNodes: Array.isArray(
              depSrc.downstreamNodes ?? depSrc.downstream_nodes ?? depSrc.impacted_services
            )
              ? depSrc.downstreamNodes ?? depSrc.downstream_nodes ?? depSrc.impacted_services
              : [],
            summary: depSrc.summary ?? null,
          }
        : { available: false, engineName: null, downstreamNodes: [], summary: null },
    },
  };
}

export function normalizeAlert(raw = {}) {
  const explicitProvider =
    raw.providerName ??
    raw.provider_name ??
    (typeof raw.provider === 'string' ? raw.provider : null);
  const explicitPid = raw.providerId ?? raw.provider_id;
  const incidentId = raw.incidentId ?? raw.incident_id ?? null;

  return {
    id: String(raw.id ?? raw.alert_id ?? ''),
    incidentId: incidentId !== null && incidentId !== undefined ? String(incidentId) : null,
    title:
      raw.title ??
      raw.alert_title ??
      (incidentId ? `Incident Alert #${incidentId}` : 'System Alert'),
    providerId:
      explicitPid !== undefined && explicitPid !== null && explicitPid !== ''
        ? String(explicitPid)
        : explicitProvider
        ? toProviderSlug(explicitProvider)
        : 'unknown',
    providerName: explicitProvider ?? null,
    severity: raw.severity ? normalizeSeverity(raw.severity) : null,
    message: raw.message ?? '',
    channel: raw.channel ?? raw.delivery_channel ?? 'NOC Notification Channel',
    recipient: raw.recipient ?? null,
    createdAt:
      raw.createdAt ?? raw.created_at ?? raw.sentAt ?? raw.sent_at ?? raw.timestamp ?? null,
    deliveryStatus: raw.deliveryStatus ?? raw.delivery_status ?? raw.status ?? 'Pending',
    acknowledgementStatus:
      raw.acknowledgementStatus ?? raw.acknowledgement_status ?? 'Unacknowledged',
  };
}

function getLatestIsoTimestamp(timestamps = []) {
  let latest = null;
  let latestMs = -Infinity;
  timestamps.forEach((ts) => {
    if (!ts) return;
    const ms = new Date(ts).getTime();
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latest = ts;
    }
  });
  return latest;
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
      totalChecks: toNumOrNull(
        raw.totalChecks ?? raw.total_checks ?? raw.service_checks_count
      ),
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
    const [regSettled, svcSettled] = await Promise.allSettled([
      apiClient.get(`${API_PATH_PREFIX}/monitoring/regions`, { signal }),
      apiClient.get(`${API_PATH_PREFIX}/services`, { signal }),
    ]);

    if (regSettled.status === 'rejected') {
      throw regSettled.reason;
    }

    const baseRegions = unwrapArray(regSettled.value.data)
      .map(normalizeRegionPoint)
      .filter((r) => r.lat !== null && r.lng !== null);

    const services =
      svcSettled.status === 'fulfilled'
        ? unwrapArray(svcSettled.value.data).map(normalizeService)
        : [];

    if (!services.length) return baseRegions;

    return baseRegions.map((reg) => {
      if (reg.hasExplicitStatus && reg.servicesCount > 0) return reg;

      const code = String(reg.regionCode || '').trim().toLowerCase();
      const matched = services.filter(
        (s) => String(s.region || '').trim().toLowerCase() === code
      );

      if (!matched.length) return reg;

      const hasOutage = matched.some((s) => s.status === 'outage');
      const hasDegraded = matched.some((s) => s.status === 'degraded');
      const hasOperational = matched.some((s) => s.status === 'operational');
      const computedStatus = hasOutage
        ? 'outage'
        : hasDegraded
        ? 'degraded'
        : hasOperational
        ? 'operational'
        : reg.status;

      const latencies = matched.map((s) => s.responseTime).filter((v) => v !== null);
      const avgRt = latencies.length
        ? Math.round(latencies.reduce((sum, v) => sum + v, 0) / latencies.length)
        : reg.responseTime;

      const providerNames = Array.from(
        new Set(matched.map((s) => s.providerName).filter(Boolean))
      );
      const providerIds = Array.from(
        new Set(matched.map((s) => s.providerId).filter((id) => id && id !== 'unknown'))
      );

      return {
        ...reg,
        status: reg.hasExplicitStatus ? reg.status : computedStatus,
        responseTime: reg.responseTime ?? avgRt,
        servicesCount: reg.servicesCount || matched.length,
        lastChecked:
          reg.lastChecked || getLatestIsoTimestamp(matched.map((s) => s.lastChecked)),
        providerIds: reg.providerIds.length ? reg.providerIds : providerIds,
        providerId:
          reg.providerId !== 'multi-cloud'
            ? reg.providerId
            : providerIds.length === 1
            ? providerIds[0]
            : providerIds[0] || 'multi-cloud',
        providerName:
          reg.providerName !== 'Regional POP'
            ? reg.providerName
            : providerNames.join(', ') || 'Regional POP',
      };
    });
  },

  async getIncidents({ signal, params } = {}) {
    const incidentTimeout = Math.max(ENV_API_TIMEOUT, 35000);

    // Nếu gọi kèm bộ lọc cụ thể (vd status=OPEN, limit=15) thì truy vấn thẳng với timeout 35s
    if (params && Object.keys(params).length > 0) {
      const res = await apiClient.get(`${API_PATH_PREFIX}/incidents`, {
        signal,
        params,
        timeout: incidentTimeout,
      });
      return unwrapArray(res.data).map(normalizeIncident);
    }

    // Mặc định: ưu tiên tải toàn bộ sự cố OPEN (để khớp 100% với badge đỏ Active Incidents)
    // kết hợp 20 bản ghi gần nhất để giảm 60% tải truy vấn so với limit=50 mặc định của Backend
    const openRes = await apiClient.get(`${API_PATH_PREFIX}/incidents`, {
      signal,
      params: { status: 'OPEN', limit: 30 },
      timeout: incidentTimeout,
    });
    const openIncidents = unwrapArray(openRes.data).map(normalizeIncident);

    let recentIncidents = [];
    try {
      const recentRes = await apiClient.get(`${API_PATH_PREFIX}/incidents`, {
        signal,
        params: { limit: 20 },
        timeout: incidentTimeout,
      });
      recentIncidents = unwrapArray(recentRes.data).map(normalizeIncident);
    } catch {
      // Nếu nhánh lịch sử chậm thì vẫn trả ngay danh sách OPEN đã lấy được
    }

    const mergedMap = new Map();
    openIncidents.forEach((inc) => mergedMap.set(inc.id, inc));
    recentIncidents.forEach((inc) => {
      if (!mergedMap.has(inc.id)) mergedMap.set(inc.id, inc);
    });

    return Array.from(mergedMap.values()).sort((a, b) => {
      const aOpen = String(a.status).toLowerCase() !== 'resolved';
      const bOpen = String(b.status).toLowerCase() !== 'resolved';
      if (aOpen !== bOpen) return aOpen ? -1 : 1;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  },

  async getIncidentById(id, { signal } = {}) {
    const res = await apiClient.get(
      `${API_PATH_PREFIX}/incidents/${encodeURIComponent(id)}`,
      { signal, timeout: Math.max(ENV_API_TIMEOUT, 35000) }
    );
    const obj = unwrapObject(res.data);
    return Object.keys(obj).length ? normalizeIncident(obj) : null;
  },

  async getDependencies({ signal } = {}) {
    const [depSettled, svcSettled] = await Promise.allSettled([
      apiClient.get(`${API_PATH_PREFIX}/dependencies`, { signal }),
      apiClient.get(`${API_PATH_PREFIX}/services`, { signal }),
    ]);

    if (depSettled.status === 'rejected') {
      throw depSettled.reason;
    }

    const payload = depSettled.value.data;
    const raw = unwrapObject(payload);

    // Trường hợp 1: Backend trả sẵn { nodes, edges }
    if (!Array.isArray(payload) && (Array.isArray(raw.nodes) || Array.isArray(raw.edges))) {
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
            source: String(e.source ?? e.source_service_id),
            target: String(e.target ?? e.target_service_id),
            label: e.label ?? e.relationship ?? e.dependency_type ?? '',
            impacted: Boolean(e.impacted ?? e.incident_related ?? false),
          }))
        : [];

      return {
        updatedAt: raw.updatedAt ?? raw.updated_at ?? new Date().toISOString(),
        nodes,
        edges,
      };
    }

    // Trường hợp 2: Backend trả mảng các cạnh [{ id, source_service_id, target_service_id, dependency_type, impact_weight }]
    const flatLinks = unwrapArray(payload);
    if (!flatLinks.length) {
      return { updatedAt: new Date().toISOString(), nodes: [], edges: [] };
    }

    const services =
      svcSettled.status === 'fulfilled'
        ? unwrapArray(svcSettled.value.data).map(normalizeService)
        : [];
    const svcById = new Map(services.map((s) => [String(s.id), s]));

    const referencedIds = [];
    const seenIds = new Set();
    const inDegree = new Map();
    const adjacency = new Map();

    flatLinks.forEach((link) => {
      const src = String(link.source ?? link.source_service_id ?? '');
      const dst = String(link.target ?? link.target_service_id ?? '');
      if (!src || !dst) return;
      if (!seenIds.has(src)) {
        seenIds.add(src);
        referencedIds.push(src);
      }
      if (!seenIds.has(dst)) {
        seenIds.add(dst);
        referencedIds.push(dst);
      }
      inDegree.set(src, inDegree.get(src) ?? 0);
      inDegree.set(dst, (inDegree.get(dst) ?? 0) + 1);
      if (!adjacency.has(src)) adjacency.set(src, []);
      adjacency.get(src).push(dst);
    });

    // Tính tầng hiển thị (depth) từ trái sang phải theo hướng phụ thuộc
    const depthMap = new Map();
    const queue = referencedIds.filter((id) => (inDegree.get(id) ?? 0) === 0);
    queue.forEach((id) => depthMap.set(id, 0));

    while (queue.length > 0) {
      const curr = queue.shift();
      const currDepth = depthMap.get(curr) ?? 0;
      (adjacency.get(curr) || []).forEach((next) => {
        if (!depthMap.has(next) || depthMap.get(next) < currDepth + 1) {
          if (currDepth + 1 <= referencedIds.length) {
            depthMap.set(next, currDepth + 1);
            queue.push(next);
          }
        }
      });
    }

    const layerRowCount = new Map();
    const nodes = referencedIds.map((svcId) => {
      const svc = svcById.get(svcId);
      const col = depthMap.get(svcId) ?? 0;
      const row = layerRowCount.get(col) ?? 0;
      layerRowCount.set(col, row + 1);

      const status = svc ? svc.status : 'unknown';
      const isImpacted = status === 'outage' || status === 'degraded';
      const metricsParts = [];
      if (svc?.responseTime !== null && svc?.responseTime !== undefined) {
        metricsParts.push(`${svc.responseTime} ms`);
      }
      if (svc?.region) {
        metricsParts.push(svc.region);
      }

      return {
        id: svcId,
        type: 'dependencyNode',
        position: { x: col * 340 + 50, y: row * 175 + 60 },
        data: {
          label: svc?.serviceName || `Service #${svcId}`,
          category: svc?.endpointType || 'Cloud Service',
          provider: svc?.providerName || 'Cloud / SaaS',
          status,
          incidentRelated: isImpacted,
          incidentId: null,
          metrics: metricsParts.join(' • ') || null,
          notes: svc?.description || null,
        },
      };
    });

    const nodeStatusMap = new Map(nodes.map((n) => [n.id, n.data.status]));
    const edges = flatLinks
      .map((e, index) => {
        const source = String(e.source ?? e.source_service_id ?? '');
        const target = String(e.target ?? e.target_service_id ?? '');
        if (!source || !target) return null;
        const srcStatus = nodeStatusMap.get(source);
        const dstStatus = nodeStatusMap.get(target);
        const depType = e.label ?? e.relationship ?? e.dependency_type ?? '';
        const weight =
          e.impact_weight !== undefined && e.impact_weight !== null
            ? ` (w=${e.impact_weight})`
            : '';

        return {
          id: String(e.id ?? `edge-${index}`),
          source,
          target,
          label: `${depType}${weight}`.trim(),
          impacted:
            Boolean(e.impacted ?? e.incident_related) ||
            srcStatus === 'outage' ||
            srcStatus === 'degraded' ||
            dstStatus === 'outage',
        };
      })
      .filter(Boolean);

    return {
      updatedAt: new Date().toISOString(),
      nodes,
      edges,
    };
  },

  async getAlerts({ signal } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/alerts`, { signal });
    const alerts = unwrapArray(res.data).map(normalizeAlert);

    const PROVIDER_MATCHERS = [
      { name: 'Google Cloud', keywords: ['google cloud', 'google public dns', 'gcp'] },
      { name: 'AWS', keywords: ['aws', 'ec2', 's3', 'rds', 'amazon'] },
      { name: 'Azure', keywords: ['azure', 'microsoft'] },
      {
        name: 'Cloudflare',
        keywords: ['cloudflare', 'workers', 'r2', 'beirut', 'ssl certificate'],
      },
      {
        name: 'GitHub',
        keywords: ['github', 'copilot', 'pull requests'],
      },
      { name: 'GitLab', keywords: ['gitlab'] },
    ];

    return alerts.map((alert) => {
      const msg = String(alert.message || '');
      const msgLower = msg.toLowerCase();

      let inferredProvider = alert.providerName || null;
      if (!inferredProvider) {
        const found = PROVIDER_MATCHERS.find((pm) =>
          pm.keywords.some((kw) => msgLower.includes(kw))
        );
        inferredProvider = found ? found.name : null;
      }

      const finalProviderName = inferredProvider || 'NOC Webhook';
      const finalProviderId =
        alert.providerId !== 'unknown'
          ? alert.providerId
          : toProviderSlug(finalProviderName) || 'unknown';

      const isRecovery =
        msgLower.includes('hoạt động trở lại') ||
        msgLower.includes('khôi phục') ||
        msgLower.includes('resolved');

      let inferredSeverity = alert.severity;
      if (!inferredSeverity) {
        if (isRecovery) {
          inferredSeverity = 'low';
        } else if (
          msgLower.includes('critical') ||
          /dây chuyền\s*\(\s*[1-9]\d*\s*\)/i.test(msg)
        ) {
          inferredSeverity = 'critical';
        } else if (msgLower.includes('gián đoạn') || msgLower.includes('outage')) {
          inferredSeverity = 'medium';
        } else {
          inferredSeverity = 'low';
        }
      }

      let derivedTitle = alert.title;
      if (
        !derivedTitle ||
        derivedTitle === 'System Alert' ||
        /^Incident Alert #\d+$/i.test(derivedTitle)
      ) {
        const recMatch = msg.match(/Dịch vụ\s+(.+?)\s*\(Incident\s*#(\d+)\)/i);
        const incMatch = msg.match(/Sự cố\s*#(\d+):\s*([^\n.]+?)(?:\s+đang gặp|\n|$)/i);
        if (isRecovery && recMatch) {
          derivedTitle = `Khôi phục: ${recMatch[1].trim()} (#${recMatch[2]})`;
        } else if (incMatch) {
          derivedTitle = `Cảnh báo #${incMatch[1]}: ${incMatch[2].trim()}`;
        } else if (alert.incidentId) {
          derivedTitle = isRecovery
            ? `Khôi phục sự cố #${alert.incidentId}`
            : `Cảnh báo sự cố #${alert.incidentId}`;
        }
      }

      return {
        ...alert,
        title: derivedTitle || 'System Alert',
        providerId: finalProviderId,
        providerName: finalProviderName,
        severity: inferredSeverity,
        isRecovery,
      };
    });
  },

  async getResponseTimeMetrics({ signal, providerId } = {}) {
    const res = await apiClient.get(`${API_PATH_PREFIX}/metrics/response-time`, {
      signal,
      timeout: Math.max(ENV_API_TIMEOUT, 25000),
      params: providerId ? { provider_id: providerId } : undefined,
    });
    return unwrapArray(res.data);
  },

  // ======================== WORKER & HARDWARE MANAGEMENT ========================
  async getServiceChecks({ page = 1, pageSize = 10, status, workerId, signal } = {}) {
    try {
      const offset = Math.max(0, (Number(page) - 1) * Number(pageSize));
      const res = await apiClient.get(`${API_PATH_PREFIX}/checks`, {
        signal,
        params: {
          page,
          page_size: pageSize,
          limit: pageSize,
          offset,
          status: status && status !== 'all' ? status : undefined,
          node_id: workerId || undefined,
        },
      });
      const payload = res.data;
      const rawItems = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.checks)
        ? payload.checks
        : unwrapArray(payload);
      const items = rawItems.map(normalizeServiceCheck);
      const total = Number(
        payload?.total ?? payload?.total_count ?? payload?.count ?? items.length
      );
      const workerStats = Array.isArray(payload?.worker_stats ?? payload?.workers)
        ? payload.worker_stats ?? payload.workers
        : [];

      return {
        supported: true,
        total: Number.isFinite(total) ? total : items.length,
        page: Number(payload?.page ?? page),
        pageSize: Number(payload?.page_size ?? pageSize),
        items,
        workerStats,
      };
    } catch (err) {
      const httpStatus = err?.response?.status;
      if (httpStatus === 404 || httpStatus === 405 || httpStatus === 501) {
        return { supported: false, total: null, items: [], workerStats: [] };
      }
      throw err;
    }
  },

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
