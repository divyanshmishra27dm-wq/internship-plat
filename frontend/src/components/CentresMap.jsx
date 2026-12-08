import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, Navigation, Building2, Phone, Users, ExternalLink, Search, Globe, ShieldCheck, Maximize2, RotateCcw, X } from 'lucide-react';
import indiaBoundary from '../assets/india_boundary_simplified.json';

// Custom TVS Training Centre SVG Marker Icon
const createCustomIcon = (isSelected) => {
  const color = isSelected ? '#E31E24' : '#18448C';
  const size = isSelected ? 36 : 26;
  const pulseHtml = isSelected
    ? `<div style="
        position: absolute;
        inset: -6px;
        border-radius: 50%;
        background: rgba(237, 28, 36, 0.45);
        animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;
      "></div>`
    : '';

  const svgHtml = `
    <div style="position: relative; width: ${size}px; height: ${size}px;">
      ${pulseHtml}
      <div style="
        width: ${size}px;
        height: ${size}px;
        background-color: ${color};
        border: 2px solid #ffffff;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        box-shadow: 0 4px 12px rgba(0,0,0,0.35);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.2s ease;
      ">
        <div style="
          width: 8px;
          height: 8px;
          background: #ffffff;
          border-radius: 50%;
          transform: rotate(45deg);
        "></div>
      </div>
    </div>
  `;

  return L.divIcon({
    className: 'custom-hdfc-pin',
    html: svgHtml,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
};

export default function CentresMap({ centres = [], onSelectCentre, selectedCentreId }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});
  const boundaryLayerRef = useRef(null);
  const tileLayerRef = useRef(null);

  const [activeCentre, setActiveCentre] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [mapStyle, setMapStyle] = useState('ESRI_ENGLISH'); // 'ESRI_ENGLISH' | 'LIGHT_CANVAS'
  const [mobileTab, setMobileTab] = useState('MAP'); // 'MAP' | 'LIST' on mobile screens

  // Fit all markers within view
  const fitAllBranches = () => {
    if (!mapInstanceRef.current) return;
    const markers = Object.values(markersRef.current);
    if (markers.length > 0) {
      const group = L.featureGroup(markers);
      mapInstanceRef.current.fitBounds(group.getBounds().pad(0.12), { animate: true });
    } else {
      mapInstanceRef.current.setView([21.5, 78.9629], 5, { animate: true });
    }
  };

  // Filtered list
  const filteredCentres = centres.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.centreCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.state.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'ALL' || c.branchType === filterType;
    return matchesSearch && matchesType;
  });

  // Select branch, turn pin red, and bring dead center into view with zoom animation
  const selectAndCenterBranch = (centre) => {
    if (!centre) return;
    const lat = parseFloat(centre.latitude);
    const lng = parseFloat(centre.longitude);
    if (isNaN(lat) || isNaN(lng)) return;

    setActiveCentre(centre);
    if (onSelectCentre) onSelectCentre(centre);

    // Update marker icons: selected becomes red with z-index, others blue
    if (markersRef.current) {
      Object.entries(markersRef.current).forEach(([id, marker]) => {
        const isSelected = id === centre._id;
        marker.setIcon(createCustomIcon(isSelected));
        marker.setZIndexOffset(isSelected ? 1000 : 0);
      });
    }

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 15, {
        animate: true,
        duration: 1.2,
      });
    }
  };

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Initialize Map if not already created
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [21.5, 78.9629], // Centered across the full span of India (North to South)
        zoom: 4.8,
        minZoom: 3.5,
        maxZoom: 18,
        zoomControl: true,
        scrollWheelZoom: true,
        dragging: true,
        touchZoom: true,
        doubleClickZoom: true,
        boxZoom: true,
        keyboard: true,
      });

      // Pure English Esri World Street Map Tiles (Zero API key needed, 100% English labels)
      tileLayerRef.current = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: '&copy; Esri &mdash; English World Street Map',
        maxZoom: 19,
      }).addTo(map);

      // Official India Boundary Layer with Complete Jammu & Kashmir & Ladakh (Survey of India compliant)
      if (indiaBoundary) {
        boundaryLayerRef.current = L.geoJSON(indiaBoundary, {
          style: {
            color: '#004c8f', // HDFC Royal Blue
            weight: 2.2,
            opacity: 0.85,
            fillColor: '#004c8f',
            fillOpacity: 0.02,
          }
        }).addTo(map);
      }

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Invalidate size to ensure container dimensions are properly computed
    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    // Clear existing markers
    Object.values(markersRef.current).forEach(marker => marker.remove());
    markersRef.current = {};

    // Add markers for all centres
    centres.forEach(centre => {
      if (!centre.latitude || !centre.longitude) return;

      const isSelected = selectedCentreId === centre._id || (activeCentre && activeCentre._id === centre._id);
      const marker = L.marker([centre.latitude, centre.longitude], {
        icon: createCustomIcon(isSelected),
      }).addTo(map);

      marker.on('click', () => {
        selectAndCenterBranch(centre);
      });

      markersRef.current[centre._id] = marker;
    });

    // If a centre is selected, pan to it, otherwise fit all branches if first load
    if (selectedCentreId && markersRef.current[selectedCentreId]) {
      const selectedCentre = centres.find(c => c._id === selectedCentreId);
      if (selectedCentre) {
        selectAndCenterBranch(selectedCentre);
      }
    } else if (centres.length > 0 && !activeCentre) {
      // Automatically frame all branches across India
      const markers = Object.values(markersRef.current);
      if (markers.length > 0) {
        const group = L.featureGroup(markers);
        map.fitBounds(group.getBounds().pad(0.12));
      }
    }
  }, [centres, selectedCentreId]);

  // Switch Map Tiles (English street map or light canvas)
  const handleChangeMapStyle = (newStyle) => {
    setMapStyle(newStyle);
    if (!mapInstanceRef.current) return;
    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }
    const url = newStyle === 'ESRI_ENGLISH'
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
      : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';

    tileLayerRef.current = L.tileLayer(url, {
      attribution: '&copy; Esri &mdash; English GIS Map',
      maxZoom: 19,
    }).addTo(mapInstanceRef.current);
  };

  const handleCentreCardClick = (centre) => {
    setMobileTab('MAP');
    selectAndCenterBranch(centre);
    setTimeout(() => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    }, 150);
  };

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-3 lg:gap-4 h-full min-h-[420px] bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Mobile-Only Segmented View Switcher */}
      <div className="lg:hidden flex items-center p-1 bg-slate-100 rounded-lg mx-3 mt-3 border border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileTab('MAP');
            setTimeout(() => {
              if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
            }, 100);
          }}
          className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1.5 ${mobileTab === 'MAP'
              ? 'bg-white text-hdfc-blue shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
            }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>Interactive Map</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('LIST')}
          className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1.5 ${mobileTab === 'LIST'
              ? 'bg-white text-hdfc-blue shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
            }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Centres ({filteredCentres.length})</span>
        </button>
      </div>

      {/* Side list of branches (Desktop: always visible, Mobile: shown on 'LIST' tab) */}
      <div className={`lg:col-span-4 flex-col h-full min-h-0 border-r border-slate-200 bg-slate-50/50 ${mobileTab === 'LIST' ? 'flex flex-1' : 'hidden lg:flex'
        }`}>
        <div className="p-3 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-blue-50 text-hdfc-blue rounded-lg">
                <MapPin className="w-4 h-4 text-hdfc-blue" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-xs">TVS Training Centres</h3>
                <p className="text-[10px] text-slate-500">{centres.length} Geo-Mapped Training Centres</p>
              </div>
            </div>
            <span className="text-[9px] bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded-full border border-emerald-200">
              India Scope
            </span>
          </div>

          {/* Search bar */}
          <div className="relative mb-1.5">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder="Search training centre, code, city..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
            />
          </div>

          {/* Training centre type filter */}
          <div className="flex gap-1 overflow-x-auto pb-0.5 text-xs no-scrollbar">
            {[
              'ALL',
              'Technical Training Centre',
              'Dealership Training Hub',
              'Regional Skill Academy',
              'Service & Diagnostics Lab',
              'Manufacturing Excellence Centre',
            ].map(type => (
              <button
                key={type}
                onClick={() => setFilterType(type)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium whitespace-nowrap transition-colors ${filterType === type
                    ? 'bg-hdfc-blue text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                {type === 'ALL' ? 'All Types' : type}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto min-h-0 p-3 space-y-2 overscroll-contain">
          {filteredCentres.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              No matching TVS Training Centres found.
            </div>
          ) : (
            filteredCentres.map(c => {
              const isSelected = (activeCentre && activeCentre._id === c._id) || selectedCentreId === c._id;
              return (
                <div
                  key={c._id}
                  onClick={() => handleCentreCardClick(c)}
                  className={`p-3 rounded-lg border text-left cursor-pointer transition-all active:scale-[0.99] ${isSelected
                      ? 'bg-blue-50/70 border-hdfc-blue shadow-sm ring-1 ring-hdfc-blue/30'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                          {c.centreCode}
                        </span>
                        <span className="text-[11px] font-medium text-hdfc-blue">
                          {c.city}, {c.state}
                        </span>
                      </div>
                      <h4 className="font-semibold text-xs text-slate-800 mt-1">
                        {c.name}
                      </h4>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Cap: {c.capacity}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 line-clamp-1 mt-1">
                    {c.address}
                  </p>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-500">
                    <span className="flex items-center gap-1 font-mono">
                      <Navigation className="w-3 h-3 text-slate-400" />
                      {c.latitude?.toFixed(4)}°N, {c.longitude?.toFixed(4)}°E
                    </span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCentreCardClick(c);
                      }}
                      className="text-hdfc-blue font-semibold flex items-center gap-0.5 hover:underline py-0.5 px-1 rounded hover:bg-blue-50"
                    >
                      Locate on Map <ExternalLink className="w-2.5 h-2.5" />
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Interactive Map View (Desktop: 8 cols, Mobile: shown on 'MAP' tab) */}
      <div className={`lg:col-span-8 relative flex-col h-full min-h-0 bg-slate-100 ${mobileTab === 'MAP' ? 'flex flex-1' : 'hidden lg:flex'
        }`}>
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Current Active Centre Card overlay */}
        {activeCentre && (
          <div className="absolute bottom-3 left-2.5 right-2.5 sm:bottom-4 sm:left-4 sm:right-4 z-[500] bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-xl rounded-xl p-3 sm:p-3.5 pr-8 sm:pr-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150">
            {/* Small Cross Button to Hide Box */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveCentre(null);
                if (onSelectCentre) onSelectCentre(null);
                if (markersRef.current) {
                  Object.values(markersRef.current).forEach(marker => {
                    marker.setIcon(createCustomIcon(false));
                    marker.setZIndexOffset(0);
                  });
                }
              }}
              title="Close branch details"
              aria-label="Close"
              className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 active:bg-slate-200 rounded-lg transition-colors z-10"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
              <div className="p-2 sm:p-2.5 bg-blue-50 text-hdfc-blue rounded-xl shrink-0">
                <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-hdfc-blue" />
              </div>
              <div className="min-w-0 pr-1">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="text-[10px] sm:text-[11px] font-bold text-hdfc-blue bg-blue-50 px-1.5 sm:px-2 py-0.5 rounded">
                    {activeCentre.centreCode}
                  </span>
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-600">
                    {activeCentre.branchType}
                  </span>
                </div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 mt-0.5 truncate">{activeCentre.name}</h4>
                <p className="text-[10px] sm:text-xs text-slate-500 truncate">{activeCentre.address}, {activeCentre.city}</p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-1 sm:pt-0 border-t sm:border-0 border-slate-100">
              <div className="text-left sm:text-right text-[10px] sm:text-xs pr-1">
                <div className="font-mono text-slate-700 font-medium">{activeCentre.latitude?.toFixed(4)}°N, {activeCentre.longitude?.toFixed(4)}°E</div>
                <div className="text-[10px] text-slate-400">Cap: {activeCentre.capacity} Interns</div>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${activeCentre.latitude},${activeCentre.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 bg-hdfc-blue text-white rounded-lg text-xs font-semibold flex items-center gap-1 hover:bg-hdfc-darkBlue transition-colors shadow-xs"
              >
                <span>Navigate</span> <Navigation className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
