import { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, Compass, ExternalLink, MapPin, Sparkles, Utensils } from 'lucide-react';
import { DestinationCard } from '../components/DestinationCard';
import { DestinationImage } from '../components/DestinationImage';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/validation';
import type { AdministrativeTerritory, Attraction, Destination } from '../lib/types';

interface TerritoryDetailPageProps {
  slug: string;
  favoriteIds: Set<number>;
  onToggleFavorite: (destinationId: number) => void;
  onNavigate: (path: string) => void;
  onPlanDestination: (destinationId: number) => void;
}

export function TerritoryDetailPage({
  slug,
  favoriteIds,
  onToggleFavorite,
  onNavigate,
  onPlanDestination,
}: TerritoryDetailPageProps) {
  const [territory, setTerritory] = useState<AdministrativeTerritory | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [attractions, setAttractions] = useState<Attraction[]>([]);
  const [related, setRelated] = useState<AdministrativeTerritory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{
          territory: AdministrativeTerritory;
          destinations: Destination[];
          attractions: Attraction[];
          relatedTerritories: AdministrativeTerritory[];
        }>(`/api/india/territories/${encodeURIComponent(slug)}`);
        if (!active) return;
        setTerritory(res.territory);
        setDestinations(res.destinations);
        setAttractions(res.attractions);
        setRelated(res.relatedTerritories);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load region dossier.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-80 bg-white border border-[#E5DFD3] rounded-xl animate-pulse" />
        <div className="h-48 bg-white border border-[#E5DFD3] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !territory) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#07111F]">Region Not Found</h1>
        <p className="text-sm text-slate-600">{error || 'The requested State or Union Territory was not found.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/india')}
          className="px-4 py-2.5 bg-[#07111F] text-white text-sm font-semibold rounded-lg"
        >
          Return to India Explorer
        </button>
      </div>
    );
  }

  const primaryDestId = destinations[0]?.id;

  return (
    <div className="bg-[#F8F5EF] min-h-screen pb-16">
      {/* Editorial Hero */}
      <section className="bg-[#07111F] text-white border-b border-[#D6B779]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <button
            type="button"
            onClick={() => onNavigate('/india')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D6B779] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> India Explorer &middot; All 28 States &amp; 8 Union Territories
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-4">
            <div className="lg:col-span-7 rounded-xl overflow-hidden border border-white/15 min-h-[300px]">
              <DestinationImage
                src={territory.hero_image}
                alt={`${territory.name} (${territory.territory_type})`}
                title={territory.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-5 bg-[#10263A] border border-white/10 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-[#D6B779] font-semibold">
                  {territory.territory_type} of India &middot; {territory.region} Region
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
                  {territory.name}
                </h1>
                <p className="text-sm text-[#CBD5E1] mt-3 leading-relaxed">{territory.intro}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 py-4 border-y border-white/10 text-sm">
                <div>
                  <p className="text-xs text-[#8D9BA9]">Administrative Type</p>
                  <p className="font-semibold text-white mt-1">{territory.territory_type}</p>
                </div>
                <div>
                  <p className="text-xs text-[#8D9BA9]">Capital City</p>
                  <p className="font-semibold text-white mt-1">{territory.capital}</p>
                </div>
                <div>
                  <p className="text-xs text-[#8D9BA9] flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#D6B779]" /> Best Season
                  </p>
                  <p className="font-semibold text-white mt-1">{territory.best_season}</p>
                </div>
                <div>
                  <p className="text-xs text-[#8D9BA9]">Est. Daily Budget</p>
                  <p className="font-mono font-semibold text-[#D6B779] mt-1 tabular-nums">
                    {formatInr(territory.estimated_daily_budget)} / day
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {primaryDestId && (
                  <button
                    type="button"
                    onClick={() => onPlanDestination(primaryDestId)}
                    className="flex-1 min-h-[44px] px-5 py-2.5 bg-[#D6B779] hover:bg-[#E2C994] text-[#07111F] text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Compass className="w-4 h-4" /> Plan Journey Here
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(`/map?territory=${encodeURIComponent(territory.slug)}`)}
                  className="min-h-[44px] px-4 py-2.5 bg-[#07111F] hover:bg-[#07111F]/80 border border-[#D6B779]/40 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <MapPin className="w-4 h-4 text-[#D6B779]" /> Satellite Map
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 space-y-12">
        {/* Culture, Cuisine & Popular Experiences */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-6 space-y-2">
            <h2 className="font-display text-xl font-bold text-[#07111F]">Culture &amp; Heritage</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{territory.culture}</p>
          </div>
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-6 space-y-2">
            <h2 className="font-display text-xl font-bold text-[#07111F] flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#D6B779]" /> Famous Regional Cuisine
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">{territory.famous_food}</p>
          </div>
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-6 space-y-2">
            <h2 className="font-display text-xl font-bold text-[#07111F] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D6B779]" /> Signature Experiences
            </h2>
            <ul className="space-y-1.5 text-sm text-slate-600">
              {territory.popular_experiences.map((exp) => (
                <li key={exp} className="leading-relaxed">
                  &middot; {exp}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Destinations in this State/UT */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#8D9BA9] font-semibold">
                Curated Hubs
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#07111F] mt-1">
                Destinations in {territory.name} ({destinations.length})
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {destinations.map((dest) => (
              <DestinationCard
                key={dest.id}
                destination={dest}
                isFavorite={favoriteIds.has(dest.id)}
                onToggleFavorite={onToggleFavorite}
                onOpen={(s) => onNavigate(`/destinations/${s}`)}
                onPlan={onPlanDestination}
              />
            ))}
          </div>
        </section>

        {/* Major Tourist Attractions (>= 5 guaranteed per State & UT) */}
        <section className="space-y-5 pt-4 border-t border-[#E5DFD3]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#8D9BA9] font-semibold">
                Verified Landmarks &amp; Hidden Gems
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#07111F] mt-1">
                Top Attractions Across {territory.name} ({attractions.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/map?territory=${encodeURIComponent(territory.slug)}`)}
              className="text-xs font-semibold text-[#10263A] hover:text-[#07111F] underline underline-offset-4 self-start sm:self-auto"
            >
              Inspect all pins on Satellite Map &rarr;
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {attractions.map((attr) => {
              const mapsDirUrl =
                attr.latitude !== null && attr.longitude !== null
                  ? `https://www.google.com/maps/dir/?api=1&destination=${attr.latitude},${attr.longitude}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${attr.name} ${territory.name} India`
                    )}`;

              return (
                <article
                  key={attr.id}
                  className="bg-white border border-[#E5DFD3] hover:border-[#D6B779] rounded-xl p-5 flex flex-col justify-between space-y-3 transition-colors"
                >
                  <div>
                    <p className="text-xs text-slate-500 font-medium">
                      {attr.category} &middot; {attr.destination_name} &middot; {attr.suggested_time}
                      {attr.is_hidden_gem ? ' · Hidden Gem' : ''}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#07111F] mt-1">
                      <a
                        href={`/attractions/${attr.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/attractions/${attr.id}`);
                        }}
                        className="hover:text-[#10263A]"
                      >
                        {attr.name}
                      </a>
                    </h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">{attr.description}</p>
                  </div>

                  <div className="pt-3 border-t border-[#EFECE4] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-600 tabular-nums">
                      Est. {attr.estimated_cost === 0 ? 'Free / Donation' : formatInr(attr.estimated_cost)}
                    </span>
                    <div className="flex items-center gap-3">
                      <a
                        href={`/attractions/${attr.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/attractions/${attr.id}`);
                        }}
                        className="font-semibold text-[#07111F] hover:text-[#10263A]"
                      >
                        Full Guide
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(`/map?territory=${encodeURIComponent(territory.slug)}&attraction=${attr.id}`)
                        }
                        className="font-semibold text-[#10263A] hover:underline"
                      >
                        Focus Map
                      </button>
                      <a
                        href={mapsDirUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#07111F]"
                      >
                        Directions <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Neighbouring Regions */}
        {related.length > 0 && (
          <section className="space-y-5 pt-4 border-t border-[#E5DFD3]">
            <h2 className="font-display text-2xl font-bold text-[#07111F]">
              More in {territory.region} India
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {related.map((rel) => (
                <a
                  key={rel.slug}
                  href={`/india/${rel.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/india/${rel.slug}`);
                  }}
                  className="bg-white border border-[#E5DFD3] hover:border-[#D6B779] rounded-xl p-5 space-y-2 transition-colors"
                >
                  <p className="text-xs text-[#10263A] font-medium">
                    {rel.territory_type} &middot; Capital: {rel.capital}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-[#07111F]">{rel.name}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{rel.intro}</p>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
