import { useEffect, useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { DestinationCard } from '../components/DestinationCard';
import { apiRequest } from '../lib/api';
import { INDIA_REGIONS } from '../data/indiaTerritoriesData';
import type { Destination, DiscoveryCategory } from '../lib/types';

interface DestinationsPageProps {
  initialQuery?: string;
  initialCategory?: string;
  favoriteIds: Set<number>;
  onToggleFavorite: (destinationId: number) => void;
  onNavigate: (path: string) => void;
  onPlanDestination: (destinationId: number) => void;
}

const DISCOVERY_CATEGORIES: DiscoveryCategory[] = [
  'All',
  'Mountains',
  'Beaches',
  'Heritage',
  'Wildlife',
  'Adventure',
  'Religious',
  'Cultural',
  'Food tourism',
  'Nature',
  'Luxury escapes',
  'Weekend trips',
];

const SEASONS = ['All', 'Winter (Oct–Mar)', 'Spring & Autumn', 'Summer & Monsoon', 'Year-round'];

export function DestinationsPage({
  initialQuery = '',
  initialCategory = 'All',
  favoriteIds,
  onToggleFavorite,
  onNavigate,
  onPlanDestination,
}: DestinationsPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory || 'All');
  const [regionFilter, setRegionFilter] = useState('All');
  const [stateFilter, setStateFilter] = useState('All');
  const [seasonFilter, setSeasonFilter] = useState('All');
  const [durationFilter, setDurationFilter] = useState('All');
  const [maxBudget, setMaxBudget] = useState<string>('');
  const [sort, setSort] = useState('featured');

  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
    setCategory(initialCategory || 'All');
  }, [initialQuery, initialCategory]);

  useEffect(() => {
    let active = true;
    const fetchFiltered = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (category && category !== 'All') params.set('category', category);
        if (regionFilter && regionFilter !== 'All') params.set('region', regionFilter);
        if (stateFilter && stateFilter !== 'All') params.set('state', stateFilter);
        if (seasonFilter && seasonFilter !== 'All') params.set('season', seasonFilter);
        if (durationFilter && durationFilter !== 'All') params.set('duration', durationFilter);
        if (maxBudget) params.set('maxBudget', maxBudget);
        if (sort) params.set('sort', sort);

        const res = await apiRequest<{ destinations: Destination[]; states: string[] }>(
          `/api/destinations?${params.toString()}`
        );
        if (!active) return;
        setDestinations(res.destinations);
        setStates(res.states);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load destinations.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchFiltered();
    return () => {
      active = false;
    };
  }, [query, category, regionFilter, stateFilter, seasonFilter, durationFilter, maxBudget, sort]);

  const resetFilters = () => {
    setQuery('');
    setCategory('All');
    setRegionFilter('All');
    setStateFilter('All');
    setSeasonFilter('All');
    setDurationFilter('All');
    setMaxBudget('');
    setSort('featured');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] font-semibold text-[#10263A]">
            Destination Discovery &middot; Across All 28 States &amp; 8 UTs
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F] mt-1">
            Explore Indian Destinations
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Search across cities, states, attractions, and food trails—or filter by travel theme, season, duration, and estimated daily budget.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/india')}
            className="px-4 py-2.5 bg-white border border-[#D6B779] text-[#07111F] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            States &amp; UTs Atlas
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/planner')}
            className="px-4 py-2.5 bg-[#07111F] hover:bg-[#10263A] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            Plan My Journey
          </button>
        </div>
      </div>

      {/* 11 Luxury Discovery Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Destination categories">
        {DISCOVERY_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                active
                  ? 'bg-[#07111F] text-[#D6B779] border border-[#07111F]'
                  : 'bg-white border border-[#E5DFD3] text-slate-700 hover:border-[#D6B779] hover:text-[#07111F]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Multi-Facet Search, Region, State, Season, Duration & Budget Controls */}
      <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
        <div className="lg:col-span-4">
          <label htmlFor="dest-search" className="block text-xs font-medium text-slate-600 mb-1">
            Search destination, state, attraction, or dish
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="dest-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Udaipur, Tawang, Stepwell, Rogan Josh..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-[#E5DFD3] text-sm focus:outline-none focus:border-[#07111F]"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="dest-region" className="block text-xs font-medium text-slate-600 mb-1">
            Region
          </label>
          <select
            id="dest-region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] text-sm bg-white focus:outline-none focus:border-[#07111F]"
          >
            <option value="All">All Regions</option>
            {INDIA_REGIONS.map((r) => (
              <option key={r.slug} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="dest-state" className="block text-xs font-medium text-slate-600 mb-1">
            State / Union Territory
          </label>
          <select
            id="dest-state"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] text-sm bg-white focus:outline-none focus:border-[#07111F]"
          >
            <option value="All">All States &amp; UTs</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="dest-season" className="block text-xs font-medium text-slate-600 mb-1">
            Travel Season
          </label>
          <select
            id="dest-season"
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] text-sm bg-white focus:outline-none focus:border-[#07111F]"
          >
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Seasons' : s}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="dest-duration" className="block text-xs font-medium text-slate-600 mb-1">
            Ideal Duration
          </label>
          <select
            id="dest-duration"
            value={durationFilter}
            onChange={(e) => setDurationFilter(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] text-sm bg-white focus:outline-none focus:border-[#07111F]"
          >
            <option value="All">Any Duration</option>
            <option value="short">Short Escape (1–3 Days)</option>
            <option value="medium">Balanced Circuit (4–5 Days)</option>
            <option value="long">Extended Journey (6+ Days)</option>
          </select>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="dest-budget" className="block text-xs font-medium text-slate-600 mb-1">
            Max daily estimate
          </label>
          <select
            id="dest-budget"
            value={maxBudget}
            onChange={(e) => setMaxBudget(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] text-sm bg-white focus:outline-none focus:border-[#07111F]"
          >
            <option value="">Any Budget</option>
            <option value="2500">Up to ₹2,500/day</option>
            <option value="3000">Up to ₹3,000/day</option>
            <option value="3500">Up to ₹3,500/day</option>
            <option value="5000">Up to ₹5,000/day</option>
          </select>
        </div>

        <div className="lg:col-span-4">
          <label htmlFor="dest-sort" className="block text-xs font-medium text-slate-600 mb-1">
            Sort by
          </label>
          <select
            id="dest-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] text-sm bg-white focus:outline-none focus:border-[#07111F]"
          >
            <option value="featured">Curated Featured First</option>
            <option value="budget_asc">Daily Budget: Low to High</option>
            <option value="budget_desc">Daily Budget: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
            <option value="duration_asc">Shortest Suggested Trip</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <button
            type="button"
            onClick={resetFilters}
            aria-label="Reset destination filters"
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-[#E5DFD3] hover:bg-[#F8F5EF] rounded-lg text-xs font-semibold text-[#07111F]"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset All
          </button>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-slate-600">
        <p className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#10263A]" />
          Showing <span className="font-semibold text-[#07111F] tabular-nums">{destinations.length}</span>{' '}
          destinations
        </p>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-96 bg-white border border-[#E5DFD3] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : destinations.length === 0 ? (
        <div className="p-12 bg-white border border-[#E5DFD3] rounded-xl text-center space-y-3">
          <p className="font-display text-2xl font-semibold text-[#07111F]">
            No destinations matched those filters
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Try clearing your season, region, or budget filter to inspect all 50 destinations across India.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 bg-[#07111F] text-white text-sm font-semibold rounded-lg"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {destinations.map((dest) => (
            <DestinationCard
              key={dest.id}
              destination={dest}
              isFavorite={favoriteIds.has(dest.id)}
              onToggleFavorite={onToggleFavorite}
              onOpen={(slug) => onNavigate(`/destinations/${slug}`)}
              onPlan={onPlanDestination}
            />
          ))}
        </div>
      )}
    </div>
  );
}
