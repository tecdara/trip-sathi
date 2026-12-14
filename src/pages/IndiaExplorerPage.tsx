import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Compass, MapPin, Search } from 'lucide-react';
import { DestinationImage } from '../components/DestinationImage';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/validation';
import { INDIA_REGIONS } from '../data/indiaTerritoriesData';
import type { AdministrativeTerritory, AdministrativeType, IndiaRegion } from '../lib/types';

interface IndiaExplorerPageProps {
  initialType?: 'All' | AdministrativeType;
  initialRegion?: 'All' | IndiaRegion;
  onNavigate: (path: string) => void;
}

export function IndiaExplorerPage({
  initialType = 'All',
  initialRegion = 'All',
  onNavigate,
}: IndiaExplorerPageProps) {
  const [territories, setTerritories] = useState<AdministrativeTerritory[]>([]);
  const [counts, setCounts] = useState({ total: 36, states: 28, unionTerritories: 8 });
  const [typeFilter, setTypeFilter] = useState<'All' | AdministrativeType>(initialType);
  const [regionFilter, setRegionFilter] = useState<'All' | IndiaRegion>(initialRegion);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{
          territories: AdministrativeTerritory[];
          counts: { total: number; states: number; unionTerritories: number };
        }>('/api/india/territories');
        if (!active) return;
        setTerritories(res.territories);
        setCounts(res.counts);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load India Explorer.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return territories.filter((t) => {
      if (typeFilter !== 'All' && t.territory_type !== typeFilter) return false;
      if (regionFilter !== 'All' && t.region !== regionFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.capital.toLowerCase().includes(q) ||
        t.intro.toLowerCase().includes(q) ||
        t.famous_food.toLowerCase().includes(q) ||
        t.region.toLowerCase().includes(q)
      );
    });
  }, [territories, typeFilter, regionFilter, query]);

  const activeRegionMeta = useMemo(
    () => INDIA_REGIONS.find((r) => r.name === regionFilter),
    [regionFilter]
  );

  return (
    <div className="bg-[#F8F5EF] min-h-screen">
      {/* Header Banner */}
      <section className="bg-[#07111F] text-white border-b border-[#D6B779]/25 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <p className="text-xs uppercase tracking-[0.2em] text-[#D6B779] font-semibold">
                Complete Geographical Atlas &middot; Republic of India
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-white leading-tight">
                Explore All {counts.states} States &amp; {counts.unionTerritories} Union Territories
              </h1>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                Every Indian State and Union Territory curated with administrative clarity, regional cuisine, seasonal timing, and at least five verified local landmarks.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('/map')}
                className="px-4 py-2.5 min-h-[44px] bg-[#10263A] hover:bg-[#16344E] border border-[#D6B779]/40 text-white text-sm font-semibold rounded-lg inline-flex items-center gap-2 transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#D6B779]" /> Open Satellite Map
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/planner')}
                className="px-5 py-2.5 min-h-[44px] bg-[#D6B779] hover:bg-[#E2C994] text-[#07111F] text-sm font-semibold rounded-lg inline-flex items-center gap-2 transition-colors"
              >
                <Compass className="w-4 h-4" /> Plan Multi-State Trip
              </button>
            </div>
          </div>

          {/* Classification & Search Controls */}
          <div className="bg-[#10263A] border border-white/10 rounded-xl p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 flex flex-wrap gap-2" role="tablist" aria-label="Administrative classification filter">
              {(
                [
                  { id: 'All', label: `All Regions (${counts.total})` },
                  { id: 'State', label: `States (${counts.states})` },
                  { id: 'Union Territory', label: `Union Territories (${counts.unionTerritories})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={typeFilter === tab.id}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                    typeFilter === tab.id
                      ? 'bg-[#D6B779] text-[#07111F]'
                      : 'bg-[#07111F]/70 text-slate-200 hover:bg-[#07111F] border border-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="india-region-select" className="sr-only">
                Filter by Region
              </label>
              <select
                id="india-region-select"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value as 'All' | IndiaRegion)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#07111F] border border-white/15 text-sm text-white focus:outline-none focus:border-[#D6B779]"
              >
                <option value="All">All 7 Indian Regions</option>
                {INDIA_REGIONS.map((r) => (
                  <option key={r.slug} value={r.name}>
                    {r.name} India
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-[#8D9BA9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="india-search-input" className="sr-only">
                Search Indian states, union territories, capitals, or cuisine
              </label>
              <input
                id="india-search-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search state, UT, capital, cuisine..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg bg-[#07111F] border border-white/15 text-sm text-white placeholder:text-[#8D9BA9] focus:outline-none focus:border-[#D6B779]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        {activeRegionMeta && (
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#8D9BA9] font-semibold">
                {activeRegionMeta.name} India
              </p>
              <h2 className="font-display text-xl font-bold text-[#07111F] mt-0.5">
                {activeRegionMeta.tagline}
              </h2>
              <p className="text-sm text-slate-600 mt-1">{activeRegionMeta.description}</p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-600">
          <p>
            Displaying <span className="font-semibold text-[#07111F] tabular-nums">{filtered.length}</span>{' '}
            {typeFilter === 'All'
              ? 'States & Union Territories'
              : typeFilter === 'State'
                ? 'Indian States'
                : 'Union Territories'}
          </p>
          {(typeFilter !== 'All' || regionFilter !== 'All' || query) && (
            <button
              type="button"
              onClick={() => {
                setTypeFilter('All');
                setRegionFilter('All');
                setQuery('');
              }}
              className="text-xs font-semibold text-[#10263A] underline underline-offset-4"
            >
              Reset Atlas Filters
            </button>
          )}
        </div>

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-80 bg-white border border-[#E5DFD3] rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 bg-white border border-[#E5DFD3] rounded-xl text-center space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#07111F]">
              No matching State or Union Territory
            </h2>
            <p className="text-sm text-slate-600">
              Try clearing your search or switching back to All Regions.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => (
              <article
                key={item.slug}
                className="group bg-white border border-[#E5DFD3] hover:border-[#D6B779] rounded-xl overflow-hidden card-lift flex flex-col shadow-xs"
              >
                <a
                  href={`/india/${item.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/india/${item.slug}`);
                  }}
                  className="block relative aspect-[16/10] bg-[#EFECE4] overflow-hidden"
                >
                  <DestinationImage
                    src={item.hero_image}
                    alt={`${item.name} (${item.territory_type})`}
                    title={item.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#07111F]/70 to-transparent" />
                  <p className="absolute bottom-3 left-4 text-xs font-medium text-[#D6B779]">
                    {item.territory_type} &middot; {item.region} India
                  </p>
                </a>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-xs text-slate-500 font-medium">
                      Capital: {item.capital} &middot; Est. {formatInr(item.estimated_daily_budget)}/day
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-[#07111F] mt-1">
                      <a
                        href={`/india/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/india/${item.slug}`);
                        }}
                        className="hover:text-[#10263A]"
                      >
                        {item.name}
                      </a>
                    </h2>
                    <p className="text-sm text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                      {item.intro}
                    </p>
                  </div>

                  <div className="pt-3.5 border-t border-[#EFECE4] flex items-center justify-between text-xs">
                    <span className="text-slate-500 tabular-nums">
                      {item.attraction_count ?? 5} attractions &middot; {item.best_season}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/map?territory=${encodeURIComponent(item.slug)}`)}
                        className="text-slate-600 hover:text-[#07111F] font-medium"
                      >
                        Map
                      </button>
                      <a
                        href={`/india/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/india/${item.slug}`);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#07111F] hover:text-[#10263A]"
                      >
                        Explore <ArrowRight className="w-3.5 h-3.5 text-[#D6B779]" />
                      </a>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
