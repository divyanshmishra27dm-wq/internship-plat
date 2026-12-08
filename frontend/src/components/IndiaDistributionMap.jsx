import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import indiaStates from '../assets/india_states.json';
import { Users, Building2, CalendarCheck, MapPin, RotateCcw } from 'lucide-react';

const STATE_CENTROIDS = {
  'Jammu & Kashmir': [33.7782, 76.5762],
  'Himachal Pradesh': [31.1048, 77.1734],
  'Punjab': [31.1471, 75.3412],
  'Chandigarh': [30.7333, 76.7794],
  'Uttarakhand': [30.0668, 79.0193],
  'Haryana': [29.0588, 76.0856],
  'Delhi': [28.6448, 77.2167],
  'Rajasthan': [27.0238, 74.2179],
  'Uttar Pradesh': [26.8467, 80.9462],
  'Bihar': [25.0961, 85.3131],
  'Sikkim': [27.5330, 88.5122],
  'Arunachal Pradesh': [28.2180, 94.7278],
  'Assam': [26.2006, 92.9376],
  'West Bengal': [22.9868, 87.8550],
  'Jharkhand': [23.6102, 85.2799],
  'Odisha': [20.9517, 85.0985],
  'Chhattisgarh': [21.2787, 81.8661],
  'Madhya Pradesh': [22.9734, 78.6569],
  'Gujarat': [22.2587, 71.1924],
  'Maharashtra': [19.7515, 75.7139],
  'Telangana': [18.1124, 79.0193],
  'Andhra Pradesh': [15.9129, 79.7400],
  'Goa': [15.2993, 74.1240],
  'Karnataka': [15.3173, 75.7139],
  'Kerala': [10.8505, 76.2711],
  'Tamil Nadu': [11.1271, 78.6569],
};

const STATE_NAME_ALIASES = {
  Orissa: 'Odisha',
  Uttaranchal: 'Uttarakhand',
  'Jammu and Kashmir': 'Jammu & Kashmir',
};

const normalizeStateName = (raw) => STATE_NAME_ALIASES[raw] || raw;

const INDIA_BOUNDS = [[7.0, 68.0], [35.5, 97.5]];

const getIntensityColor = (count) => {
  if (!count || count <= 0) return { bg: '#CBD5E1', border: '#64748B', text: '#475569', fill: '#F1F5F9', fillOpacity: 0.45 };
  if (count === 1) return { bg: '#2563EB', border: '#1E40AF', text: '#FFFFFF', fill: '#3B82F6', fillOpacity: 0.62 };
  if (count === 2) return { bg: '#0F766E', border: '#115E59', text: '#FFFFFF', fill: '#14B8A6', fillOpacity: 0.68 };
  return { bg: '#E31E24', border: '#991B1B', text: '#FFFFFF', fill: '#EF4444', fillOpacity: 0.72 };
};

export default function IndiaDistributionMap({ stateDistribution = [] }) {
  const [metric, setMetric] = useState('trainers'); // 'trainers' | 'centres' | 'bookings'
  const [selectedState, setSelectedState] = useState(null);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const getMetricValue = (item) => {
    if (!item) return 0;
    if (metric === 'trainers') return item.trainersCount || 0;
    if (metric === 'centres') return item.centresCount || 0;
    return item.bookingsCount || 0;
  };

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [21.5, 79.0],
      zoom: 4,
      minZoom: 3.5,
      maxZoom: 12,
      zoomControl: true,
      touchZoom: true,
      doubleClickZoom: true,
      scrollWheelZoom: true,
      dragging: true,
    });

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri',
      maxZoom: 18,
    }).addTo(map);

    map.fitBounds(INDIA_BOUNDS, { padding: [12, 12] });
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const distByState = {};
    stateDistribution.forEach((s) => {
      distByState[s.state] = s;
    });

    // 1. Render all Indian state polygons with borders and choropleth fill
    if (indiaStates) {
      const geoLayer = L.geoJSON(indiaStates, {
        style: (feature) => {
          const stateName = normalizeStateName(feature.properties?.NAME_1);
          const item = distByState[stateName];
          const count = getMetricValue(item);
          const colors = getIntensityColor(count);
          const isSelected = selectedState?.state === stateName;

          return {
            color: isSelected ? '#0F172A' : '#334155',
            weight: isSelected ? 2.5 : 1.1,
            opacity: isSelected ? 1 : 0.75,
            fillColor: colors.fill,
            fillOpacity: isSelected ? Math.min(colors.fillOpacity + 0.15, 0.9) : colors.fillOpacity,
          };
        },
        onEachFeature: (feature, layer) => {
          const stateName = normalizeStateName(feature.properties?.NAME_1);
          const item = distByState[stateName] || {
            state: stateName,
            trainersCount: 0,
            centresCount: 0,
            bookingsCount: 0,
            trainers: [],
            centres: [],
          };

          const popupHtml = `
            <div style="font-family:Inter,sans-serif;min-width:160px;">
              <div style="font-weight:800;font-size:12px;color:#0f172a;margin-bottom:4px;">${stateName}</div>
              <div style="font-size:11px;color:#334155;">Trainers: <b>${item.trainersCount}</b></div>
              <div style="font-size:11px;color:#334155;">Centres: <b>${item.centresCount}</b></div>
              <div style="font-size:11px;color:#334155;">Sessions: <b>${item.bookingsCount}</b></div>
            </div>
          `;
          layer.bindPopup(popupHtml);

          layer.on({
            mouseover: (e) => {
              e.target.setStyle({ weight: 2.2, color: '#0F172A' });
            },
            mouseout: (e) => {
              geoLayer.resetStyle(e.target);
            },
            click: () => {
              setSelectedState(item);
            },
          });
        },
      });
      geoLayer.addTo(group);
    }

    // 2. Render centered numeric badges on active states
    Object.entries(STATE_CENTROIDS).forEach(([stateName, coords]) => {
      const item = distByState[stateName];
      const count = getMetricValue(item);
      if (count <= 0) return;

      const colors = getIntensityColor(count);

      const badgeIcon = L.divIcon({
        className: 'custom-hdfc-pin',
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
            <div style="
              min-width:24px;height:24px;padding:0 5px;border-radius:9999px;
              background:${colors.bg};border:2px solid #ffffff;color:${colors.text};
              font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;
              box-shadow:0 3px 8px rgba(15,23,42,0.35);
            ">${count}</div>
            <div style="
              margin-top:1px;padding:0px 4px;border-radius:4px;
              background:rgba(255,255,255,0.92);color:#0f172a;
              font-weight:700;font-size:8px;white-space:nowrap;
              border:1px solid rgba(148,163,184,0.35);
            ">${stateName}</div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker(coords, { icon: badgeIcon });
      marker.on('click', () => setSelectedState(item));
      marker.addTo(group);
    });
  }, [stateDistribution, metric, selectedState]);

  const activeStateDetail =
    selectedState ||
    stateDistribution.find((s) => getMetricValue(s) > 0) ||
    null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Header & Metric Toggle */}
      <div className="p-3.5 sm:p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
        <div>
          <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-tvs-red shrink-0" />
            India State-Wise Distribution Map
          </h2>
          <p className="text-[11px] text-slate-500">
            States are outlined and filled by density with exact counts centered. Tap any state for details.
          </p>
        </div>

        <div className="flex items-center bg-slate-200/70 p-1 rounded-xl shrink-0 self-start sm:self-auto">
          {[
            { id: 'trainers', label: 'Trainers', icon: Users },
            { id: 'centres', label: 'Centres', icon: Building2 },
            { id: 'bookings', label: 'Sessions', icon: CalendarCheck },
          ].map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition-all ${
                  metric === m.id
                    ? 'bg-white text-tvs-blue shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Map + State Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 relative h-[330px] sm:h-[460px] w-full">
          <div ref={mapContainerRef} className="w-full h-full z-10" />

          {/* Reset India Bounds Button */}
          <button
            type="button"
            onClick={() => mapRef.current?.fitBounds(INDIA_BOUNDS, { padding: [12, 12] })}
            className="absolute top-3 right-3 z-20 px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-white border border-slate-200 shadow-sm text-[11px] font-bold text-slate-700 flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> Reset View
          </button>

          {/* Color Legend */}
          <div className="absolute bottom-3 left-3 z-20 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm flex items-center gap-2.5 text-[10px] font-bold text-slate-700">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E2E8F0] border border-slate-400 inline-block" /> 0
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6] inline-block" /> 1
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6] inline-block" /> 2
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] inline-block" /> 3+
            </span>
          </div>
        </div>

        {/* Right / Bottom State Breakdown */}
        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 p-4 bg-slate-50/40 flex flex-col lg:max-h-[460px] lg:overflow-y-auto">
          {activeStateDetail ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">{activeStateDetail.state}</h3>
                <span className="px-2 py-0.5 rounded-full bg-tvs-blue text-white text-[10px] font-extrabold capitalize">
                  {getMetricValue(activeStateDetail)} {metric}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-xl bg-white border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Trainers</div>
                  <div className="text-sm font-extrabold text-tvs-blue">{activeStateDetail.trainersCount}</div>
                </div>
                <div className="p-2 rounded-xl bg-white border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Centres</div>
                  <div className="text-sm font-extrabold text-tvs-red">{activeStateDetail.centresCount}</div>
                </div>
                <div className="p-2 rounded-xl bg-white border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Sessions</div>
                  <div className="text-sm font-extrabold text-emerald-700">{activeStateDetail.bookingsCount}</div>
                </div>
              </div>

              {activeStateDetail.trainers?.length > 0 && (
                <div>
                  <div className="text-[10px] font-extrabold text-slate-500 uppercase mb-1.5">
                    Trainers in {activeStateDetail.state}
                  </div>
                  <div className="space-y-1.5">
                    {activeStateDetail.trainers.map((t) => (
                      <div key={t.id} className="p-2 rounded-xl bg-white border border-slate-200 text-xs">
                        <div className="font-bold text-slate-900">{t.name}</div>
                        <div className="text-[10px] text-slate-500">{t.department} &bull; {t.employeeCode}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeStateDetail.centres?.length > 0 && (
                <div>
                  <div className="text-[10px] font-extrabold text-slate-500 uppercase mb-1.5">
                    Training Centres in {activeStateDetail.state}
                  </div>
                  <div className="space-y-1.5">
                    {activeStateDetail.centres.map((c) => (
                      <div key={c.id} className="p-2 rounded-xl bg-white border border-slate-200 text-xs">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-[10px] text-slate-500">{c.city} &bull; {c.centreCode}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-400">
              Select a state on the map to view breakdown.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
