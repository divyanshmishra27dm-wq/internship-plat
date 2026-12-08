import React, { useState, useEffect, useRef } from 'react';
import { X, Building2, MapPin, AlertCircle, Search, Loader2, Crosshair, ChevronRight, CheckCircle2 } from 'lucide-react';
import L from 'leaflet';
import indiaBoundary from '../assets/india_boundary_simplified.json';

// Local directory of key Indian banking hubs for instantaneous offline/fast matching
const POPULAR_INDIAN_HUBS = [
  { name: 'Bandra Kurla Complex (BKC), Mumbai', city: 'Mumbai', state: 'Maharashtra', pincode: '400051', lat: 19.0657, lng: 72.8687 },
  { name: 'Nariman Point, South Mumbai', city: 'Mumbai', state: 'Maharashtra', pincode: '400021', lat: 18.9256, lng: 72.8242 },
  { name: 'Andheri East, MIDC, Mumbai', city: 'Mumbai', state: 'Maharashtra', pincode: '400093', lat: 19.1172, lng: 72.8656 },
  { name: 'Connaught Place, Central Delhi', city: 'New Delhi', state: 'Delhi', pincode: '110001', lat: 28.6315, lng: 77.2167 },
  { name: 'Nehru Place, South Delhi', city: 'New Delhi', state: 'Delhi', pincode: '110019', lat: 28.5492, lng: 77.2526 },
  { name: 'Cyber City, DLF Phase 2, Gurugram', city: 'Gurugram', state: 'Haryana', pincode: '122002', lat: 28.4950, lng: 77.0895 },
  { name: 'MG Road Flagship, Bengaluru', city: 'Bengaluru', state: 'Karnataka', pincode: '560001', lat: 12.9756, lng: 77.6067 },
  { name: 'Koramangala 80 Feet Road, Bengaluru', city: 'Bengaluru', state: 'Karnataka', pincode: '560034', lat: 12.9352, lng: 77.6245 },
  { name: 'Whitefield ITPL Hub, Bengaluru', city: 'Bengaluru', state: 'Karnataka', pincode: '560066', lat: 12.9866, lng: 77.7381 },
  { name: 'Banjara Hills Road No. 1, Hyderabad', city: 'Hyderabad', state: 'Telangana', pincode: '500034', lat: 17.4168, lng: 78.4485 },
  { name: 'Hitec City, Madhapur, Hyderabad', city: 'Hyderabad', state: 'Telangana', pincode: '500081', lat: 17.4474, lng: 78.3762 },
  { name: 'Salt Lake Sector V, Kolkata', city: 'Kolkata', state: 'West Bengal', pincode: '700091', lat: 22.5786, lng: 88.4312 },
  { name: 'Anna Nagar West, Chennai', city: 'Chennai', state: 'Tamil Nadu', pincode: '600040', lat: 13.0850, lng: 80.2101 },
  { name: 'Hazratganj Main, Lucknow', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '226001', lat: 26.8500, lng: 80.9499 },
  { name: 'Residency Road Branch, Srinagar', city: 'Srinagar', state: 'Jammu & Kashmir', pincode: '190001', lat: 34.0725, lng: 74.8105 },
  { name: 'Bahu Plaza Complex, Jammu', city: 'Jammu', state: 'Jammu & Kashmir', pincode: '180012', lat: 32.7058, lng: 74.8732 },
  { name: 'Sector 17 Commercial Complex, Chandigarh', city: 'Chandigarh', state: 'Chandigarh', pincode: '160017', lat: 30.7398, lng: 76.7827 },
  { name: 'Ashram Road Financial Hub, Ahmedabad', city: 'Ahmedabad', state: 'Gujarat', pincode: '380009', lat: 23.0338, lng: 72.5714 },
  { name: 'Shivaji Nagar, FC Road, Pune', city: 'Pune', state: 'Maharashtra', pincode: '411005', lat: 18.5204, lng: 73.8567 },
  { name: 'MG Road, Kochi, Kerala', city: 'Kochi', state: 'Kerala', pincode: '682016', lat: 9.9723, lng: 76.2783 },
];

export default function AddCentreModal({ isOpen, onClose, onCreated }) {
  const [formData, setFormData] = useState({
    centreCode: '',
    name: '',
    branchType: 'Technical Training Centre',
    address: '',
    city: '',
    state: '',
    pincode: '',
    latitude: '',
    longitude: '',
    capacity: 25,
    contactPhone: '',
    email: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Location search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [isMapMoving, setIsMapMoving] = useState(false);

  // Leaflet Picker Map ref
  const mapContainerRef = useRef(null);
  const pickerMapInstanceRef = useRef(null);

  // Initialize picker map when modal is open
  useEffect(() => {
    if (!isOpen) {
      if (pickerMapInstanceRef.current) {
        pickerMapInstanceRef.current.remove();
        pickerMapInstanceRef.current = null;
      }
      return;
    }

    const timer = setTimeout(() => {
      if (!mapContainerRef.current) return;

      if (pickerMapInstanceRef.current) {
        pickerMapInstanceRef.current.invalidateSize();
        return;
      }

      // Default to New Delhi Connaught Place or existing coords
      const initialLat = formData.latitude ? parseFloat(formData.latitude) : 28.6315;
      const initialLng = formData.longitude ? parseFloat(formData.longitude) : 77.2167;
      const initialZoom = 15;

      const map = L.map(mapContainerRef.current, {
        center: [initialLat, initialLng],
        zoom: initialZoom,
        minZoom: 3.5,
        maxZoom: 18,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      // Pure English Esri World Street Map Tiles
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
        attribution: '&copy; Esri &mdash; English World Street Map',
        maxZoom: 19,
      }).addTo(map);

      // Official India Boundary Layer with full J&K
      if (indiaBoundary) {
        L.geoJSON(indiaBoundary, {
          style: {
            color: '#004c8f',
            weight: 1.8,
            opacity: 0.7,
            fillColor: '#004c8f',
            fillOpacity: 0.02,
          }
        }).addTo(map);
      }

      // Google Maps style Center Pointer:
      // When user drags the map, the red pointer stays at center and updates lat/lng in real-time!
      map.on('movestart', () => {
        setIsMapMoving(true);
      });

      map.on('move', () => {
        const center = map.getCenter();
        const lat = parseFloat(center.lat.toFixed(5));
        const lng = parseFloat(center.lng.toFixed(5));
        setFormData(prev => ({
          ...prev,
          latitude: lat,
          longitude: lng,
        }));
      });

      map.on('moveend', () => {
        setIsMapMoving(false);
        const center = map.getCenter();
        const lat = parseFloat(center.lat.toFixed(5));
        const lng = parseFloat(center.lng.toFixed(5));
        setFormData(prev => ({
          ...prev,
          latitude: lat,
          longitude: lng,
        }));
      });

      // Populate initial coordinates from initial center if empty
      const c = map.getCenter();
      setFormData(prev => ({
        ...prev,
        latitude: prev.latitude || parseFloat(c.lat.toFixed(5)),
        longitude: prev.longitude || parseFloat(c.lng.toFixed(5)),
      }));

      pickerMapInstanceRef.current = map;
      setTimeout(() => map.invalidateSize(), 200);
    }, 150);

    return () => clearTimeout(timer);
  }, [isOpen]);

  // Search Place handler
  const handleSearchPlace = async (query) => {
    if (!query || query.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const cleanQuery = query.trim().toLowerCase();
    setIsSearching(true);
    setSearchError('');

    // 1. Check local pre-indexed hubs first
    const localMatches = POPULAR_INDIAN_HUBS.filter(hub =>
      hub.name.toLowerCase().includes(cleanQuery) ||
      hub.city.toLowerCase().includes(cleanQuery) ||
      hub.state.toLowerCase().includes(cleanQuery)
    );

    try {
      // 2. Fetch candidates from Esri World Geocoder
      const esriUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&singleLine=${encodeURIComponent(query + ' India')}&maxLocations=5&outFields=Addr_type,Match_addr,City,Region,Postal`;
      const res = await fetch(esriUrl);
      const data = await res.json();

      let onlineResults = [];
      if (data.candidates && data.candidates.length > 0) {
        onlineResults = data.candidates.map(c => ({
          name: c.address,
          lat: parseFloat(c.location.y.toFixed(5)),
          lng: parseFloat(c.location.x.toFixed(5)),
          city: c.attributes?.City || '',
          state: c.attributes?.Region || '',
          pincode: c.attributes?.Postal || '',
        }));
      }

      const combined = [...localMatches, ...onlineResults];
      const seen = new Set();
      const unique = combined.filter(item => {
        const key = `${item.lat.toFixed(3)},${item.lng.toFixed(3)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      setSearchResults(unique.slice(0, 6));
      if (unique.length === 0) {
        setSearchError('No matching places found. Drag the map directly to pinpoint location.');
      }
    } catch (err) {
      console.warn('Geocoding fallback triggered:', err);
      setSearchResults(localMatches.slice(0, 5));
      if (localMatches.length === 0) {
        setSearchError('Drag the map directly to pinpoint location.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  // When user selects a place from search dropdown
  const handleSelectPlace = (place) => {
    setFormData(prev => ({
      ...prev,
      latitude: place.lat,
      longitude: place.lng,
      city: prev.city || place.city || '',
      state: prev.state || place.state || '',
      pincode: prev.pincode || place.pincode || '',
      address: prev.address || place.name.split(',').slice(0, 2).join(',').trim(),
      name: prev.name || (prev.name ? prev.name : `TVS Training Centre - ${place.name.split(',')[0]}`),
    }));

    setSearchQuery(place.name.split(',')[0]);
    setSearchResults([]);

    if (pickerMapInstanceRef.current) {
      pickerMapInstanceRef.current.flyTo([place.lat, place.lng], 16, { duration: 1.0 });
    }
  };

  // Capture Current Browser Geolocation
  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(5));
        const lng = parseFloat(pos.coords.longitude.toFixed(5));
        setFormData(prev => ({ ...prev, latitude: lat, longitude: lng }));
        if (pickerMapInstanceRef.current) {
          pickerMapInstanceRef.current.flyTo([lat, lng], 16, { duration: 1.0 });
        }
      },
      (err) => {
        alert('Could not detect location: ' + err.message);
      },
      { timeout: 8000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.latitude || !formData.longitude) {
      setError('Please drag the map to capture exact latitude and longitude.');
      return;
    }
    try {
      setLoading(true);
      setError('');
      await onCreated({
        ...formData,
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create centre');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-hdfc-blue to-hdfc-darkBlue text-white p-4 px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-white" />
            <div>
              <h3 className="font-bold text-sm">Add New TVS Training Centre</h3>
              <p className="text-[11px] text-blue-100">Drag map to position center pointer &bull; Auto-captures coordinates</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* SECTION: GOOGLE MAPS STYLE CENTER-PIN LOCATION PICKER */}
          <div className="bg-gradient-to-br from-blue-50/70 via-slate-50 to-blue-50/40 border border-blue-200 rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-hdfc-blue text-white rounded-lg">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-800">Pinpoint Location on Map</h4>
                  <p className="text-[11px] text-slate-500">
                    Drag the map to position the red pointer over the training centre location
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleUseCurrentLocation}
                className="px-2.5 py-1 bg-white hover:bg-blue-50 text-hdfc-blue border border-blue-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors shadow-2xs"
              >
                <Crosshair className="w-3.5 h-3.5 text-hdfc-blue" />
                My Location
              </button>
            </div>

            {/* Place Search Bar */}
            <div className="relative">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search place, landmark, city (e.g. 'BKC Mumbai', 'Connaught Place', 'Nehru Place')..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      handleSearchPlace(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSearchPlace(searchQuery);
                      }
                    }}
                    className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue shadow-2xs"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSearchResults([]);
                      }}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleSearchPlace(searchQuery)}
                  disabled={isSearching}
                  className="px-3.5 py-2 bg-hdfc-blue text-white rounded-xl text-xs font-semibold hover:bg-hdfc-darkBlue transition-colors shadow-2xs flex items-center gap-1.5 shrink-0"
                >
                  {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>Search</span>
                </button>
              </div>

              {/* Suggestions Dropdown */}
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {searchResults.map((res, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleSelectPlace(res)}
                      className="p-2.5 px-3 hover:bg-blue-50/80 cursor-pointer flex items-center justify-between text-xs transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-hdfc-blue shrink-0" />
                        <div>
                          <div className="font-semibold text-slate-800">{res.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {res.city ? `${res.city}, ` : ''}{res.state} &bull; {res.lat.toFixed(4)}°N, {res.lng.toFixed(4)}°E
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  ))}
                </div>
              )}

              {searchError && (
                <p className="text-[11px] text-amber-600 mt-1 pl-1">{searchError}</p>
              )}
            </div>

            {/* Embedded Interactive Picker Map with Google Maps Style Fixed Center Pin */}
            <div className="relative rounded-xl overflow-hidden border border-slate-200 shadow-inner bg-slate-100 h-60">
              <div ref={mapContainerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

              {/* GOOGLE MAPS STYLE FIXED CENTER POINTER */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full pointer-events-none z-[600] flex flex-col items-center">
                {/* Floating Red Pin with Lift Animation while map is dragged */}
                <div
                  className={`transition-transform duration-150 ease-out ${
                    isMapMoving ? '-translate-y-2 scale-110' : 'translate-y-0 scale-100'
                  }`}
                >
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      backgroundColor: '#ed1c24',
                      border: '2.5px solid #ffffff',
                      borderRadius: '50% 50% 50% 0',
                      transform: 'rotate(-45deg)',
                      boxShadow: '0 8px 18px rgba(0,0,0,0.38)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: '9px',
                        height: '9px',
                        background: '#ffffff',
                        borderRadius: '50%',
                        transform: 'rotate(45deg)',
                      }}
                    ></div>
                  </div>
                </div>

                {/* Ground Shadow Dot */}
                <div
                  className={`w-2.5 h-1 bg-black/40 rounded-full transition-all duration-150 ${
                    isMapMoving ? 'scale-50 opacity-30 blur-[0.5px]' : 'scale-100 opacity-80'
                  }`}
                ></div>
              </div>

              {/* Floating Instructions */}
              <div className="absolute top-2.5 left-2.5 z-[500] bg-white/95 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-slate-200/90 shadow-xs text-[10px] font-semibold text-slate-700 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${isMapMoving ? 'bg-amber-500 animate-ping' : 'bg-emerald-500'}`}></span>
                <span>{isMapMoving ? 'Tracking coordinates...' : 'Drag map to align pointer with location'}</span>
              </div>

              {/* Live Coordinates Badge */}
              <div className="absolute bottom-2.5 right-2.5 z-[500] bg-slate-900/95 backdrop-blur-xs text-white px-3 py-1.5 rounded-lg shadow-md text-[11px] font-mono flex items-center gap-1.5 border border-slate-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {formData.latitude ? Number(formData.latitude).toFixed(5) : '0.00000'}°N, {formData.longitude ? Number(formData.longitude).toFixed(5) : '0.00000'}°E
                </span>
              </div>
            </div>

            {/* Exact Captured Coordinates Fields (Auto-updated as map drags) */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Captured Latitude (°N) *
                </label>
                <input
                  type="number"
                  step="0.00001"
                  required
                  placeholder="e.g. 28.6315"
                  value={formData.latitude}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData(prev => ({ ...prev, latitude: val }));
                    if (val && formData.longitude && !isNaN(val) && pickerMapInstanceRef.current) {
                      pickerMapInstanceRef.current.panTo([parseFloat(val), parseFloat(formData.longitude)]);
                    }
                  }}
                  className="w-full px-3 py-1.5 text-xs font-mono font-semibold bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Captured Longitude (°E) *
                </label>
                <input
                  type="number"
                  step="0.00001"
                  required
                  placeholder="e.g. 77.2167"
                  value={formData.longitude}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData(prev => ({ ...prev, longitude: val }));
                    if (val && formData.latitude && !isNaN(val) && pickerMapInstanceRef.current) {
                      pickerMapInstanceRef.current.panTo([parseFloat(formData.latitude), parseFloat(val)]);
                    }
                  }}
                  className="w-full px-3 py-1.5 text-xs font-mono font-semibold bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
                />
              </div>
            </div>
          </div>

          {/* SECTION: BRANCH DETAILS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Training Centre Code *</label>
              <input
                type="text"
                required
                placeholder="e.g. TVS-MAA-002"
                value={formData.centreCode}
                onChange={(e) => setFormData({ ...formData, centreCode: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Training Centre Type *</label>
              <select
                value={formData.branchType}
                onChange={(e) => setFormData({ ...formData, branchType: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-tvs-blue/30 focus:border-tvs-blue"
              >
                <option value="Technical Training Centre">Technical Training Centre</option>
                <option value="Dealership Training Hub">Dealership Training Hub</option>
                <option value="Regional Skill Academy">Regional Skill Academy</option>
                <option value="Service & Diagnostics Lab">Service &amp; Diagnostics Lab</option>
                <option value="Manufacturing Excellence Centre">Manufacturing Excellence Centre</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Training Centre Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. TVS Technical Academy - Hosur"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address *</label>
            <textarea
              required
              rows={2}
              placeholder="Street address, landmark, building name"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
              <input
                type="text"
                required
                placeholder="New Delhi"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
              <input
                type="text"
                required
                placeholder="Delhi"
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode *</label>
              <input
                type="text"
                required
                placeholder="110019"
                value={formData.pincode}
                onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Max Intern Capacity</label>
              <input
                type="number"
                min="5"
                max="100"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: parseInt(e.target.value) || 25 })}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
              <input
                type="text"
                placeholder="+91 11 2642 9900"
                value={formData.contactPhone}
                onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-hdfc-blue/30 focus:border-hdfc-blue"
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-hdfc-blue text-white rounded-xl text-xs font-semibold hover:bg-hdfc-darkBlue transition-colors shadow-xs disabled:opacity-50 flex items-center gap-1.5"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              <span>{loading ? 'Saving Centre...' : 'Add Centre'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}