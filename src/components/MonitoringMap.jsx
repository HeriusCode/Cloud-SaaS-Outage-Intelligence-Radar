import React, { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Polygon,
  Polyline,
  Popup,
  useMap,
} from 'react-leaflet';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';
import { getStatusMeta, STATUS_META } from '../utils/statusHelper.js';
import { formatDateTime } from '../utils/formatDate.js';
import {
  GRATICULE_LATITUDES,
  GRATICULE_LONGITUDES,
  WORLD_CONTINENT_POLYGONS,
} from '../utils/worldContinents.js';

function MapAutoResize() {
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
  return null;
}

export default function MonitoringMap({
  regions = [],
  heightClass = 'h-[360px]',
  showLegend = true,
  initialZoom = 2,
}) {
  return (
    <div className="relative rounded-xl overflow-hidden border border-noc-border bg-noc-bg">
      <div className={`w-full ${heightClass}`}>
        <MapContainer
          center={[22, 12]}
          zoom={initialZoom}
          minZoom={2}
          maxZoom={10}
          scrollWheelZoom={true}
          worldCopyJump={true}
          className="w-full h-full z-0"
        >
          <MapAutoResize />

          {/* Lưới kinh/vĩ tuyến và đường viền lục địa vector nội bộ (luôn hiển thị kể cả khi offline) */}
          {GRATICULE_LATITUDES.map((lat) => (
            <Polyline
              key={`lat-${lat}`}
              positions={[
                [lat, -180],
                [lat, 180],
              ]}
              interactive={false}
              pathOptions={{
                color: lat === 0 ? '#1e3a5f' : '#13233d',
                weight: lat === 0 ? 1.2 : 0.8,
                dashArray: '4 6',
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
                color: '#13233d',
                weight: 0.8,
                dashArray: '4 6',
              }}
            />
          ))}
          {WORLD_CONTINENT_POLYGONS.map((poly, index) => (
            <Polygon
              key={`continent-${index}`}
              positions={poly}
              interactive={false}
              pathOptions={{
                color: '#1e4268',
                weight: 1,
                fillColor: '#12243d',
                fillOpacity: 0.85,
              }}
            />
          ))}

          {/* Lớp bản đồ chi tiết OpenStreetMap khi có kết nối Internet */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            className="noc-map-tiles"
          />

          {regions.map((point) => {
            const meta = getStatusMeta(point.status);
            const isAlert = point.status === 'outage' || point.status === 'degraded';

            return (
              <React.Fragment key={point.id}>
                {isAlert && (
                  <CircleMarker
                    center={[point.lat, point.lng]}
                    radius={15}
                    pathOptions={{
                      color: meta.hex,
                      fillColor: meta.hex,
                      fillOpacity: 0.18,
                      weight: 1.2,
                    }}
                  />
                )}
                <CircleMarker
                  center={[point.lat, point.lng]}
                  radius={7}
                  pathOptions={{
                    color: '#070d19',
                    weight: 2,
                    fillColor: meta.hex,
                    fillOpacity: 0.95,
                  }}
                >
                  <Popup>
                    <div className="min-w-[220px] text-xs space-y-2 py-0.5">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-700/70 pb-1.5">
                        <span className="font-bold text-cyan-400">{point.providerName}</span>
                        {point.isDemo && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px]">
                            DEMO
                          </span>
                        )}
                      </div>

                      <div>
                        <div className="font-semibold text-slate-100 text-sm">
                          {point.regionName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          Region: {point.regionCode} ({point.lat.toFixed(2)}, {point.lng.toFixed(2)})
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-slate-400">Trạng thái:</span>
                        <StatusBadge status={point.status} size="xs" />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Response Time:</span>
                        <span className="font-mono font-semibold text-slate-100">
                          {point.responseTime !== null && point.responseTime !== undefined
                            ? `${point.responseTime} ms`
                            : 'N/A'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Số dịch vụ:</span>
                        <span className="font-mono text-slate-200">{point.servicesCount}</span>
                      </div>

                      <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-700/70 flex items-center justify-between">
                        <span>{formatDateTime(point.lastChecked)}</span>
                        <Link
                          to={`/providers/${encodeURIComponent(point.providerId)}`}
                          className="text-cyan-400 hover:underline font-medium"
                        >
                          Provider &rarr;
                        </Link>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              </React.Fragment>
            );
          })}
        </MapContainer>
      </div>

      {showLegend && (
        <div className="bg-noc-panel/95 border-t border-noc-border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-slate-400 font-medium">Chú thích trạng thái:</span>
            {Object.values(STATUS_META).map((item) => (
              <span key={item.key} className="inline-flex items-center gap-1.5 text-slate-200">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: item.hex }}
                />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Hiển thị {regions.length} điểm giám sát • Nhấn vào điểm để xem chi tiết
          </span>
        </div>
      )}
    </div>
  );
}
