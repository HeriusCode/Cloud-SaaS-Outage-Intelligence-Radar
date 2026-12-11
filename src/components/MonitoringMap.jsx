import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  useMap,
} from 'react-leaflet';
import { Link } from 'react-router-dom';
import { Activity, Layers, Network } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import { useMonitoring } from '../hooks/useMonitoring.js';
import { getStatusMeta, STATUS_META } from '../utils/statusHelper.js';
import { formatDateTime } from '../utils/formatDate.js';
import {
  BACKBONE_CORRIDORS,
  computeCurvedArc,
  CONTINENT_VIEWPORTS,
  GRATICULE_LATITUDES,
  GRATICULE_LONGITUDES,
  WORLD_CONTINENT_POLYGONS,
} from '../utils/worldContinents.js';

function MapCameraController({ focusTarget, viewportKey }) {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);
    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
    };
  }, [map]);

  useEffect(() => {
    if (focusTarget && Number.isFinite(focusTarget.lat) && Number.isFinite(focusTarget.lng)) {
      map.flyTo([focusTarget.lat, focusTarget.lng], Math.max(map.getZoom(), 4), {
        duration: 1.1,
      });
    }
  }, [focusTarget, map]);

  useEffect(() => {
    const vp = CONTINENT_VIEWPORTS[viewportKey];
    if (vp) {
      map.flyTo(vp.center, vp.zoom, { duration: 1.0 });
    }
  }, [viewportKey, map]);

  return null;
}

/**
 * Tạo HTML Beacon phát sáng nhiều lớp với vòng sóng Sonar (Hỗ trợ cả Light & Dark Mode)
 */
function createRadarBeaconIcon(point, showLabels = true, isLight = false) {
  const meta = getStatusMeta(point.status);
  const isCritical = point.status === 'outage';
  const isWarning = point.status === 'degraded';
  const showFloatingTag = showLabels && (isCritical || isWarning);

  const pulseRing =
    isCritical || isWarning
      ? `<span class="noc-beacon-pulse" style="position:absolute;inset:-9px;border-radius:9999px;border:2px solid ${meta.hex};background:${meta.hex}28;"></span>`
      : `<span style="position:absolute;inset:-5px;border-radius:9999px;background:${meta.hex}25;border:1px solid ${meta.hex}66;"></span>`;

  const placeLeft = Number(point.lng) > 125;
  const horizontalAnchor = placeLeft ? 'right:18px;' : 'left:18px;';

  const pillBg = isLight ? 'rgba(255,255,255,0.95)' : 'rgba(7,14,29,0.92)';
  const pillText = isLight ? '#0f172a' : '#f8fafc';
  const pillShadow = isLight
    ? '0 4px 12px rgba(15,23,42,0.16)'
    : '0 4px 12px rgba(0,0,0,0.65)';
  const coreBorder = isLight ? '#ffffff' : '#050a15';

  const labelPill = showFloatingTag
    ? `<div style="position:absolute;${horizontalAnchor}top:-7px;white-space:nowrap;padding:2px 6px;border-radius:6px;background:${pillBg};border:1px solid ${meta.hex}99;color:${pillText};font-size:10px;font-family:JetBrains Mono,monospace;font-weight:700;box-shadow:${pillShadow};pointer-events:none;">
         <span style="color:${meta.hex};">●</span> ${point.regionCode.toUpperCase()}${
        point.responseTime ? ` · ${point.responseTime}ms` : ''
      }
       </div>`
    : '';

  const coreSize = isCritical ? 14 : 12;

  return L.divIcon({
    className: 'noc-leaflet-div-icon',
    iconSize: [coreSize, coreSize],
    iconAnchor: [coreSize / 2, coreSize / 2],
    popupAnchor: [0, -10],
    html: `
      <div style="position:relative;width:${coreSize}px;height:${coreSize}px;display:flex;align-items:center;justify-content:center;">
        ${pulseRing}
        <span style="position:relative;width:${coreSize}px;height:${coreSize}px;border-radius:9999px;background:${meta.hex};border:2px solid ${coreBorder};box-shadow:0 0 12px ${meta.hex};"></span>
        ${labelPill}
      </div>
    `,
  });
}

export default function MonitoringMap({
  regions = [],
  heightClass = 'h-[380px]',
  showLegend = true,
  initialZoom = 2,
  focusRegion = null,
  compactHud = false,
}) {
  const { theme } = useMonitoring();
  const isLight = theme === 'light';

  const [mapStyle, setMapStyle] = useState('tactical'); // tactical | satellite | blueprint
  const [showBackbone, setShowBackbone] = useState(true);
  const [viewportKey, setViewportKey] = useState('Global');

  const backboneArcs = useMemo(() => {
    if (!showBackbone || regions.length < 2) return [];
    const byCode = new Map();
    regions.forEach((r) => byCode.set(r.regionCode, r));

    const healthyColor = isLight ? '#0284c7' : '#22d3ee';
    const degradedColor = isLight ? '#d97706' : '#f59e0b';
    const outageColor = isLight ? '#e11d48' : '#f43f5e';

    const arcs = [];
    BACKBONE_CORRIDORS.forEach(([srcCode, dstCode]) => {
      const src = byCode.get(srcCode);
      const dst = byCode.get(dstCode);
      if (src && dst) {
        const hasOutage = src.status === 'outage' || dst.status === 'outage';
        const hasDegraded = src.status === 'degraded' || dst.status === 'degraded';
        const color = hasOutage ? outageColor : hasDegraded ? degradedColor : healthyColor;
        arcs.push({
          id: `${srcCode}-${dstCode}`,
          positions: computeCurvedArc([src.lat, src.lng], [dst.lat, dst.lng], 0.19, 28),
          color,
          alerting: hasOutage || hasDegraded,
        });
      }
    });

    // Tự động nối tuyến cáp trục theo kinh độ cho mọi tọa độ động từ Worker nếu regionCode khác danh sách mặc định
    if (arcs.length === 0 && regions.length >= 2) {
      const uniqueHubs = [];
      const seenCoords = new Set();
      [...regions]
        .sort((a, b) => a.lng - b.lng)
        .forEach((r) => {
          const coordKey = `${r.lat.toFixed(1)},${r.lng.toFixed(1)}`;
          if (!seenCoords.has(coordKey)) {
            seenCoords.add(coordKey);
            uniqueHubs.push(r);
          }
        });

      for (let i = 0; i < uniqueHubs.length - 1; i += 1) {
        const src = uniqueHubs[i];
        const dst = uniqueHubs[i + 1];
        const hasOutage = src.status === 'outage' || dst.status === 'outage';
        const hasDegraded = src.status === 'degraded' || dst.status === 'degraded';
        const color = hasOutage ? outageColor : hasDegraded ? degradedColor : healthyColor;
        arcs.push({
          id: `auto-${src.id}-${dst.id}`,
          positions: computeCurvedArc([src.lat, src.lng], [dst.lat, dst.lng], 0.18, 26),
          color,
          alerting: hasOutage || hasDegraded,
        });
      }
    }

    return arcs;
  }, [regions, showBackbone, isLight]);

  const mapStats = useMemo(() => {
    const withLatency = regions.filter((r) => Number.isFinite(r.responseTime));
    const avgRtt = withLatency.length
      ? Math.round(withLatency.reduce((acc, r) => acc + r.responseTime, 0) / withLatency.length)
      : 0;
    const healthyCount = regions.filter((r) => r.status === 'operational').length;
    const anomalyCount = regions.filter(
      (r) => r.status === 'outage' || r.status === 'degraded'
    ).length;
    return { avgRtt, healthyCount, anomalyCount };
  }, [regions]);

  const polygonStyle = useMemo(() => {
    if (isLight) {
      return mapStyle === 'blueprint'
        ? { color: '#0284c7', weight: 1.3, fillColor: '#e0f2fe', fillOpacity: 0.92 }
        : { color: '#94a3b8', weight: 1, fillColor: '#f8fafc', fillOpacity: 0.92 };
    }
    return mapStyle === 'blueprint'
      ? { color: '#22d3ee', weight: 1.3, fillColor: '#0a1f3d', fillOpacity: 0.92 }
      : { color: '#1d4d7a', weight: 1, fillColor: '#0c1d36', fillOpacity: 0.88 };
  }, [isLight, mapStyle]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-cyan-500/20 bg-sky-100/75 dark:bg-[#040b17] shadow-lg shadow-slate-200/70 dark:shadow-2xl dark:shadow-black/60">
      {/* Top Floating Tactical HUD Controls */}
      <div className="absolute top-3 left-14 right-3 z-[400] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Continent Quick Jump Pills */}
        <div className="flex flex-wrap items-center gap-1 bg-white/92 dark:bg-[#071122]/88 backdrop-blur-md border border-slate-200 dark:border-cyan-500/25 rounded-xl p-1 pointer-events-auto shadow-md">
          {Object.keys(CONTINENT_VIEWPORTS).map((regionKey) => (
            <button
              key={regionKey}
              type="button"
              onClick={() => setViewportKey(regionKey)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                viewportKey === regionKey
                  ? 'bg-sky-500/15 text-sky-800 border border-sky-400/50 dark:bg-gradient-to-r dark:from-cyan-500/30 dark:to-blue-500/25 dark:text-cyan-200 dark:border-cyan-400/40'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {regionKey}
            </button>
          ))}
        </div>

        {/* Layer Switcher & Backbone Fiber Toggle */}
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setShowBackbone((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold backdrop-blur-md border transition-all cursor-pointer shadow-sm ${
              showBackbone
                ? 'bg-sky-500/15 border-sky-400/55 text-sky-800 dark:bg-cyan-500/20 dark:border-cyan-400/45 dark:text-cyan-200'
                : 'bg-white/92 border-slate-200 text-slate-600 hover:text-slate-900 dark:bg-[#071122]/88 dark:border-slate-700/80 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
            title="Bật/tắt đường truyền cáp trục liên lục địa"
          >
            <Network className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Backbone Mesh</span>
          </button>

          <div className="flex items-center gap-1 bg-white/92 dark:bg-[#071122]/88 backdrop-blur-md border border-slate-200 dark:border-slate-700/80 rounded-xl p-1 shadow-sm">
            <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 ml-1.5 mr-0.5 hidden sm:block" />
            {[
              { id: 'tactical', label: isLight ? 'Standard' : 'Dark NOC' },
              { id: 'satellite', label: 'Satellite' },
              { id: 'blueprint', label: 'Vector' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setMapStyle(mode.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  mapStyle === mode.id
                    ? 'bg-sky-500/15 text-sky-800 border border-sky-400/50 dark:bg-cyan-500/25 dark:text-cyan-200 dark:border-cyan-400/35'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom-Left Live Telemetry Mini-HUD */}
      {!compactHud && (
        <div className="hidden sm:flex absolute bottom-14 left-3 z-[400] items-center gap-3 px-3.5 py-2 rounded-xl bg-white/92 dark:bg-[#071122]/88 backdrop-blur-md border border-slate-200 dark:border-cyan-500/25 text-[11px] font-mono pointer-events-none shadow-md">
          <div className="flex items-center gap-1.5 text-sky-700 dark:text-cyan-300">
            <Activity className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
            <span>AVG RTT:</span>
            <strong className="text-slate-900 dark:text-white">{mapStats.avgRtt} ms</strong>
          </div>
          <span className="text-slate-300 dark:text-slate-600">|</span>
          <div className="text-emerald-600 dark:text-emerald-400">
            ONLINE: <strong>{mapStats.healthyCount}</strong>
          </div>
          <span className="text-slate-300 dark:text-slate-600">|</span>
          <div
            className={
              mapStats.anomalyCount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400'
            }
          >
            ALERTS: <strong>{mapStats.anomalyCount}</strong>
          </div>
        </div>
      )}

      {/* Map Canvas */}
      <div className={`w-full ${heightClass}`}>
        <MapContainer
          center={[20, 14]}
          zoom={initialZoom}
          minZoom={2}
          maxZoom={10}
          scrollWheelZoom={true}
          worldCopyJump={true}
          className="w-full h-full z-0"
        >
          <MapCameraController focusTarget={focusRegion} viewportKey={viewportKey} />

          {/* Graticule Lines */}
          {GRATICULE_LATITUDES.map((lat) => (
            <Polyline
              key={`lat-${lat}`}
              positions={[
                [lat, -180],
                [lat, 180],
              ]}
              interactive={false}
              pathOptions={{
                color: isLight
                  ? lat === 0
                    ? '#60a5fa'
                    : '#93c5fd'
                  : lat === 0
                  ? '#0e4a6e'
                  : '#0b223d',
                weight: lat === 0 ? 1.2 : 0.8,
                dashArray: '3 7',
              }}
            />
          ))}
          {GRATICULE_LONGITUDES.map((lng) => (
            <Polyline
              key={`lng-${lng}`}
              positions={[
                [-80, lng],
                [82, lng],
              ]}
              interactive={false}
              pathOptions={{
                color: isLight ? '#93c5fd' : '#0b223d',
                weight: 0.8,
                dashArray: '3 7',
              }}
            />
          ))}

          {/* Embedded Coastline Continents */}
          {WORLD_CONTINENT_POLYGONS.map((poly, index) => (
            <Polygon
              key={`continent-${index}`}
              positions={poly}
              interactive={false}
              pathOptions={polygonStyle}
            />
          ))}

          {/* Tile Layer */}
          {mapStyle === 'tactical' && (
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              className="noc-map-tiles-dark"
            />
          )}

          {mapStyle === 'satellite' && (
            <TileLayer
              attribution="Tiles &copy; Esri &mdash; Source: Esri, Earthstar Geographics"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              className="noc-map-tiles-satellite"
            />
          )}

          {/* Submarine Backbone Arcs */}
          {backboneArcs.map((arc) => (
            <React.Fragment key={arc.id}>
              <Polyline
                positions={arc.positions}
                interactive={false}
                pathOptions={{
                  color: arc.color,
                  weight: arc.alerting ? 4.5 : 3.5,
                  opacity: isLight ? 0.2 : 0.14,
                }}
              />
              <Polyline
                positions={arc.positions}
                interactive={false}
                className="noc-fiber-arc"
                pathOptions={{
                  color: arc.color,
                  weight: arc.alerting ? 2.1 : 1.5,
                  opacity: arc.alerting ? 0.92 : 0.72,
                  dashArray: '6 8',
                }}
              />
            </React.Fragment>
          ))}

          {/* Monitoring POP Beacons */}
          {regions.map((point) => (
            <Marker
              key={`${point.id}-${isLight ? 'l' : 'd'}`}
              position={[point.lat, point.lng]}
              icon={createRadarBeaconIcon(point, !compactHud, isLight)}
            >
              <Popup>
                <div className="min-w-[235px] text-xs space-y-2.5 py-1">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700/80 pb-2">
                    <span className="font-bold text-sky-700 dark:text-cyan-300 tracking-wide">
                      {point.providerName}
                    </span>
                    <StatusBadge status={point.status} size="xs" />
                  </div>

                  <div>
                    <div className="font-bold text-slate-900 dark:text-white text-sm">
                      {point.regionName}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {point.regionCode} • ({point.lat.toFixed(2)}°, {point.lng.toFixed(2)}°)
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-2 rounded-lg bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800">
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                        Response Time
                      </span>
                      <span className="font-mono font-bold text-sky-700 dark:text-cyan-300 text-xs">
                        {point.responseTime !== null && point.responseTime !== undefined
                          ? `${point.responseTime} ms`
                          : 'Pending'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                        Monitored Nodes
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-xs">
                        {point.servicesCount} services
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 flex items-center justify-between">
                    <span>{formatDateTime(point.lastChecked)}</span>
                    <Link
                      to={
                        point.providerId &&
                        point.providerId !== 'multi-cloud' &&
                        point.providerId !== 'unknown'
                          ? `/providers/${encodeURIComponent(point.providerId)}`
                          : '/services'
                      }
                      className="text-sky-700 hover:text-sky-600 dark:text-cyan-400 dark:hover:text-cyan-300 font-semibold"
                    >
                      Inspect &rarr;
                    </Link>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Bottom Status Legend Dock */}
      {showLegend && (
        <div className="bg-white/95 dark:bg-[#071020]/95 border-t border-slate-200 dark:border-cyan-500/15 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-slate-500 dark:text-slate-400 font-semibold text-[11px] uppercase tracking-wider">
              Telemetry Status:
            </span>
            {Object.values(STATUS_META).map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{
                    backgroundColor: item.hex,
                    boxShadow: `0 0 8px ${item.hex}`,
                  }}
                />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
          <span className="text-[11px] font-mono font-semibold text-sky-700 dark:text-cyan-300/80">
            {regions.length} Active Global POPs • {backboneArcs.length} Backbone Corridors
          </span>
        </div>
      )}
    </div>
  );
}
