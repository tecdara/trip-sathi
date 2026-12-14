import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Compass,
  Crosshair,
  ExternalLink,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/validation';
import { INDIA_REGIONS } from '../data/indiaTerritoriesData';
import type { AdministrativeTerritory, Attraction, Destination } from '../lib/types';

export type MapLayerMode = 'standard' | 'satellite' | 'hybrid' | 'terrain';

interface MapPageProps {
  destinations: Destination[];
  territories: AdministrativeTerritory[];
  loading?: boolean;
  initialTerritorySlug?: string;
  initialAttractionId?: number | null;
  onNavigate: (path: string) => void;
  onPlanDestination: (destinationId: number) => void;
}

const LAYER_CONFIGS: Array<{
  id: MapLayerMode;
  label: string;
  subtitle: string;
  attribution: string;
  previewBg: string;
}> = [
  {
    id: 'standard',
    label: 'Standard',
    subtitle: 'OpenStreetMap streets & roads',
    attribution: '© OpenStreetMap contributors',
    previewBg: 'linear-gradient(135deg, #F4F1EA 0%, #DCE6E8 50%, #CBD5E1 100%)',
  },
  {
    id: 'satellite',
    label: 'Satellite',
    subtitle: 'Aerial Earth imagery (Esri)',
    attribution: 'Tiles © Esri — Maxar, Earthstar Geographics',
    previewBg: 'radial-gradient(circle at 30% 30%, #24473B 0%, #10263A 55%, #07111F 100%)',
  },
  {
    id: 'hybrid',
    label: 'Hybrid',
    subtitle: 'Satellite + cities & boundaries',
    attribution: 'Imagery & Reference © Esri',
    previewBg: 'linear-gradient(135deg, #0D2235 0%, #1E3D36 60%, #10263A 100%)',
  },
  {
    id: 'terrain',
    label: 'Terrain',
    subtitle: 'Elevation contours (OpenTopoMap)',
    attribution: '© OpenStreetMap, SRTM | © OpenTopoMap',
    previewBg: 'linear-gradient(135deg, #E8DFC5 0%, #C7B997 50%, #9BB397 100%)',
  },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function MapPage({
  destinations,
  territories,
  loading = false,
  initialTerritorySlug = '',
  initialAttractionId = null,
  onNavigate,
  onPlanDestination,
}: MapPageProps) {
  const mapWrapperRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayersRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [mapMode, setMapMode] = useState<MapLayerMode>('satellite');
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [territorySlug, setTerritorySlug] = useState<string>(initialTerritorySlug);
  const [query, setQuery] = useState('');
  const [showAllAttractions, setShowAllAttractions] = useState<boolean>(false);
  const [allAttractions, setAllAttractions] = useState<Attraction[]>([]);

  const [selectedSlug, setSelectedSlug] = useState<string>(destinations[0]?.slug ?? '');
  const [selectedDetail, setSelectedDetail] = useState<Destination | null>(null);
  const [focusedAttraction, setFocusedAttraction] = useState<Attraction | null>(null);

  const [zoomLevel, setZoomLevel] = useState<number>(5);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [tileError, setTileError] = useState<boolean>(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);

  // Sync deep-link props
  useEffect(() => {
    if (initialTerritorySlug) {
      setTerritorySlug(initialTerritorySlug);
    }
  }, [initialTerritorySlug]);

  // Load full attraction directory for clustering & territory/all-attractions display
  useEffect(() => {
    let active = true;
    apiRequest<{ attractions: Attraction[] }>('/api/attractions')
      .then((res) => {
        if (active) setAllAttractions(res.attractions);
      })
      .catch(() => {
        // Non-fatal; destination detail endpoint also supplies attractions
      });
    return () => {
      active = false;
    };
  }, []);

  // Resolve initial attraction deep link
  useEffect(() => {
    if (!initialAttractionId || allAttractions.length === 0) return;
    const target = allAttractions.find((a) => a.id === initialAttractionId);
    if (target) {
      setFocusedAttraction(target);
      if (target.destination_slug) {
        setSelectedSlug(target.destination_slug);
      }
      if (target.territory_slug) {
        setTerritorySlug(target.territory_slug);
      }
    }
  }, [initialAttractionId, allAttractions]);

  const activeTerritory = useMemo(
    () => territories.find((t) => t.slug === territorySlug) ?? null,
    [territories, territorySlug]
  );

  const filteredTerritories = useMemo(() => {
    if (regionFilter === 'All') return territories;
    return territories.filter((t) => t.region === regionFilter);
  }, [territories, regionFilter]);

  const filteredDestinations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return destinations.filter((d) => {
      if (regionFilter !== 'All' && d.region !== regionFilter) return false;
      if (territorySlug && d.territory_slug !== territorySlug) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [destinations, regionFilter, territorySlug, query]);

  // Keep selectedSlug aligned with current filters
  useEffect(() => {
    if (filteredDestinations.length === 0) return;
    if (!filteredDestinations.some((d) => d.slug === selectedSlug)) {
      setSelectedSlug(filteredDestinations[0].slug);
    }
  }, [filteredDestinations, selectedSlug]);

  // Fetch detailed destination + attractions for active focus
  useEffect(() => {
    if (!selectedSlug) return;
    let active = true;
    setSelectedDetail((prev) => (prev?.slug === selectedSlug ? prev : null));
    apiRequest<{ destination: Destination }>(`/api/destinations/${encodeURIComponent(selectedSlug)}`)
      .then((res) => {
        if (active) setSelectedDetail(res.destination);
      })
      .catch(() => {
        // Keep fallback destination summary
      });
    return () => {
      active = false;
    };
  }, [selectedSlug]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [22.5937, 78.9629],
      zoom: 5,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    const tileGroup = L.layerGroup().addTo(map);
    const markerGroup = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setZoomLevel(map.getZoom());
    });

    mapInstanceRef.current = map;
    tileLayersRef.current = tileGroup;
    markersLayerRef.current = markerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayersRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Swap real Leaflet Tile Layers on mapMode change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const tileGroup = tileLayersRef.current;
    if (!map || !tileGroup) return;

    tileGroup.clearLayers();
    setTileError(false);

    const customSatelliteUrl = import.meta.env.VITE_SATELLITE_TILE_URL as string | undefined;
    const maptilerKey = import.meta.env.VITE_MAPTILER_KEY as string | undefined;
    const esriImageryUrl =
      customSatelliteUrl ||
      (maptilerKey
        ? `https://api.maptiler.com/maps/satellite/{z}/{x}/{y}.jpg?key=${maptilerKey}`
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}');

    const attachErrorGuard = (layer: L.TileLayer) => {
      layer.on('tileerror', () => setTileError(true));
      return layer;
    };

    if (mapMode === 'standard') {
      attachErrorGuard(
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        })
      ).addTo(tileGroup);
    } else if (mapMode === 'satellite') {
      attachErrorGuard(
        L.tileLayer(esriImageryUrl, {
          attribution: 'Tiles &copy; Esri &mdash; Maxar, Earthstar Geographics',
          maxZoom: 18,
        })
      ).addTo(tileGroup);
    } else if (mapMode === 'hybrid') {
      attachErrorGuard(
        L.tileLayer(esriImageryUrl, {
          attribution: 'Tiles &copy; Esri',
          maxZoom: 18,
        })
      ).addTo(tileGroup);

      attachErrorGuard(
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          {
            attribution: 'Boundaries & Places &copy; Esri',
            maxZoom: 18,
            pane: 'overlayPane',
          }
        )
      ).addTo(tileGroup);
    } else if (mapMode === 'terrain') {
      attachErrorGuard(
        L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
          attribution: 'Map data: &copy; OpenStreetMap, SRTM | &copy; OpenTopoMap',
          maxZoom: 17,
        })
      ).addTo(tileGroup);
    }
  }, [mapMode]);

  // Zoom smoothly when a State/UT is selected
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (activeTerritory) {
      map.setView([activeTerritory.latitude, activeTerritory.longitude], 7, { animate: true });
    } else if (regionFilter === 'All' && !initialAttractionId) {
      map.setView([22.5937, 78.9629], 5, { animate: true });
    }
  }, [activeTerritory, regionFilter, initialAttractionId]);

  // Zoom smoothly when focusing a specific attraction
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusedAttraction) return;
    if (focusedAttraction.latitude !== null && focusedAttraction.longitude !== null) {
      map.setView([focusedAttraction.latitude, focusedAttraction.longitude], 12, { animate: true });
    }
  }, [focusedAttraction]);

  // Render Markers (with spatial grid clustering at low zoom) + Territory Attractions + User Pin
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const shouldCluster =
      zoomLevel <= 5 && !territorySlug && !showAllAttractions && filteredDestinations.length > 12;

    if (shouldCluster) {
      const cellDeg = 3.2;
      const buckets = new Map<string, Destination[]>();
      for (const d of filteredDestinations) {
        const key = `${Math.floor(d.latitude / cellDeg)}:${Math.floor(d.longitude / cellDeg)}`;
        const arr = buckets.get(key) ?? [];
        arr.push(d);
        buckets.set(key, arr);
      }

      for (const items of buckets.values()) {
        if (items.length === 1) {
          const d = items[0];
          const isActive = d.slug === selectedSlug;
          const marker = L.circleMarker([d.latitude, d.longitude], {
            radius: isActive ? 9 : 7,
            color: '#07111F',
            fillColor: isActive ? '#D6B779' : '#10263A',
            fillOpacity: 0.95,
            weight: 2,
          });
          marker.bindPopup(
            `<div style="min-width:190px">
              <strong style="color:#07111F">${escapeHtml(d.name)}</strong><br/>
              <span style="font-size:12px;color:#475569">${escapeHtml(d.state)} · ${escapeHtml(d.category)}</span>
            </div>`
          );
          marker.on('click', () => {
            setSelectedSlug(d.slug);
            setFocusedAttraction(null);
            map.setView([d.latitude, d.longitude], 9, { animate: true });
          });
          marker.addTo(layer);
        } else {
          const avgLat = items.reduce((s, d) => s + d.latitude, 0) / items.length;
          const avgLng = items.reduce((s, d) => s + d.longitude, 0) / items.length;
          const icon = L.divIcon({
            className: 'tripsaathi-cluster-marker',
            html: `<div style="width:36px;height:36px;border-radius:9999px;background:#07111F;color:#D6B779;border:2px solid #D6B779;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;box-shadow:0 4px 12px rgba(7,17,31,0.35)">${items.length}</div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 18],
          });
          const clusterMarker = L.marker([avgLat, avgLng], { icon });
          clusterMarker.bindPopup(
            `<div><strong>${items.length} Destinations</strong><br/><span style="font-size:12px;color:#475569">${escapeHtml(
              items
                .slice(0, 4)
                .map((i) => i.name)
                .join(', ')
            )}${items.length > 4 ? '...' : ''}</span></div>`
          );
          clusterMarker.on('click', () => {
            map.setView([avgLat, avgLng], Math.min(8, zoomLevel + 2), { animate: true });
          });
          clusterMarker.addTo(layer);
        }
      }
    } else {
      for (const d of filteredDestinations) {
        const isActive = d.slug === selectedSlug;
        const marker = L.circleMarker([d.latitude, d.longitude], {
          radius: isActive ? 10 : 7,
          color: '#FFFFFF',
          fillColor: isActive ? '#D6B779' : '#07111F',
          fillOpacity: 0.95,
          weight: 2,
        });
        marker.bindPopup(
          `<div style="min-width:190px">
            <strong style="color:#07111F">${escapeHtml(d.name)}</strong><br/>
            <span style="font-size:12px;color:#475569">${escapeHtml(d.state)} · ${escapeHtml(d.category)}</span><br/>
            <a href="https://www.google.com/maps/dir/?api=1&destination=${d.latitude},${d.longitude}" target="_blank" rel="noopener noreferrer" style="font-size:12px;color:#10263A;font-weight:600">Google Maps Directions ↗</a>
          </div>`
        );
        marker.on('click', () => {
          setSelectedSlug(d.slug);
          setFocusedAttraction(null);
          map.setView([d.latitude, d.longitude], Math.max(9, zoomLevel), { animate: true });
        });
        marker.addTo(layer);
      }
    }

    // Attractions to display on map
    const visibleAttractions: Attraction[] = showAllAttractions
      ? allAttractions.filter((a) => {
          if (regionFilter !== 'All') {
            const destMatch = filteredDestinations.some((d) => d.id === a.destination_id);
            if (!destMatch) return false;
          }
          if (territorySlug && a.territory_slug !== territorySlug) return false;
          return true;
        })
      : territorySlug
        ? allAttractions.filter((a) => a.territory_slug === territorySlug)
        : (selectedDetail?.attractions ?? []);

    for (const attr of visibleAttractions) {
      if (attr.latitude === null || attr.longitude === null) continue;
      const isFocusedAttr = focusedAttraction?.id === attr.id;
      const attrMarker = L.circleMarker([attr.latitude, attr.longitude], {
        radius: isFocusedAttr ? 8 : 5.5,
        color: '#07111F',
        fillColor: isFocusedAttr ? '#F43F5E' : '#D6B779',
        fillOpacity: 0.96,
        weight: isFocusedAttr ? 2.5 : 1.5,
      });
      attrMarker.bindPopup(
        `<div style="min-width:190px">
          <strong>${escapeHtml(attr.name)}</strong><br/>
          <span style="font-size:12px;color:#475569">${escapeHtml(attr.category)} · ${escapeHtml(attr.suggested_time)}</span><br/>
          <a href="/attractions/${attr.id}" style="font-size:12px;color:#10263A;font-weight:600">Open Attraction Guide →</a>
        </div>`
      );
      attrMarker.on('click', () => setFocusedAttraction(attr));
      attrMarker.addTo(layer);
    }

    if (userCoords) {
      const meMarker = L.circleMarker(userCoords, {
        radius: 8,
        color: '#FFFFFF',
        fillColor: '#2563EB',
        fillOpacity: 1,
        weight: 2.5,
      });
      meMarker.bindPopup('<strong>Your Current Location</strong>');
      meMarker.addTo(layer);
    }
  }, [
    filteredDestinations,
    selectedDetail,
    selectedSlug,
    allAttractions,
    territorySlug,
    regionFilter,
    showAllAttractions,
    zoomLevel,
    focusedAttraction,
    userCoords,
  ]);

  // Listen to fullscreen exit via Esc
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 150);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && mapWrapperRef.current?.requestFullscreen) {
        await mapWrapperRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        setIsFullscreen((prev) => !prev);
        setTimeout(() => mapInstanceRef.current?.invalidateSize(), 150);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 150);
    }
  };

  const handleLocateMe = () => {
    setGeoMessage(null);
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUserCoords(coords);
        mapInstanceRef.current?.setView(coords, 11, { animate: true });
        setGeoMessage('Map centered near your current coordinates.');
      },
      () => {
        setGeoMessage('Location permission was declined or unavailable; showing All India view.');
      },
      { timeout: 8000 }
    );
  };

  const handleResetMap = () => {
    setRegionFilter('All');
    setTerritorySlug('');
    setQuery('');
    setFocusedAttraction(null);
    setShowAllAttractions(false);
    mapInstanceRef.current?.setView([22.5937, 78.9629], 5, { animate: true });
  };

  const currentSelected =
    filteredDestinations.find((d) => d.slug === selectedSlug) ?? filteredDestinations[0] ?? null;
  const activeDest =
    selectedDetail && currentSelected && selectedDetail.slug === currentSelected.slug
      ? selectedDetail
      : currentSelected;

  const territoryAttractions = useMemo(() => {
    if (territorySlug) {
      return allAttractions.filter((a) => a.territory_slug === territorySlug);
    }
    return activeDest?.attractions ?? [];
  }, [territorySlug, allAttractions, activeDest]);

  const activeLayerMeta = LAYER_CONFIGS.find((l) => l.id === mapMode) ?? LAYER_CONFIGS[1];

  return (
    <div className="bg-[#F8F5EF] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {/* Editorial Map Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] font-semibold text-[#10263A]">
              Interactive Cartography &middot; 28 States &amp; 8 Union Territories
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F] mt-1">
              India Satellite, Hybrid &amp; Terrain Atlas
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Switch between Street, Satellite, Hybrid, and Topographic Terrain imagery, zoom into any State or Union Territory, or inspect mapped attractions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/india')}
              className="px-4 py-2 bg-white border border-[#E5DFD3] hover:border-[#D6B779] text-[#07111F] text-xs font-semibold rounded-lg min-h-[40px]"
            >
              Browse All 36 Territories
            </button>
            <button
              type="button"
              onClick={handleResetMap}
              className="px-4 py-2 bg-[#07111F] text-[#D6B779] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 min-h-[40px]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset All India
            </button>
          </div>
        </div>

        {/* Layer Switcher with Visual Previews */}
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#07111F] inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#D6B779]" /> Map View Layer
            </p>
            <span className="text-xs text-slate-500">{activeLayerMeta.attribution}</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3" role="radiogroup" aria-label="Map tile layers">
            {LAYER_CONFIGS.map((layer) => {
              const selected = mapMode === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMapMode(layer.id)}
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 sm:gap-3 transition-all ${
                    selected
                      ? 'border-[#07111F] bg-[#07111F] text-white shadow-sm ring-2 ring-[#D6B779]'
                      : 'border-[#E5DFD3] bg-[#F8F5EF] text-[#07111F] hover:border-[#D6B779]'
                  }`}
                >
                  <span
                    className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg border border-white/25 shrink-0 block"
                    style={{ background: layer.previewBg }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-snug">
                      {layer.label} <span className="hidden sm:inline">Mode</span>
                    </p>
                    <p
                      className={`text-[11px] leading-tight line-clamp-2 mt-0.5 ${
                        selected ? 'text-[#CBD5E1]' : 'text-slate-600'
                      }`}
                    >
                      {layer.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {tileError && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
            External map tiles are temporarily unreachable in this network environment. Destination pins, clustering, coordinates, and direct Google Maps links remain fully operational.
          </div>
        )}

        {geoMessage && (
          <div className="p-3 bg-white border border-[#D6B779] rounded-xl text-xs text-[#07111F]" role="status">
            {geoMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar Filters & Location List */}
          <div className="lg:col-span-4 bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-3.5">
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                <div>
                  <label htmlFor="map-region" className="block text-xs font-medium text-slate-600 mb-1">
                    Region
                  </label>
                  <select
                    id="map-region"
                    value={regionFilter}
                    onChange={(e) => {
                      setRegionFilter(e.target.value);
                      setTerritorySlug('');
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E5DFD3] text-sm bg-white focus:outline-none focus:border-[#07111F]"
                  >
                    <option value="All">All 7 Regions</option>
                    {INDIA_REGIONS.map((r) => (
                      <option key={r.slug} value={r.name}>
                        {r.name} India
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="map-territory" className="block text-xs font-medium text-slate-600 mb-1">
                    State / Union Territory (28 States &amp; 8 UTs)
                  </label>
                  <select
                    id="map-territory"
                    value={territorySlug}
                    onChange={(e) => {
                      setTerritorySlug(e.target.value);
                      setFocusedAttraction(null);
                    }}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E5DFD3] text-sm bg-white focus:outline-none focus:border-[#07111F]"
                  >
                    <option value="">All India (36 Territories)</option>
                    {filteredTerritories.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.name} ({t.territory_type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <label htmlFor="map-search" className="sr-only">
                  Search destination on map
                </label>
                <input
                  id="map-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search destination or category..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg border border-[#E5DFD3] text-sm focus:outline-none focus:border-[#07111F]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#07111F] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllAttractions}
                  onChange={(e) => setShowAllAttractions(e.target.checked)}
                  className="rounded border-slate-300 text-[#07111F]"
                />
                Show all mapped attractions ({allAttractions.length || '230+'})
              </label>
            </div>

            <div className="max-h-[410px] overflow-y-auto divide-y divide-[#EFECE4] border-t border-[#EFECE4]">
              {loading && destinations.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">Loading destinations across India...</p>
              ) : filteredDestinations.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">No destinations matched.</p>
              ) : (
                filteredDestinations.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(d.slug);
                      setFocusedAttraction(null);
                      mapInstanceRef.current?.setView([d.latitude, d.longitude], 9, { animate: true });
                    }}
                    className={`w-full text-left px-3 py-3 transition-colors flex items-start justify-between gap-2 ${
                      selectedSlug === d.slug ? 'bg-[#F8F5EF] border-l-2 border-[#D6B779]' : 'hover:bg-[#F8F5EF]/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#07111F] truncate">{d.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {d.state} &middot; {d.category}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
                      {d.latitude.toFixed(2)}, {d.longitude.toFixed(2)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Map Viewport & Focused Detail Card */}
          <div className="lg:col-span-8 space-y-6">
            <div
              ref={mapWrapperRef}
              className={`relative bg-[#07111F] border border-[#E5DFD3] rounded-xl overflow-hidden shadow-sm ${
                isFullscreen ? 'fixed inset-0 z-50 rounded-none' : ''
              }`}
            >
              <div
                ref={mapContainerRef}
                className={isFullscreen ? 'w-full h-full' : 'w-full h-[460px]'}
                aria-label="Interactive India map"
              />

              {/* Floating Map Controls (Zoom, Locate Me, Fullscreen) */}
              <div className="no-print absolute top-3 right-3 z-20 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => mapInstanceRef.current?.zoomIn()}
                  aria-label="Zoom in map"
                  className="w-10 h-10 bg-white/95 hover:bg-white text-[#07111F] border border-[#E5DFD3] rounded-lg shadow flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => mapInstanceRef.current?.zoomOut()}
                  aria-label="Zoom out map"
                  className="w-10 h-10 bg-white/95 hover:bg-white text-[#07111F] border border-[#E5DFD3] rounded-lg shadow flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleLocateMe}
                  aria-label="Center map on current location"
                  title="Locate Me"
                  className="w-10 h-10 bg-white/95 hover:bg-white text-[#07111F] border border-[#E5DFD3] rounded-lg shadow flex items-center justify-center"
                >
                  <Crosshair className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen map' : 'Toggle fullscreen map'}
                  title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
                  className="w-10 h-10 bg-[#07111F]/95 hover:bg-[#07111F] text-[#D6B779] border border-[#D6B779]/40 rounded-lg shadow flex items-center justify-center"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Active Territory / Destination / Attraction Detail Card */}
            {(activeTerritory || activeDest) && (
              <div className="bg-white border border-[#E5DFD3] rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#10263A]">
                      {activeTerritory
                        ? `${activeTerritory.territory_type} · ${activeTerritory.region} India`
                        : `${activeDest?.state ?? ''} · ${activeDest?.category ?? ''}`}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-[#07111F] mt-0.5">
                      {focusedAttraction
                        ? focusedAttraction.name
                        : activeTerritory && !selectedDetail
                          ? activeTerritory.name
                          : activeDest?.name}
                    </h2>
                    <p className="text-xs font-mono text-slate-500 mt-1 tabular-nums">
                      Coords:{' '}
                      {(focusedAttraction?.latitude ?? activeDest?.latitude ?? activeTerritory?.latitude ?? 22.59).toFixed(4)}
                      ,{' '}
                      {(focusedAttraction?.longitude ?? activeDest?.longitude ?? activeTerritory?.longitude ?? 78.96).toFixed(4)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {activeTerritory && (
                      <button
                        type="button"
                        onClick={() => onNavigate(`/india/${activeTerritory.slug}`)}
                        className="px-3.5 py-2 border border-[#D6B779] bg-[#F8F5EF] hover:bg-[#D6B779]/20 rounded-lg text-xs font-semibold text-[#07111F]"
                      >
                        {activeTerritory.name} Guide
                      </button>
                    )}
                    {activeDest && (
                      <>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${
                            focusedAttraction?.latitude ?? activeDest.latitude
                          },${focusedAttraction?.longitude ?? activeDest.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 border border-[#E5DFD3] hover:bg-[#F8F5EF] rounded-lg text-xs font-semibold text-[#07111F] inline-flex items-center gap-1.5"
                        >
                          Directions <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/destinations/${activeDest.slug}`)}
                          className="px-3.5 py-2 border border-[#E5DFD3] hover:bg-[#F8F5EF] rounded-lg text-xs font-semibold text-[#07111F]"
                        >
                          Destination Guide
                        </button>
                        <button
                          type="button"
                          onClick={() => onPlanDestination(activeDest.id)}
                          className="px-4 py-2 bg-[#07111F] hover:bg-[#10263A] text-[#D6B779] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Compass className="w-3.5 h-3.5" /> Plan Journey
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {territoryAttractions.length > 0 && (
                  <div className="pt-4 border-t border-[#EFECE4] space-y-3">
                    <h3 className="text-sm font-semibold text-[#07111F]">
                      {activeTerritory
                        ? `Attractions Across ${activeTerritory.name} (${territoryAttractions.length})`
                        : `Mapped Attractions in ${activeDest?.name} (${territoryAttractions.length})`}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {territoryAttractions.map((attr) => {
                        const hasCoords = attr.latitude !== null && attr.longitude !== null;
                        const link = hasCoords
                          ? `https://www.google.com/maps/dir/?api=1&destination=${attr.latitude},${attr.longitude}`
                          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              `${attr.name} ${attr.destination_state ?? activeDest?.state ?? 'India'}`
                            )}`;
                        return (
                          <div
                            key={attr.id}
                            className={`p-3.5 border rounded-lg flex items-start justify-between gap-3 transition-colors ${
                              focusedAttraction?.id === attr.id
                                ? 'border-[#D6B779] bg-[#F8F5EF]'
                                : 'border-[#E5DFD3] hover:border-[#D6B779]'
                            }`}
                          >
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setFocusedAttraction(attr);
                                  if (hasCoords) {
                                    mapInstanceRef.current?.setView([attr.latitude!, attr.longitude!], 12, {
                                      animate: true,
                                    });
                                  }
                                }}
                                className="text-left text-sm font-semibold text-[#07111F] hover:text-[#10263A]"
                              >
                                {attr.name}
                              </button>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {attr.category} &middot; Est. {formatInr(attr.estimated_cost)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <a
                                href={`/attractions/${attr.id}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onNavigate(`/attractions/${attr.id}`);
                                }}
                                className="text-xs font-semibold text-[#10263A] hover:underline"
                              >
                                Guide
                              </a>
                              <a
                                href={link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#07111F] hover:underline"
                              >
                                <MapPin className="w-3.5 h-3.5 text-[#D6B779]" />
                                {hasCoords ? 'Route' : 'Maps'}
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
