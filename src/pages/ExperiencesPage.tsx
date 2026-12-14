import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/validation';
import type { LocalExperience } from '../lib/types';

interface ExperiencesPageProps {
  onNavigate: (path: string) => void;
  onPlanDestination: (destinationId: number) => void;
}

const EXPERIENCE_CATEGORIES = [
  'All',
  'Local Culture',
  'Traditional Food',
  'Hidden Gem',
  'Nature',
  'Photography',
  'Historical',
];

export function ExperiencesPage({ onNavigate, onPlanDestination }: ExperiencesPageProps) {
  const [experiences, setExperiences] = useState<Array<LocalExperience & { destination_slug: string }>>([]);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (category !== 'All') params.set('category', category);
        if (query.trim()) params.set('q', query.trim());
        const res = await apiRequest<{ experiences: Array<LocalExperience & { destination_slug: string }> }>(
          `/api/experiences?${params.toString()}`
        );
        if (active) setExperiences(res.experiences);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [category, query]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] font-semibold text-[#10263A]">
          Local Experiences &amp; Hidden Gems
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F] mt-1">
          Slow Travel, Regional Kitchens &amp; Lesser-Known Trails
        </h1>
        <p className="text-sm text-slate-600 mt-2 max-w-2xl">
          TripSaathi separates editorial cultural recommendations from sample partner-style activity estimates so you always know what is editorial guidance versus an estimated local service cost.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {EXPERIENCE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                category === cat
                  ? 'bg-[#07111F] text-[#D6B779]'
                  : 'bg-white border border-[#E5DFD3] text-slate-700 hover:border-[#D6B779]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <label htmlFor="exp-search" className="sr-only">
            Search local experiences
          </label>
          <input
            id="exp-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city, food, trail..."
            className="w-full min-h-[42px] pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-teal-600"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : experiences.length === 0 ? (
        <div className="p-10 bg-white border border-slate-200 rounded-xl text-center space-y-2">
          <p className="font-display text-xl font-semibold text-[#0B1B32]">No experiences matched</p>
          <p className="text-sm text-slate-600">Try another keyword or reset the category filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {experiences.map((exp) => (
            <article
              key={exp.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <p className="text-xs text-slate-500 font-medium">
                  {exp.category} &middot; {exp.destination_name}, {exp.state}
                </p>
                <h2 className="font-display text-xl font-semibold text-[#0B1B32] leading-snug">
                  {exp.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">{exp.description}</p>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    {exp.source_type === 'editorial_recommendation'
                      ? 'Editorial Recommendation'
                      : 'Sample Local Listing'}
                  </span>
                  <span className="font-mono font-semibold text-[#0B1B32] tabular-nums">
                    Est. {formatInr(exp.estimated_cost)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">Suggested: {exp.best_slot}</span>
                  <div className="flex items-center gap-3">
                    <a
                      href={`/destinations/${exp.destination_slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/destinations/${exp.destination_slug}`);
                      }}
                      className="font-semibold text-slate-700 hover:text-[#0B1B32]"
                    >
                      Destination
                    </a>
                    {exp.destination_id > 0 && (
                      <button
                        type="button"
                        onClick={() => onPlanDestination(exp.destination_id)}
                        className="font-semibold text-teal-700 hover:text-teal-800"
                      >
                        Add to Plan
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
