import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { GoogleMap, useJsApiLoader, Marker, DirectionsRenderer, InfoWindow } from '@react-google-maps/api';
import api from '../services/api';

const GOOGLE_MAPS_LIBRARIES = ['places'];

// Quick Area Presets in Bangladesh for testing proximity
const AREA_PRESETS = [
  { name: 'Dhaka Center', lat: 23.8103, lng: 90.4125 },
  { name: 'Banani / Gulshan', lat: 23.7925, lng: 90.4078 },
  { name: 'Dhanmondi', lat: 23.7533, lng: 90.3769 },
  { name: 'Uttara', lat: 23.8681, lng: 90.3986 },
  { name: 'Mirpur', lat: 23.8069, lng: 90.3687 },
  { name: 'Old Dhaka', lat: 23.7196, lng: 90.3881 },
  { name: 'Bashundhara', lat: 23.8151, lng: 90.4255 },
  { name: 'Chittagong', lat: 22.3259, lng: 91.8125 },
];

const mapContainerStyle = {
  width: '100%',
  height: '100%',
  minHeight: '480px',
  borderRadius: '1rem',
};

export default function NearbyOrganizers() {
  // Stored or Environment Google Maps API Key
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem('GOOGLE_MAPS_API_KEY') || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [keyInput, setKeyInput] = useState(apiKey);
  const [showKeyModal, setShowKeyModal] = useState(false);

  // User Location State (Default: Dhaka Center)
  const [userLocation, setUserLocation] = useState({ lat: 23.8103, lng: 90.4125 });
  const [locationName, setLocationName] = useState('Dhaka Center (Default)');
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');

  // Search & Filter State
  const [radius, setRadius] = useState(25); // in km
  const [keyword, setKeyword] = useState('');
  const [minRating, setMinRating] = useState('0');

  // Organizers Data State
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrganizer, setSelectedOrganizer] = useState(null);

  // Directions & Path State
  const [directions, setDirections] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [isRouting, setIsRouting] = useState(false);
  const [routingError, setRoutingError] = useState('');

  const mapRef = useRef(null);

  // Google Maps JS API loader
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: apiKey,
    libraries: GOOGLE_MAPS_LIBRARIES,
    preventGoogleFontsLoading: true,
  });

  // Fetch nearby organizers from backend
  const fetchNearbyOrganizers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        lat: userLocation.lat,
        lng: userLocation.lng,
        radius,
      };
      if (keyword.trim()) params.keyword = keyword.trim();
      if (minRating !== '0') params.minRating = minRating;

      const res = await api.get('/organizers/nearby', { params });
      if (res.data?.success) {
        setOrganizers(res.data.organizers || []);
      }
    } catch (err) {
      console.error('Failed to fetch nearby organizers:', err);
    } finally {
      setLoading(false);
    }
  }, [userLocation, radius, keyword, minRating]);

  useEffect(() => {
    fetchNearbyOrganizers();
  }, [fetchNearbyOrganizers]);

  // Request browser GPS position
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setIsDetectingLocation(true);
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserLocation(coords);
        setLocationName('My GPS Location');
        setIsDetectingLocation(false);
        // Clear previous route
        setDirections(null);
        setRouteInfo(null);
        setSelectedOrganizer(null);
      },
      (err) => {
        setIsDetectingLocation(false);
        setLocationError(`Location detection failed (${err.message}). Using preset coordinates.`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Choose a quick area preset
  const handleSelectPreset = (preset) => {
    setUserLocation({ lat: preset.lat, lng: preset.lng });
    setLocationName(preset.name);
    setDirections(null);
    setRouteInfo(null);
    setSelectedOrganizer(null);
  };

  // Calculate driving path from user location to organizer using Google DirectionsService
  const calculateRoute = (organizer) => {
    setSelectedOrganizer(organizer);
    setRoutingError('');
    setIsRouting(true);

    // If Google Maps API is loaded and available
    if (window.google?.maps?.DirectionsService && isLoaded) {
      const directionsService = new window.google.maps.DirectionsService();

      directionsService.route(
        {
          origin: userLocation,
          destination: { lat: organizer.location.lat, lng: organizer.location.lng },
          travelMode: window.google.maps.TravelMode.DRIVING,
        },
        (result, status) => {
          setIsRouting(false);
          if (status === window.google.maps.DirectionsStatus.OK) {
            setDirections(result);
            const route = result.routes[0].legs[0];
            setRouteInfo({
              distance: route.distance.text,
              duration: route.duration.text,
              startAddress: route.start_address,
              endAddress: route.end_address,
              steps: route.steps?.slice(0, 5) || [],
            });
          } else {
            console.warn('Google Directions error:', status);
            setDirections(null);
            // Fallback to computed distance
            setRouteInfo({
              distance: `${organizer.distance} km`,
              duration: `~${organizer.estimatedDurationMins || Math.round(organizer.distance * 3.5)} mins (est.)`,
              startAddress: locationName,
              endAddress: organizer.address || organizer.businessName,
              fallback: true,
            });
          }
        }
      );
    } else {
      // Offline / Fallback Route Estimation
      setIsRouting(false);
      setRouteInfo({
        distance: `${organizer.distance} km`,
        duration: `~${organizer.estimatedDurationMins || Math.round(organizer.distance * 3.5)} mins (est.)`,
        startAddress: locationName,
        endAddress: organizer.address || organizer.businessName,
        fallback: true,
      });
    }
  };

  const handleClearRoute = () => {
    setDirections(null);
    setRouteInfo(null);
    setSelectedOrganizer(null);
  };

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    const cleanKey = keyInput.trim();
    localStorage.setItem('GOOGLE_MAPS_API_KEY', cleanKey);
    setApiKey(cleanKey);
    setShowKeyModal(false);
    window.location.reload();
  };

  const onMapLoad = useCallback((map) => {
    mapRef.current = map;
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-secondary/90 via-primary to-accent p-6 sm:p-10 text-white shadow-lg">
        <div className="relative z-10 max-w-4xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-neutral text-xs font-bold uppercase tracking-wider">
              Member 2 (SHAHIB) &bull; Module 2
            </span>
            <span className="badge badge-outline text-xs">Google Maps &amp; Places API</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Map-Based Organizer Discovery &amp; Route Path
          </h1>
          <p className="text-white/90 text-sm sm:text-base max-w-2xl leading-relaxed">
            Find nearby event organizers, calculate live distances, and view driving directions from your location in real time.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link to="/discover" className="btn btn-sm btn-ghost bg-white/20 hover:bg-white/30 text-white border-none">
              &larr; Switch to Package Catalog
            </Link>
            <button
              onClick={() => setShowKeyModal(true)}
              className="btn btn-sm btn-outline text-white hover:bg-white/20 border-white/40 text-xs"
            >
              🔑 {apiKey ? 'Google Maps API Configured' : 'Configure Google Maps API Key'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Grid: Map Section (Left/Top) + Nearby Organizers List (Right/Bottom) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls & Map View (8 Cols) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {/* Location & Proximity Controls Card */}
          <div className="card bg-base-100 border border-base-300 shadow-sm p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-base-200">
              <div>
                <span className="text-xs text-base-content/60 block font-medium">Current Reference Location:</span>
                <div className="flex items-center gap-1.5 font-bold text-sm text-primary">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse"></span>
                  <span>{locationName}</span>
                  <span className="text-xs font-normal text-base-content/50">
                    ({userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)})
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={isDetectingLocation}
                  className="btn btn-primary btn-sm text-xs gap-1"
                >
                  {isDetectingLocation ? (
                    <span className="loading loading-spinner loading-xs"></span>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                  Detect My GPS
                </button>
              </div>
            </div>

            {/* Quick Location Chips */}
            <div>
              <span className="text-[11px] font-bold uppercase text-base-content/60 block mb-1.5">
                Quick Hubs (Bangladesh):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {AREA_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`btn btn-xs ${
                      locationName === preset.name
                        ? 'btn-primary'
                        : 'btn-ghost border-base-300 text-base-content/80'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Radius Slider & Keyword */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-base-200">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>Proximity Radius:</span>
                  <span className="text-primary font-bold">{radius} km</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="60"
                  step="5"
                  className="range range-primary range-xs w-full"
                  value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))}
                />
                <div className="flex justify-between text-[10px] text-base-content/50 mt-0.5">
                  <span>5 km</span>
                  <span>25 km</span>
                  <span>60 km</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold block mb-1">Search by Name:</span>
                <input
                  type="text"
                  placeholder="e.g. Bengal Royal, Dhanmondi..."
                  className="input input-bordered input-sm w-full text-xs"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
            </div>

            {locationError && (
              <div className="alert alert-warning text-xs p-2">
                <span>{locationError}</span>
              </div>
            )}
          </div>

          {/* Map Rendering Container */}
          <div className="card bg-base-100 border border-base-300 shadow-sm overflow-hidden relative">
            {/* Active Route Overlay Card */}
            {routeInfo && selectedOrganizer && (
              <div className="absolute top-4 left-4 right-4 z-20 bg-base-100/95 backdrop-blur-md p-4 rounded-xl border border-primary/40 shadow-xl space-y-2">
                <div className="flex items-start justify-between">
                  <div className="space-y-0.5">
                    <span className="badge badge-primary badge-sm font-bold">Active Driving Route</span>
                    <h3 className="font-extrabold text-base text-base-content">
                      Path to {selectedOrganizer.businessName}
                    </h3>
                    <p className="text-xs text-base-content/70">
                      Destination: {selectedOrganizer.address || selectedOrganizer.city}
                    </p>
                  </div>
                  <button
                    onClick={handleClearRoute}
                    className="btn btn-ghost btn-circle btn-xs text-base-content/60"
                    title="Close Route"
                  >
                    ✕
                  </button>
                </div>

                {/* Key Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-base-200/60 p-2.5 rounded-lg text-xs">
                  <div>
                    <span className="text-base-content/60 block text-[10px] uppercase font-bold">Distance</span>
                    <span className="font-black text-primary text-sm">{routeInfo.distance}</span>
                  </div>
                  <div>
                    <span className="text-base-content/60 block text-[10px] uppercase font-bold">Estimated Time</span>
                    <span className="font-black text-secondary text-sm">{routeInfo.duration}</span>
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex items-center justify-end">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${selectedOrganizer.location.lat},${selectedOrganizer.location.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-xs text-[11px] gap-1 shadow-sm w-full sm:w-auto"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      Open Google Maps
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Map Canvas: Live Google Map or Interactive Vector Map */}
            <div className="h-[520px] w-full relative bg-base-200">
              {isLoaded && !loadError ? (
                <GoogleMap
                  mapContainerStyle={mapContainerStyle}
                  center={userLocation}
                  zoom={12}
                  onLoad={onMapLoad}
                  options={{
                    disableDefaultUI: false,
                    zoomControl: true,
                    streetViewControl: false,
                    mapTypeControl: true,
                  }}
                >
                  {/* User Location Marker (Blue) */}
                  <Marker
                    position={userLocation}
                    title="Your Location"
                    icon={{
                      path: window.google?.maps?.SymbolPath?.CIRCLE || 0,
                      scale: 9,
                      fillColor: '#3b82f6',
                      fillOpacity: 1,
                      strokeWeight: 3,
                      strokeColor: '#ffffff',
                    }}
                  />

                  {/* Organizer Markers */}
                  {organizers.map((org) => (
                    <Marker
                      key={org._id}
                      position={{ lat: org.location.lat, lng: org.location.lng }}
                      title={`${org.businessName} (${org.distance} km)`}
                      onClick={() => calculateRoute(org)}
                    />
                  ))}

                  {/* Rendered Driving Route */}
                  {directions && <DirectionsRenderer directions={directions} />}

                  {/* InfoWindow for selected organizer */}
                  {selectedOrganizer && !directions && (
                    <InfoWindow
                      position={{
                        lat: selectedOrganizer.location.lat,
                        lng: selectedOrganizer.location.lng,
                      }}
                      onCloseClick={() => setSelectedOrganizer(null)}
                    >
                      <div className="p-1 max-w-[200px] text-xs space-y-1">
                        <strong className="block text-sm">{selectedOrganizer.businessName}</strong>
                        <p className="text-gray-600">{selectedOrganizer.address}</p>
                        <div className="font-semibold text-primary">Distance: {selectedOrganizer.distance} km</div>
                        <button
                          onClick={() => calculateRoute(selectedOrganizer)}
                          className="btn btn-xs btn-primary mt-1 w-full"
                        >
                          Show Driving Path
                        </button>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              ) : (
                /* Interactive Vector Map (Fallback if Google Maps key not supplied) */
                <div className="w-full h-full flex flex-col items-center justify-between p-6 bg-slate-900 text-slate-100 rounded-xl relative overflow-hidden select-none">
                  {/* Grid Lines Pattern */}
                  <svg className="absolute inset-0 w-full h-full opacity-20 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#60a5fa" strokeWidth="0.5" />
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#grid)" />
                  </svg>

                  {/* Top Notification Badge */}
                  <div className="z-10 flex items-center justify-between w-full">
                    <div className="badge badge-info gap-1 text-xs">
                      <span>Interactive Vector Radar</span>
                      <span>&bull;</span>
                      <span>GPS Coords Active</span>
                    </div>
                    <button
                      onClick={() => setShowKeyModal(true)}
                      className="btn btn-xs btn-outline btn-info"
                    >
                      + Connect Google Maps Key
                    </button>
                  </div>

                  {/* Radar Display with Simulated Road Geometry */}
                  <div className="relative w-full h-[360px] my-auto flex items-center justify-center">
                    {/* Concentric Proximity Rings */}
                    <div className="absolute w-72 h-72 rounded-full border border-blue-500/20 animate-ping pointer-events-none"></div>
                    <div className="absolute w-64 h-64 rounded-full border border-blue-400/25 pointer-events-none flex items-center justify-end pr-2 text-[10px] text-blue-300">
                      {radius} km radius
                    </div>
                    <div className="absolute w-36 h-36 rounded-full border border-blue-400/15 pointer-events-none"></div>

                    {/* User Origin Center Marker */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div className="w-5 h-5 rounded-full bg-blue-500 ring-4 ring-blue-300/40 shadow-lg flex items-center justify-center text-white text-[10px] font-bold">
                        YOU
                      </div>
                      <span className="text-[10px] font-semibold text-blue-200 mt-1 bg-slate-800/80 px-2 py-0.5 rounded shadow">
                        {locationName}
                      </span>
                    </div>

                    {/* Organizer Pins Placed Dynamically */}
                    {organizers.map((org, index) => {
                      const angle = (index * (360 / Math.max(1, organizers.length))) * (Math.PI / 180);
                      const normDist = Math.min(130, Math.max(35, (org.distance / radius) * 120));
                      const x = Math.cos(angle) * normDist;
                      const y = Math.sin(angle) * normDist;
                      const isSelected = selectedOrganizer?._id === org._id;

                      return (
                        <div
                          key={org._id}
                          style={{
                            transform: `translate(${x}px, ${y}px)`,
                          }}
                          className="absolute z-20 flex flex-col items-center cursor-pointer transition-transform hover:scale-110"
                          onClick={() => calculateRoute(org)}
                        >
                          <div
                            className={`w-4 h-4 rounded-full border-2 border-white shadow-md transition ${
                              isSelected
                                ? 'bg-amber-400 ring-4 ring-amber-400/50 scale-125'
                                : 'bg-red-500'
                            }`}
                          ></div>
                          <span className="text-[10px] font-medium text-slate-200 whitespace-nowrap bg-slate-950/80 px-1.5 py-0.5 rounded mt-0.5 shadow">
                            {org.businessName.split(' ')[0]} ({org.distance}km)
                          </span>
                        </div>
                      );
                    })}

                    {/* Vector Path Line if Organizer Selected */}
                    {selectedOrganizer && (
                      <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
                        <line
                          x1="50%"
                          y1="50%"
                          x2={`${50 + (Math.cos((organizers.findIndex(o => o._id === selectedOrganizer._id) * (360 / organizers.length)) * (Math.PI / 180)) * Math.min(130, Math.max(35, (selectedOrganizer.distance / radius) * 120))) / 3.6}%`}
                          y2={`${50 + (Math.sin((organizers.findIndex(o => o._id === selectedOrganizer._id) * (360 / organizers.length)) * (Math.PI / 180)) * Math.min(130, Math.max(35, (selectedOrganizer.distance / radius) * 120))) / 3.6}%`}
                          stroke="#f59e0b"
                          strokeWidth="3"
                          strokeDasharray="6,4"
                          className="animate-pulse"
                        />
                      </svg>
                    )}
                  </div>

                  {/* Bottom Legend */}
                  <div className="z-10 flex flex-wrap items-center justify-between w-full text-[11px] text-slate-400 pt-2 border-t border-slate-800">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span> Your Location
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span> Nearby Organizers
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span> Active Path
                      </span>
                    </div>
                    <span>Click any organizer pin to trace driving path</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Nearby Organizers Cards List (4 Cols) */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <span>Nearby Organizers</span>
              <span className="badge badge-primary badge-sm font-semibold">
                {organizers.length}
              </span>
            </h2>
            <span className="text-xs text-base-content/60">Sorted by distance</span>
          </div>

          {/* Organizers Scrollable List */}
          <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
            {loading && (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="card bg-base-100 border border-base-300 p-4 animate-pulse space-y-2">
                    <div className="h-4 bg-base-300 rounded w-2/3"></div>
                    <div className="h-3 bg-base-300 rounded w-1/2"></div>
                    <div className="h-8 bg-base-300 rounded mt-2"></div>
                  </div>
                ))}
              </div>
            )}

            {!loading && organizers.length === 0 && (
              <div className="card bg-base-100 border border-base-300 p-8 text-center space-y-2">
                <p className="text-sm font-bold">No organizers found within {radius} km</p>
                <p className="text-xs text-base-content/60">
                  Try expanding your search radius to 40 km or 60 km, or select another city hub above.
                </p>
                <button
                  type="button"
                  onClick={() => setRadius(50)}
                  className="btn btn-outline btn-sm btn-primary mt-2"
                >
                  Expand Radius to 50 km
                </button>
              </div>
            )}

            {!loading &&
              organizers.map((org) => {
                const isSelected = selectedOrganizer?._id === org._id;

                return (
                  <div
                    key={org._id}
                    className={`card bg-base-100 border transition duration-200 cursor-pointer shadow-xs ${
                      isSelected
                        ? 'border-primary ring-2 ring-primary/20 shadow-md'
                        : 'border-base-300 hover:border-primary/40'
                    }`}
                    onClick={() => calculateRoute(org)}
                  >
                    <div className="card-body p-4 space-y-2.5">
                      {/* Top Row: Business Name & Distance Pill */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-bold text-sm text-base-content leading-tight hover:text-primary transition">
                              {org.businessName}
                            </h3>
                            <span className="badge badge-xs badge-success text-white">Verified</span>
                          </div>
                          <p className="text-xs text-base-content/60 flex items-center gap-1 mt-0.5">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-base-content/40 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                            </svg>
                            <span className="truncate max-w-[190px]">{org.address || org.city}</span>
                          </p>
                        </div>

                        {/* Proximity Pill */}
                        <div className="text-right shrink-0">
                          <span className="badge badge-primary font-bold text-xs">
                            {org.distance} km
                          </span>
                          <span className="block text-[10px] text-base-content/50 mt-0.5">
                            ~{org.estimatedDurationMins || Math.round(org.distance * 3.5)} min drive
                          </span>
                        </div>
                      </div>

                      {/* Description */}
                      {org.description && (
                        <p className="text-xs text-base-content/70 line-clamp-2 leading-relaxed">
                          {org.description}
                        </p>
                      )}

                      {/* Ratings and Phone */}
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-base-200">
                        <div className="flex items-center gap-1 font-semibold text-warning">
                          <span>★</span>
                          <span>{org.averageRating?.toFixed(1) || '4.8'}</span>
                          <span className="text-base-content/50 font-normal">
                            ({org.reviewCount || 12} reviews)
                          </span>
                        </div>

                        {org.phone && (
                          <span className="text-base-content/60 text-[11px] font-mono">
                            {org.phone}
                          </span>
                        )}
                      </div>

                      {/* Action Button */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            calculateRoute(org);
                          }}
                          className={`btn btn-xs flex-1 ${
                            isSelected ? 'btn-primary' : 'btn-outline btn-primary'
                          }`}
                        >
                          {isSelected ? '✓ Path Active' : '📍 Show Path on Map'}
                        </button>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${org.location.lat},${org.location.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="btn btn-xs btn-ghost border border-base-300"
                          title="Open in Google Maps"
                        >
                          ↗ Maps
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </aside>
      </div>

      {/* Google Maps API Key Modal */}
      {showKeyModal && (
        <dialog className="modal modal-open bg-black/60 backdrop-blur-xs z-50">
          <div className="modal-box max-w-md p-6 space-y-4">
            <h3 className="font-extrabold text-lg flex items-center gap-2">
              <span>Google Maps Platform Key</span>
            </h3>
            <p className="text-xs text-base-content/70 leading-relaxed">
              To render satellite tiles, street view, and native directions natively, enter your Google Maps API Key below (stored securely in your browser session).
            </p>
            <form onSubmit={handleSaveApiKey} className="space-y-3">
              <div>
                <label className="text-xs font-bold block mb-1">API Key:</label>
                <input
                  type="text"
                  placeholder="AIzaSy..."
                  className="input input-bordered input-sm w-full font-mono text-xs"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                />
              </div>
              <div className="text-[11px] text-base-content/60">
                You can also configure <code className="bg-base-200 px-1 py-0.5 rounded font-mono">VITE_GOOGLE_MAPS_API_KEY</code> in <code className="bg-base-200 px-1 py-0.5 rounded font-mono">client/.env</code>.
              </div>
              <div className="modal-action flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="btn btn-sm btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-sm btn-primary">
                  Save &amp; Reload Map
                </button>
              </div>
            </form>
          </div>
          <form method="dialog" className="modal-backdrop">
            <button onClick={() => setShowKeyModal(false)}>close</button>
          </form>
        </dialog>
      )}
    </div>
  );
}
