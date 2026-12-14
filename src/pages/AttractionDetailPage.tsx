import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, Compass, ExternalLink, MapPin } from 'lucide-react';
import { DestinationImage } from '../components/DestinationImage';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/validation';
import type { AdministrativeTerritory, Attraction, Destination } from '../lib/types';

interface AttractionDetailPageProps {
  attractionId: number;
  onNavigate: (path: string) => void;
  onPlanDestination: (destinationId: number) => void;
}

export function AttractionDetailPage({
  attractionId,
  onNavigate,
  onPlanDestination,
}: AttractionDetailPageProps) {
  const [attraction, setAttraction] = useState<Attraction | null>(null);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [territory, setTerritory] = useState<AdministrativeTerritory | null>(null);
  const [nearby, setNearby] = useState<Attraction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{
          attraction: Attraction;
          destination: Destination;
          territory: AdministrativeTerritory | null;
          nearbyAttractions: Attraction[];
        }>(`/api/attractions/${attractionId}`);
        if (!active) return;
        setAttraction(res.attraction);
        setDestination(res.destination);
        setTerritory(res.territory);
        setNearby(res.nearbyAttractions);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load attraction.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [attractionId]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-72 bg-white border border-[#E5DFD3] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !attraction || !destination) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#07111F]">Attraction Not Found</h1>
        <p className="text-sm text-slate-600">{error || 'This attraction listing does not exist.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/india')}
          className="px-4 py-2.5 bg-[#07111F] text-white text-sm font-semibold rounded-lg"
        >
          Browse India Explorer
        </button>
      </div>
    );
  }

  const lat = attraction.latitude ?? destination.latitude;
  const lng = attraction.longitude ?? destination.longitude;
  const mapsDirUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const territorySlug = territory?.slug ?? destination.territory_slug ?? '';

  return (
    <div className="bg-[#F8F5EF] min-h-screen py-8 pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <button
            type="button"
            onClick={() =>
              onNavigate(territorySlug ? `/india/${territorySlug}` : `/destinations/${destination.slug}`)
            }
            className="inline-flex items-center gap-1 font-semibold text-[#07111F] hover:text-[#10263A]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {territory?.name ?? destination.state}
          </button>
          <span>/</span>
          <a
            href={`/destinations/${destination.slug}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`/destinations/${destination.slug}`);
            }}
            className="hover:underline"
          >
            {destination.name}
          </a>
          <span>/</span>
          <span className="text-slate-500">{attraction.name}</span>
        </div>

        {/* Main Detail Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#E5DFD3] min-h-[300px]">
            <DestinationImage
              src={destination.image_url}
              alt={`${attraction.name} near ${destination.name}`}
              title={attraction.name}
              category={attraction.category}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-6 bg-white border border-[#E5DFD3] rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#10263A] font-semibold">
                {attraction.category} &middot; {destination.name}, {destination.state}
                {territory ? ` (${territory.territory_type})` : ''}
                {attraction.is_hidden_gem ? ' · Hidden Gem' : ''}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F] mt-2">
                {attraction.name}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
                {attraction.description}
              </p>

              {attraction.editorial_note && (
                <div className="mt-4 p-4 rounded-xl bg-[#F8F5EF] border border-[#D6B779]/50 text-sm text-[#07111F]">
                  <span className="font-semibold">Concierge Tip:</span> {attraction.editorial_note}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-[#EFECE4] text-sm">
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#D6B779]" /> Suggested Window
                </p>
                <p className="font-semibold text-[#07111F] mt-1">{attraction.suggested_time}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Estimated Entry / Spend</p>
                <p className="font-mono font-semibold text-[#07111F] mt-1 tabular-nums">
                  {attraction.estimated_cost === 0 ? 'Free / Open' : formatInr(attraction.estimated_cost)}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs text-slate-500">Coordinates</p>
                <p className="font-mono text-xs text-slate-700 mt-1.5 tabular-nums">
                  {lat.toFixed(4)}, {lng.toFixed(4)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onPlanDestination(destination.id)}
                className="flex-1 min-h-[44px] px-5 py-2.5 bg-[#07111F] hover:bg-[#10263A] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Compass className="w-4 h-4 text-[#D6B779]" /> Include in Journey Plan
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    `/map?${territorySlug ? `territory=${encodeURIComponent(territorySlug)}&` : ''}attraction=${attraction.id}`
                  )
                }
                className="min-h-[44px] px-4 py-2.5 bg-[#F8F5EF] border border-[#D6B779] text-[#07111F] text-sm font-semibold rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
              >
                <MapPin className="w-4 h-4" /> Focus on Map
              </button>
              <a
                href={mapsDirUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2.5 bg-white border border-[#E5DFD3] text-[#07111F] text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                Directions <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Nearby Attractions */}
        {nearby.length > 0 && (
          <section className="space-y-4 pt-4 border-t border-[#E5DFD3]">
            <h2 className="font-display text-2xl font-bold text-[#07111F]">
              More Landmarks in {destination.name}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {nearby.map((item) => (
                <a
                  key={item.id}
                  href={`/attractions/${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/attractions/${item.id}`);
                  }}
                  className="bg-white border border-[#E5DFD3] hover:border-[#D6B779] rounded-xl p-4 space-y-1.5 transition-colors"
                >
                  <p className="text-xs text-slate-500">
                    {item.category} &middot; {item.suggested_time}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#07111F]">{item.name}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
