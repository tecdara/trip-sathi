import { useEffect, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { ArrowRight, Compass, Globe2, MapPin, Search } from 'lucide-react';
import { DestinationCard } from '../components/DestinationCard';
import { DestinationImage } from '../components/DestinationImage';
import {
  IMG_BACKWATERS_KERALA,
  IMG_BEACHES_GOA,
  IMG_HERITAGE_JAIPUR,
  IMG_HERO_UDAIPUR,
  IMG_MOUNTAINS_LADAKH,
  IMG_SPIRITUAL_VARANASI,
} from '../data/destinationsData';
import { INDIA_REGIONS } from '../data/indiaTerritoriesData';
import type { AdministrativeTerritory, Destination, DiscoveryCategory, IndiaRegion } from '../lib/types';

interface HomePageProps {
  destinations: Destination[];
  territories: AdministrativeTerritory[];
  loading: boolean;
  favoriteIds: Set<number>;
  onToggleFavorite: (destinationId: number) => void;
  onNavigate: (path: string) => void;
  onPlanDestination: (destinationId: number) => void;
}

const HERO_SLIDES = [
  {
    src: IMG_HERO_UDAIPUR,
    alt: 'Udaipur palace architecture glowing along Lake Pichola at dusk',
    caption: 'Udaipur, Rajasthan · Heritage Lake Citadels',
  },
  {
    src: IMG_MOUNTAINS_LADAKH,
    alt: 'High-altitude Himalayan valley and glacial river in Ladakh',
    caption: 'Leh & Ladakh · Himalayan Passes',
  },
  {
    src: IMG_BACKWATERS_KERALA,
    alt: 'Wooden houseboat gliding across misty Kerala backwaters at sunrise',
    caption: 'Alleppey, Kerala · Quiet Backwaters',
  },
  {
    src: IMG_BEACHES_GOA,
    alt: 'Golden Arabian Sea coastline framed by palm groves in South Goa',
    caption: 'Palolem & Andamans · Coastal Sanctuaries',
  },
];

const CURATED_COLLECTIONS: Array<{ name: DiscoveryCategory; subtitle: string }> = [
  { name: 'Luxury escapes', subtitle: 'Lake palaces, coral atolls & quiet heritage stays' },
  { name: 'Heritage', subtitle: 'Royal fortresses, stepwells & centuries-old carvings' },
  { name: 'Mountains', subtitle: 'High Himalayan passes, misty valleys & monasteries' },
  { name: 'Beaches', subtitle: 'Turquoise lagoons, Konkan coves & white-sand bays' },
  { name: 'Cultural', subtitle: 'Living handlooms, classical arts & heritage quarters' },
  { name: 'Wildlife', subtitle: 'Sal forest reserves, wetlands & highland parks' },
  { name: 'Food tourism', subtitle: 'Regional royal kitchens, spice trails & night bazaars' },
  { name: 'Weekend trips', subtitle: 'Effortless 2–3 day coastal, fort & ridge retreats' },
];

const TESTIMONIALS = [
  {
    name: 'Rohan Deshmukh',
    role: 'B.Tech Final Year Student, Pune',
    outcome: 'Planned a 4-day Hampi & Gokarna rail route under ₹11,500 per person',
    quote:
      'Instead of guessing transport and food costs across spreadsheets, TripSaathi broke down our group expenses per head and scheduled our morning fort visits cleanly.',
  },
  {
    name: 'Meera & Siddharth Nair',
    role: 'Family Travellers, Kochi',
    outcome: 'Organized a balanced 5-day Udaipur & Jaipur journey for parents and kids',
    quote:
      'The multi-destination itinerary kept three unhurried stops per day and let us export an offline printable travel dossier for our entire family.',
  },
  {
    name: 'Kavya Sharma',
    role: 'Solo Photographer, Jaipur',
    outcome: 'Mapped sunrise viewpoints across Arunachal Pradesh and Spiti',
    quote:
      'Switching to the satellite and terrain map helped me verify mountain ridge elevations before choosing dawn viewpoints.',
  },
];

export function HomePage({
  destinations,
  territories,
  loading,
  favoriteIds,
  onToggleFavorite,
  onNavigate,
  onPlanDestination,
}: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [slideIdx, setSlideIdx] = useState(0);
  const [activeRegion, setActiveRegion] = useState<IndiaRegion>('North');

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const popularDestinations = destinations
    .filter((d) => d.is_luxury_escape || d.is_featured)
    .slice(0, 6);
  const escapeDestinations = destinations.filter((d) => d.is_trending).slice(0, 3);
  const regionTerritories = territories.filter((t) => t.region === activeRegion).slice(0, 6);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    onNavigate(q ? `/destinations?q=${encodeURIComponent(q)}` : '/destinations');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-[#F8F5EF] text-[#07111F]">
        {/* 1. Full-Screen Cinematic Destination Hero */}
        <section className="relative bg-[#07111F] text-white min-h-[84vh] flex items-center overflow-hidden">
          <div className="absolute inset-0">
            {HERO_SLIDES.map((slide, idx) => (
              <div
                key={slide.caption}
                className={`absolute inset-0 transition-opacity duration-1000 ${
                  idx === slideIdx ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                <DestinationImage
                  src={slide.src}
                  alt={slide.alt}
                  title={slide.caption}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-[#07111F] via-[#07111F]/65 to-[#07111F]/45" />
          </div>

          <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="max-w-3xl"
            >
              <p className="text-xs sm:text-sm uppercase tracking-[0.22em] font-medium text-[#D6B779] mb-4">
                Discover. Plan. Explore. &middot; All 28 States &amp; 8 Union Territories
              </p>
              <h1 className="font-display text-4xl sm:text-6xl lg:text-[64px] font-bold leading-[1.06] tracking-tight text-white [text-wrap:balance]">
                India, Beyond Imagination.
              </h1>
              <p className="mt-5 text-base sm:text-xl text-[#E5DFD3] leading-relaxed max-w-2xl font-normal">
                Discover extraordinary places. Experience unforgettable journeys.
              </p>

              {/* Hero CTAs */}
              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('/india')}
                  className="px-6 py-3.5 min-h-[48px] bg-[#D6B779] hover:bg-[#E2C994] text-[#07111F] text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Globe2 className="w-4 h-4" /> Explore India
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/planner')}
                  className="px-6 py-3.5 min-h-[48px] bg-[#10263A]/90 hover:bg-[#10263A] border border-[#D6B779]/50 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  Plan My Journey <ArrowRight className="w-4 h-4 text-[#D6B779]" />
                </button>
              </div>
            </motion.div>

            {/* Luxury Destination Search Bar */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.12 }}
              className="mt-10 max-w-4xl bg-white/95 backdrop-blur-md rounded-xl p-3 shadow-2xl border border-[#D6B779]/30"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-[#8D9BA9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <label htmlFor="hero-search-input" className="sr-only">
                    Search destinations, Indian states, union territories, or attractions
                  </label>
                  <input
                    id="hero-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Udaipur, Tawang, Lakshadweep, Hampi, stepwells..."
                    className="w-full min-w-0 min-h-[48px] pl-10 pr-4 py-2.5 rounded-lg bg-[#F8F5EF] border border-[#E5DFD3] text-sm text-[#07111F] placeholder:text-slate-500 focus:outline-none focus:border-[#07111F] focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-3 min-h-[48px] bg-[#07111F] hover:bg-[#10263A] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Search Destinations
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/map')}
                  className="px-4 py-3 min-h-[48px] bg-[#F8F5EF] hover:bg-[#EFECE4] border border-[#E5DFD3] text-[#07111F] text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <MapPin className="w-4 h-4 text-[#10263A]" /> Satellite Map
                </button>
              </form>
            </motion.div>

            {/* Slide Caption & Minimal Selector */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#E5DFD3]">
              <p className="font-medium tracking-wide">{HERO_SLIDES[slideIdx].caption}</p>
              <div className="flex items-center gap-2" role="tablist" aria-label="Featured hero scenes">
                {HERO_SLIDES.map((s, i) => (
                  <button
                    key={s.caption}
                    type="button"
                    aria-label={`View ${s.caption}`}
                    onClick={() => setSlideIdx(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === slideIdx ? 'w-8 bg-[#D6B779]' : 'w-2.5 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Key Metrics Strip */}
        <section className="bg-white border-b border-[#E5DFD3]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-5 sm:gap-6">
            <div className="min-w-0">
              <p className="font-mono text-base sm:text-2xl font-semibold text-[#07111F] tabular-nums leading-snug">
                28 States &middot; 8 UTs
              </p>
              <p className="text-xs text-slate-600 mt-1">Complete classified India Atlas</p>
            </div>
            <div className="min-w-0">
              <p className="font-mono text-base sm:text-2xl font-semibold text-[#07111F] tabular-nums leading-snug">
                {destinations.length || 50} Destinations
              </p>
              <p className="text-xs text-slate-600 mt-1">230+ mapped landmarks &amp; hidden gems</p>
            </div>
            <div className="min-w-0">
              <p className="font-mono text-base sm:text-2xl font-semibold text-[#07111F] tabular-nums leading-snug">
                4 Map Modes
              </p>
              <p className="text-xs text-slate-600 mt-1">Satellite, Hybrid, Terrain &amp; Street</p>
            </div>
            <div className="min-w-0">
              <p className="font-mono text-base sm:text-2xl font-semibold text-[#07111F] tabular-nums leading-snug">
                5 Travel Styles
              </p>
              <p className="text-xs text-slate-600 mt-1">Backpacker to Luxury multi-city planning</p>
            </div>
          </div>
        </section>

        {/* 3. Curated Luxury Destinations */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#8D9BA9] font-semibold">
                Curated Collection
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F] mt-1">
                Curated Luxury &amp; Signature Destinations
              </h2>
              <p className="text-sm text-slate-600 mt-2 max-w-2xl">
                Handpicked palaces, alpine valleys, backwaters, and island sanctuaries with transparent daily estimates and mapped local stops.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/destinations')}
              className="px-4 py-2.5 text-sm font-semibold text-[#07111F] bg-white border border-[#D6B779] hover:bg-[#D6B779]/15 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Explore All {destinations.length || 50} Destinations
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-96 bg-white border border-[#E5DFD3] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {popularDestinations.map((dest) => (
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
        </section>

        {/* 4. Complete India Explorer Preview (All 7 Regions, 28 States & 8 UTs) */}
        <section className="bg-[#07111F] text-white py-16 lg:py-20 border-y border-[#D6B779]/20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#D6B779] font-semibold">
                  Complete Geographical Coverage
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                  Every Indian State &amp; Union Territory
                </h2>
                <p className="text-sm text-[#8D9BA9] mt-2 max-w-2xl">
                  Browse dedicated travel guides across all 28 States and 8 Union Territories—strictly classified by administrative status and regional heritage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/india')}
                className="px-5 py-2.5 min-h-[42px] bg-[#D6B779] hover:bg-[#E2C994] text-[#07111F] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto inline-flex items-center gap-2"
              >
                Open Full India Explorer <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Region Tabs */}
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Indian regions">
              {INDIA_REGIONS.map((reg) => (
                <button
                  key={reg.slug}
                  type="button"
                  onClick={() => setActiveRegion(reg.name)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                    activeRegion === reg.name
                      ? 'bg-[#D6B779] text-[#07111F]'
                      : 'bg-[#10263A] text-slate-200 border border-white/10 hover:border-[#D6B779]/50'
                  }`}
                >
                  {reg.name} India
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {regionTerritories.map((territory) => (
                <a
                  key={territory.slug}
                  href={`/india/${territory.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/india/${territory.slug}`);
                  }}
                  className="p-5 rounded-xl bg-[#10263A]/85 border border-white/10 hover:border-[#D6B779]/70 transition-colors flex flex-col justify-between gap-3 group"
                >
                  <div>
                    <p className="text-xs text-[#D6B779] font-medium">
                      {territory.territory_type} &middot; Capital: {territory.capital}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-white mt-1 group-hover:text-[#D6B779] transition-colors">
                      {territory.name}
                    </h3>
                    <p className="text-xs text-[#CBD5E1] mt-2 line-clamp-2 leading-relaxed">
                      {territory.intro}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-[#8D9BA9]">
                    <span className="tabular-nums">
                      {territory.attraction_count ?? 5}+ attractions &middot; {territory.best_season}
                    </span>
                    <span className="text-[#D6B779] font-semibold">Explore &rarr;</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Category & Journey Discovery (Heritage, Mountains, Coastal, Cultural, Food, Wildlife) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#8D9BA9] font-semibold">
                Curated Themes
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F] mt-1">
                Journeys by Landscape &amp; Craft
              </h2>
            </div>
            <a
              href="/destinations"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/destinations');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#10263A] hover:text-[#07111F] whitespace-nowrap"
            >
              All 11 discovery filters <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            {CURATED_COLLECTIONS.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => onNavigate(`/destinations?category=${encodeURIComponent(cat.name)}`)}
                className="text-left p-5 bg-white border border-[#E5DFD3] hover:border-[#D6B779] rounded-xl transition-colors card-lift group"
              >
                <p className="font-display text-lg font-semibold text-[#07111F] group-hover:text-[#10263A]">
                  {cat.name}
                </p>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{cat.subtitle}</p>
              </button>
            ))}
          </div>

          {/* Editorial Luxury Split: Heritage, Mountain, Coastal, Hidden Gems */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-10 items-stretch">
            <div className="lg:col-span-7 relative rounded-xl overflow-hidden min-h-[340px] border border-[#E5DFD3]">
              <DestinationImage
                src={IMG_BACKWATERS_KERALA}
                alt="Kerala backwaters wooden boat at dawn"
                title="Hidden Gems & Cultural Experiences"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#07111F]/95 via-[#07111F]/40 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                <p className="text-xs uppercase tracking-[0.18em] text-[#D6B779] font-medium">
                  Hidden Gems &amp; Cultural Experiences
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-bold mt-1.5">
                  Quiet Canals, Ancient Stepwells &amp; Living Craft Guilds
                </h3>
                <p className="text-sm text-[#E5DFD3] mt-2 max-w-xl">
                  Go beyond postcard itineraries with curated regional food trails, dawn photography ridges, and local artisan lanes.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/experiences')}
                    className="px-4 py-2.5 bg-[#D6B779] hover:bg-[#E2C994] text-[#07111F] text-sm font-semibold rounded-lg transition-colors min-h-[42px]"
                  >
                    Explore Hidden Gems
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/map')}
                    className="px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/25 text-sm font-semibold rounded-lg transition-colors min-h-[42px]"
                  >
                    View Satellite Atlas
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-rows-3 gap-4">
              <div className="relative rounded-xl overflow-hidden border border-[#E5DFD3] min-h-[105px]">
                <DestinationImage
                  src={IMG_HERITAGE_JAIPUR}
                  alt="Amber Fort Jaipur sandstone archways"
                  title="Heritage Journeys"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#07111F]/90 via-[#07111F]/55 to-transparent p-5 flex flex-col justify-center text-white">
                  <p className="text-xs text-[#D6B779]">Heritage Journeys</p>
                  <h4 className="font-display text-xl font-bold mt-0.5">Jaipur, Hampi &amp; Khajuraho</h4>
                  <button
                    type="button"
                    onClick={() => onNavigate('/destinations?category=Heritage')}
                    className="mt-2 text-xs font-semibold text-white underline underline-offset-4 self-start hover:text-[#D6B779]"
                  >
                    Filter Heritage Circuits &rarr;
                  </button>
                </div>
              </div>

              <div className="relative rounded-xl overflow-hidden border border-[#E5DFD3] min-h-[105px]">
                <DestinationImage
                  src={IMG_MOUNTAINS_LADAKH}
                  alt="Leh Ladakh mountain river valley"
                  title="Mountain Retreats"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#07111F]/90 via-[#07111F]/55 to-transparent p-5 flex flex-col justify-center text-white">
                  <p className="text-xs text-[#D6B779]">Mountain Retreats</p>
                  <h4 className="font-display text-xl font-bold mt-0.5">Ladakh, Tawang &amp; Spiti</h4>
                  <button
                    type="button"
                    onClick={() => onNavigate('/destinations?category=Mountains')}
                    className="mt-2 text-xs font-semibold text-white underline underline-offset-4 self-start hover:text-[#D6B779]"
                  >
                    Filter Mountain Retreats &rarr;
                  </button>
                </div>
              </div>

              <div className="relative rounded-xl overflow-hidden border border-[#E5DFD3] min-h-[105px]">
                <DestinationImage
                  src={IMG_SPIRITUAL_VARANASI}
                  alt="Varanasi ghats and coastal horizons"
                  title="Coastal & Sacred Escapes"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#07111F]/90 via-[#07111F]/55 to-transparent p-5 flex flex-col justify-center text-white">
                  <p className="text-xs text-[#D6B779]">Coastal &amp; Island Escapes</p>
                  <h4 className="font-display text-xl font-bold mt-0.5">Goa, Andamans &amp; Lakshadweep</h4>
                  <button
                    type="button"
                    onClick={() => onNavigate('/destinations?category=Beaches')}
                    className="mt-2 text-xs font-semibold text-white underline underline-offset-4 self-start hover:text-[#D6B779]"
                  >
                    Explore Coastal Escapes &rarr;
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. India's Most Beautiful Escapes */}
        <section className="bg-white border-y border-[#E5DFD3] py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#8D9BA9] font-semibold">
                  Seasonal Highlights
                </p>
                <h2 className="font-display text-3xl font-bold text-[#07111F] mt-1">
                  India&rsquo;s Most Beautiful Escapes
                </h2>
              </div>
              <a
                href="/map"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/map');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#10263A] hover:text-[#07111F] whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-[#D6B779]" /> Open Interactive Satellite Map
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {escapeDestinations.map((dest) => (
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
          </div>
        </section>

        {/* 7. Personalized Trip Planning Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs uppercase tracking-[0.2em] text-[#8D9BA9] font-semibold">
                Intelligent Trip Concierge
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F] [text-wrap:balance]">
                Personalized Planning From Backpacker to Luxury
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Combine primary and secondary stops across India into one cohesive route, calibrate budgets across 7 transparent INR categories, and keep your itinerary saved privately.
              </p>
              <div className="pt-3 space-y-4 border-t border-[#E5DFD3]">
                <div>
                  <h3 className="text-sm font-semibold text-[#07111F]">Multi-Destination Routes</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Pair neighbouring gems—such as Udaipur with Jaipur, or Leh with Nubra—for balanced intercity pacing.
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#07111F]">Satellite, Hybrid &amp; Terrain Cartography</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Inspect real aerial topography, regional clusters, and exact attraction pins before leaving home.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-6 bg-white border border-[#E5DFD3] rounded-xl space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#07111F] text-[#D6B779] flex items-center justify-center font-mono font-semibold text-sm">
                  01
                </div>
                <h3 className="font-display text-xl font-semibold text-[#07111F]">
                  Choose Route &amp; Style
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Select your starting city, primary &amp; secondary stops, dates, and style from Backpacker to Luxury.
                </p>
              </div>
              <div className="p-6 bg-white border border-[#E5DFD3] rounded-xl space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#07111F] text-[#D6B779] flex items-center justify-center font-mono font-semibold text-sm">
                  02
                </div>
                <h3 className="font-display text-xl font-semibold text-[#07111F]">
                  Review Day &amp; Budget Plan
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Explore day-wise slots, travel tips, and adjustable 7-category estimates in INR.
                </p>
              </div>
              <div className="p-6 bg-white border border-[#E5DFD3] rounded-xl space-y-3">
                <div className="w-10 h-10 rounded-lg bg-[#07111F] text-[#D6B779] flex items-center justify-center font-mono font-semibold text-sm">
                  03
                </div>
                <h3 className="font-display text-xl font-semibold text-[#07111F]">
                  Save &amp; Export PDF
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Save to My Trips, customize activities anytime, or print a clean offline dossier.
                </p>
              </div>

              <div className="sm:col-span-3 p-6 bg-[#07111F] text-white rounded-xl border border-[#D6B779]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-semibold text-white">
                    Begin Designing Your Indian Journey
                  </h3>
                  <p className="text-sm text-[#8D9BA9] mt-1">
                    Instant deterministic itinerary generation with optional AI travel notes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/planner')}
                  className="px-5 py-2.5 bg-[#D6B779] hover:bg-[#E2C994] text-[#07111F] font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center gap-2"
                >
                  <Compass className="w-4 h-4" /> Plan My Journey
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Attributable Traveller Stories */}
        <section className="bg-white border-t border-[#E5DFD3] py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-xs uppercase tracking-[0.2em] text-[#8D9BA9] font-semibold">
                Traveller Perspectives
              </p>
              <h2 className="font-display text-3xl font-bold text-[#07111F] mt-1">
                Crafted for Real Indian Journeys
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {TESTIMONIALS.map((t) => (
                <blockquote
                  key={t.name}
                  className="p-6 bg-[#F8F5EF] border border-[#E5DFD3] rounded-xl flex flex-col justify-between space-y-4"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#10263A]">{t.outcome}</p>
                    <p className="text-sm text-slate-700 leading-relaxed mt-3">&ldquo;{t.quote}&rdquo;</p>
                  </div>
                  <footer className="pt-4 border-t border-[#E5DFD3]">
                    <p className="text-sm font-semibold text-[#07111F]">{t.name}</p>
                    <p className="text-xs text-slate-500">{t.role}</p>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}
