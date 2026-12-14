import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import { BudgetPanel } from '../components/BudgetPanel';
import { apiRequest } from '../lib/api';
import { calculateTripBudget } from '../lib/plannerEngine';
import { formatInr, validateTripPlanInput } from '../lib/validation';
import { useAuth } from '../context/AuthContext';
import type {
  AccommodationPreference,
  BudgetBreakdown,
  Destination,
  InterestTag,
  TransportPreference,
  TravelStyle,
  TripActivity,
  TripDay,
} from '../lib/types';

interface PlannerPageProps {
  destinations: Destination[];
  initialDestinationId?: number | null;
  onNavigate: (path: string) => void;
  onSavedTrip: (tripId: number) => void;
}

const TRAVEL_STYLES: TravelStyle[] = ['Backpacker', 'Budget', 'Comfort', 'Premium', 'Luxury'];
const ALL_INTERESTS: InterestTag[] = [
  'Adventure',
  'Nature',
  'Food',
  'Historical places',
  'Photography',
  'Shopping',
  'Culture',
  'Religious tourism',
  'Relaxation',
];
const ACCOMMODATION_OPTIONS: AccommodationPreference[] = [
  'Hostel / Homestay',
  '3-Star Boutique',
  '4-Star Resort',
  '5-Star Heritage',
];
const TRANSPORT_OPTIONS: TransportPreference[] = [
  'Train / Bus',
  'Flight + Cab',
  'Self-Drive / Bike',
  'Private Chauffeur',
];

function addDaysIso(baseIso: string, addDays: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + addDays);
  return dt.toISOString().slice(0, 10);
}

export function PlannerPage({
  destinations,
  initialDestinationId,
  onNavigate,
  onSavedTrip,
}: PlannerPageProps) {
  const { user } = useAuth();

  const defaultStart = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return addDaysIso(today, 14);
  }, []);

  const [destinationId, setDestinationId] = useState<number>(
    initialDestinationId || destinations[0]?.id || 1
  );
  const [secondaryIds, setSecondaryIds] = useState<number[]>([]);
  const [secondaryPickerId, setSecondaryPickerId] = useState<string>('');
  const [routeSummary, setRouteSummary] = useState<string>('');
  const [tripTitle, setTripTitle] = useState('');
  const [startingCity, setStartingCity] = useState(user?.home_city || 'New Delhi');
  const [departureDate, setDepartureDate] = useState(defaultStart);
  const [returnDate, setReturnDate] = useState(addDaysIso(defaultStart, 4));
  const [travellersCount, setTravellersCount] = useState(2);
  const [totalBudget, setTotalBudget] = useState(35000);
  const [travelStyle, setTravelStyle] = useState<TravelStyle>('Comfort');
  const [interests, setInterests] = useState<InterestTag[]>(['Culture', 'Food', 'Photography']);
  const [accommodationPref, setAccommodationPref] = useState<AccommodationPreference>('3-Star Boutique');
  const [transportPref, setTransportPref] = useState<TransportPreference>('Train / Bus');

  const [generatedDays, setGeneratedDays] = useState<TripDay[]>([]);
  const [customOverrides, setCustomOverrides] = useState<Partial<BudgetBreakdown>>({});
  const [numDays, setNumDays] = useState<number>(5);
  const [hasGenerated, setHasGenerated] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiTips, setAiTips] = useState<string[]>([]);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Activity editing / adding state
  const [addingToDay, setAddingToDay] = useState<number | null>(null);
  const [newAct, setNewAct] = useState({
    title: '',
    suggested_time: '02:00 PM – 04:00 PM',
    description: '',
    estimated_expense: 300,
    location_name: '',
    category: 'Culture',
  });
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<TripActivity | null>(null);

  useEffect(() => {
    if (initialDestinationId) {
      setDestinationId(initialDestinationId);
    } else if (!destinationId && destinations[0]?.id) {
      setDestinationId(destinations[0].id);
    }
  }, [initialDestinationId, destinations, destinationId]);

  const selectedDestination = useMemo(
    () => destinations.find((d) => d.id === destinationId) ?? destinations[0],
    [destinations, destinationId]
  );

  const secondaryDestinations = useMemo(
    () =>
      secondaryIds
        .map((id) => destinations.find((d) => d.id === id))
        .filter((d): d is Destination => Boolean(d)),
    [destinations, secondaryIds]
  );

  const liveBudget = useMemo(() => {
    const stops = [selectedDestination, ...secondaryDestinations].filter((d): d is Destination => Boolean(d));
    const daily =
      stops.length > 0
        ? Math.round(stops.reduce((s, d) => s + d.estimated_daily_budget, 0) / stops.length)
        : 2600;
    return calculateTripBudget({
      destinationDailyBudget: daily,
      numDays,
      travellersCount,
      userBudget: totalBudget,
      travelStyle,
      accommodationPref,
      transportPref,
      customOverrides,
    });
  }, [
    selectedDestination,
    secondaryDestinations,
    numDays,
    travellersCount,
    totalBudget,
    travelStyle,
    accommodationPref,
    transportPref,
    customOverrides,
  ]);

  const toggleInterest = (tag: InterestTag) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setFormError(null);
    setActionMsg(null);
    setAiTips([]);
    setAiNotice(null);

    const check = validateTripPlanInput({
      destinationId,
      startingCity,
      departureDate,
      returnDate,
      travellersCount,
      totalBudget,
      interests,
    });

    if (!check.valid) {
      setFormError(Object.values(check.errors)[0]);
      return;
    }

    setGenerating(true);
    try {
      const res = await apiRequest<{
        destination: Destination;
        secondaryDestinations?: Destination[];
        routeSummary?: string;
        numDays: number;
        days: TripDay[];
      }>('/api/planner/generate', {
        method: 'POST',
        body: JSON.stringify({
          destination_id: destinationId,
          secondary_destination_ids: secondaryIds,
          starting_city: startingCity,
          departure_date: departureDate,
          return_date: returnDate,
          travellers_count: travellersCount,
          total_budget: totalBudget,
          travel_style: travelStyle,
          interests,
          accommodation_pref: accommodationPref,
          transport_pref: transportPref,
        }),
      });

      setGeneratedDays(res.days);
      setNumDays(res.numDays);
      setRouteSummary(res.routeSummary ?? '');
      setCustomOverrides({});
      setHasGenerated(true);
      if (!tripTitle) {
        const label =
          secondaryDestinations.length > 0
            ? `${res.destination.name} & ${secondaryDestinations[0].name}`
            : res.destination.name;
        setTripTitle(`${label} ${res.numDays}-Day Journey`);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to generate itinerary.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenerateDay = async (dayNumber: number) => {
    try {
      const res = await apiRequest<{ day: TripDay }>('/api/planner/regenerate-day', {
        method: 'POST',
        body: JSON.stringify({
          destination_id: destinationId,
          secondary_destination_ids: secondaryIds,
          day_number: dayNumber,
          total_days: numDays,
          starting_city: startingCity,
          travel_style: travelStyle,
          interests,
          travellers_count: travellersCount,
          seed_offset: Math.floor(Math.random() * 6) + dayNumber,
        }),
      });
      setGeneratedDays((prev) =>
        prev.map((d) => (d.day_number === dayNumber ? res.day : d))
      );
      setActionMsg({ type: 'success', text: `Day ${dayNumber} schedule refreshed.` });
    } catch (err) {
      setActionMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to regenerate day.',
      });
    }
  };

  const handleAddActivity = (dayNumber: number) => {
    if (!newAct.title.trim()) return;
    setGeneratedDays((prev) =>
      prev.map((d) => {
        if (d.day_number !== dayNumber) return d;
        const nextAct: TripActivity = {
          day_number: dayNumber,
          sort_order: d.activities.length + 1,
          title: newAct.title.trim(),
          description: newAct.description.trim() || 'Custom planned stop.',
          suggested_time: newAct.suggested_time.trim() || 'Flexible',
          estimated_expense: Math.max(0, Number(newAct.estimated_expense) || 0),
          location_name: newAct.location_name.trim() || selectedDestination?.name || '',
          category: newAct.category,
        };
        return { ...d, activities: [...d.activities, nextAct] };
      })
    );
    setAddingToDay(null);
    setNewAct({
      title: '',
      suggested_time: '02:00 PM – 04:00 PM',
      description: '',
      estimated_expense: 300,
      location_name: '',
      category: 'Culture',
    });
  };

  const handleMoveActivity = (dayNumber: number, index: number, dir: -1 | 1) => {
    setGeneratedDays((prev) =>
      prev.map((d) => {
        if (d.day_number !== dayNumber) return d;
        const target = index + dir;
        if (target < 0 || target >= d.activities.length) return d;
        const copy = [...d.activities];
        const [item] = copy.splice(index, 1);
        copy.splice(target, 0, item);
        return {
          ...d,
          activities: copy.map((a, idx) => ({ ...a, sort_order: idx + 1 })),
        };
      })
    );
  };

  const handleRemoveActivity = (dayNumber: number, index: number) => {
    setGeneratedDays((prev) =>
      prev.map((d) => {
        if (d.day_number !== dayNumber) return d;
        return {
          ...d,
          activities: d.activities
            .filter((_, i) => i !== index)
            .map((a, idx) => ({ ...a, sort_order: idx + 1 })),
        };
      })
    );
  };

  const handleSaveEditActivity = (dayNumber: number, index: number) => {
    if (!editDraft || !editDraft.title.trim()) return;
    setGeneratedDays((prev) =>
      prev.map((d) => {
        if (d.day_number !== dayNumber) return d;
        return {
          ...d,
          activities: d.activities.map((a, i) => (i === index ? editDraft : a)),
        };
      })
    );
    setEditingKey(null);
    setEditDraft(null);
  };

  const handleFetchOptionalAiTips = async () => {
    if (!selectedDestination) return;
    setLoadingAi(true);
    setAiNotice(null);
    try {
      const res = await apiRequest<{ available: boolean; tips: string[]; message?: string }>(
        '/api/planner/enhance',
        {
          method: 'POST',
          body: JSON.stringify({
            destination_name: selectedDestination.name,
            travel_style: travelStyle,
            interests,
          }),
        }
      );
      if (res.available && res.tips.length > 0) {
        setAiTips(res.tips);
      } else {
        setAiNotice(res.message || 'Optional AI tips are currently unavailable.');
      }
    } catch {
      setAiNotice('Optional AI tips are unavailable; your core itinerary remains ready.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSaveTrip = async () => {
    setActionMsg(null);
    if (!user) {
      setActionMsg({
        type: 'error',
        text: 'Please sign in or register to save trips to your personal dashboard.',
      });
      return;
    }
    if (!hasGenerated || generatedDays.length === 0) {
      setActionMsg({ type: 'error', text: 'Generate your itinerary first before saving.' });
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest<{ trip: { id: number } }>('/api/trips', {
        method: 'POST',
        body: JSON.stringify({
          destination_id: destinationId,
          secondary_destinations: secondaryDestinations.map((d) => d.name),
          route_summary: routeSummary,
          title: tripTitle.trim() || `${selectedDestination?.name ?? 'India'} Journey`,
          starting_city: startingCity,
          departure_date: departureDate,
          return_date: returnDate,
          travellers_count: travellersCount,
          total_budget: totalBudget,
          travel_style: travelStyle,
          interests,
          accommodation_pref: accommodationPref,
          transport_pref: transportPref,
          budget_breakdown: liveBudget.breakdown,
          estimated_total_cost: liveBudget.totalEstimatedCost,
          days: generatedDays,
        }),
      });
      onSavedTrip(res.trip.id);
    } catch (err) {
      setActionMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save trip.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="no-print flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] font-semibold text-[#10263A]">
            Luxury Trip Concierge &amp; Multi-Stop Engine
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F] mt-1">
            Plan Your Personalized Journey
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Design single-city or multi-destination itineraries from Backpacker to Luxury, inspect day-wise routes, and calibrate transparent INR budgets.
          </p>
        </div>

        {hasGenerated && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] px-4 py-2 border border-[#E5DFD3] bg-white hover:bg-[#F8F5EF] text-[#07111F] text-sm font-semibold rounded-lg inline-flex items-center gap-2"
            >
              <Printer className="w-4 h-4" /> Print / Export PDF
            </button>
            <button
              type="button"
              onClick={handleSaveTrip}
              disabled={saving}
              className="min-h-[42px] px-4 py-2 bg-[#D6B779] hover:bg-[#E2C994] text-[#07111F] text-sm font-semibold rounded-lg inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save to My Trips'}
            </button>
          </div>
        )}
      </div>

      {/* Form Configuration */}
      <form
        onSubmit={handleGenerate}
        className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        noValidate
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="plan-dest" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Destination
            </label>
            <select
              id="plan-dest"
              value={destinationId}
              onChange={(e) => {
                setDestinationId(Number(e.target.value));
                setTripTitle('');
              }}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-teal-600"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.state})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="plan-start-city" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Starting City
            </label>
            <input
              id="plan-start-city"
              type="text"
              value={startingCity}
              onChange={(e) => setStartingCity(e.target.value)}
              placeholder="e.g. Pune, Delhi, Bengaluru"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="plan-dep-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Departure Date
            </label>
            <input
              id="plan-dep-date"
              type="date"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="plan-ret-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Return Date
            </label>
            <input
              id="plan-ret-date"
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="plan-travellers" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Travellers
            </label>
            <input
              id="plan-travellers"
              type="number"
              min={1}
              max={25}
              value={travellersCount}
              onChange={(e) => setTravellersCount(Math.max(1, Number(e.target.value) || 1))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="plan-budget" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Total Group Budget (INR)
            </label>
            <input
              id="plan-budget"
              type="number"
              min={1000}
              step={500}
              value={totalBudget}
              onChange={(e) => setTotalBudget(Math.max(0, Number(e.target.value) || 0))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="plan-stay" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Accommodation Preference
            </label>
            <select
              id="plan-stay"
              value={accommodationPref}
              onChange={(e) => setAccommodationPref(e.target.value as AccommodationPreference)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-teal-600"
            >
              {ACCOMMODATION_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="plan-transport" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Transport Preference
            </label>
            <select
              id="plan-transport"
              value={transportPref}
              onChange={(e) => setTransportPref(e.target.value as TransportPreference)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-teal-600"
            >
              {TRANSPORT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Optional Multi-Destination Journey Extension */}
        <div className="pt-2 border-t border-[#EFECE4] space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-[#07111F]">
                Multi-Destination Journey (Optional — add up to 2 extra stops)
              </span>
              <p className="text-xs text-slate-500">
                Combine nearby regions into a continuous circuit with dedicated transfer pacing.
              </p>
            </div>
            {secondaryIds.length < 2 && (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Add secondary destination stop"
                  value={secondaryPickerId}
                  onChange={(e) => setSecondaryPickerId(e.target.value)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E5DFD3] text-xs bg-white focus:outline-none focus:border-[#07111F]"
                >
                  <option value="">Select additional destination...</option>
                  {destinations
                    .filter((d) => d.id !== destinationId && !secondaryIds.includes(d.id))
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.state})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const id = Number(secondaryPickerId);
                    if (id && !secondaryIds.includes(id) && id !== destinationId) {
                      setSecondaryIds((prev) => [...prev, id]);
                      setSecondaryPickerId('');
                    }
                  }}
                  className="min-h-[38px] px-3 py-1.5 bg-[#F8F5EF] border border-[#D6B779] text-[#07111F] text-xs font-semibold rounded-lg whitespace-nowrap"
                >
                  + Add Stop
                </button>
              </div>
            )}
          </div>

          {secondaryDestinations.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {secondaryDestinations.map((sec, idx) => (
                <span
                  key={sec.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#07111F] text-[#D6B779] text-xs font-medium"
                >
                  Stop {idx + 2}: {sec.name} ({sec.state})
                  <button
                    type="button"
                    aria-label={`Remove ${sec.name} from route`}
                    onClick={() => setSecondaryIds((prev) => prev.filter((id) => id !== sec.id))}
                    className="text-white/70 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-5">
            <span className="block text-xs font-semibold text-slate-700 mb-2">Travel Style</span>
            <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-3 gap-2">
              {TRAVEL_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setTravelStyle(style)}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    travelStyle === style
                      ? 'bg-[#07111F] text-[#D6B779]'
                      : 'bg-[#F8F5EF] border border-[#E5DFD3] text-[#07111F] hover:border-[#D6B779]'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Travel Interests (Select one or more)
            </span>
            <div className="flex flex-wrap gap-2">
              {ALL_INTERESTS.map((tag) => {
                const selected = interests.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleInterest(tag)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[#10263A] text-[#D6B779] border border-[#10263A]'
                        : 'bg-[#F8F5EF] border border-[#E5DFD3] text-[#07111F] hover:border-[#D6B779]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {formError && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800" role="alert">
            {formError}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#EFECE4]">
          <div className="flex-1 max-w-md">
            <label htmlFor="plan-title" className="block text-xs font-medium text-slate-600 mb-1">
              Trip Name (optional)
            </label>
            <input
              id="plan-title"
              type="text"
              value={tripTitle}
              onChange={(e) => setTripTitle(e.target.value)}
              placeholder={`${selectedDestination?.name ?? 'India'} Journey`}
              className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E5DFD3] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={generating}
            className="min-h-[46px] px-6 py-2.5 bg-[#07111F] hover:bg-[#10263A] text-[#D6B779] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {generating ? 'Generating Plan...' : hasGenerated ? 'Regenerate Complete Plan' : 'Generate Itinerary & Budget'}
          </button>
        </div>
      </form>

      {actionMsg && (
        <div
          className={`no-print p-4 rounded-xl border text-sm flex items-center justify-between gap-4 ${
            actionMsg.type === 'success'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
          role="status"
        >
          <span>{actionMsg.text}</span>
          {!user && actionMsg.type === 'error' && (
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-3.5 py-1.5 bg-[#0B1B32] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              Sign In Now
            </button>
          )}
        </div>
      )}

      {/* Generated Workspace */}
      {hasGenerated && selectedDestination && (
        <div className="print-sheet space-y-8">
          {/* Print Header Summary */}
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#10263A]">
                  {selectedDestination.name}, {selectedDestination.state}
                  {secondaryDestinations.length > 0
                    ? ` + ${secondaryDestinations.map((d) => d.name).join(' + ')}`
                    : ''}{' '}
                  &middot; {travelStyle} Style
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#07111F] mt-1">
                  {tripTitle || `${selectedDestination.name} ${numDays}-Day Itinerary`}
                </h2>
                <p className="text-sm text-slate-600 mt-1 tabular-nums">
                  From {startingCity} &middot; {departureDate} to {returnDate} ({numDays} days) &middot;{' '}
                  {travellersCount} {travellersCount === 1 ? 'traveller' : 'travellers'} &middot;{' '}
                  {accommodationPref} &middot; {transportPref}
                </p>
                {routeSummary && (
                  <p className="text-xs font-medium text-[#07111F] mt-2">
                    Suggested Route: <span className="font-mono">{routeSummary}</span>
                  </p>
                )}
              </div>
              <div className="no-print">
                <button
                  type="button"
                  onClick={handleFetchOptionalAiTips}
                  disabled={loadingAi}
                  className="px-3.5 py-2 border border-[#E5DFD3] hover:bg-[#F8F5EF] rounded-lg text-xs font-semibold text-[#07111F] inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#D6B779]" />
                  {loadingAi ? 'Checking AI Tips...' : 'Optional Local Tips'}
                </button>
              </div>
            </div>

            {selectedDestination.travel_tips && (
              <div className="pt-3 border-t border-[#EFECE4] text-xs text-slate-600">
                <span className="font-semibold text-[#07111F]">Travel Notes:</span>{' '}
                {selectedDestination.travel_tips}
                {secondaryDestinations.map((s) => ` · ${s.name}: ${s.travel_tips}`).join('')}
              </div>
            )}
          </div>

          {aiNotice && (
            <p className="no-print text-xs text-slate-600 bg-slate-100 border border-slate-200 rounded-lg px-4 py-2.5">
              {aiNotice}
            </p>
          )}

          {aiTips.length > 0 && (
            <div className="bg-teal-50/70 border border-teal-200 rounded-xl p-5 space-y-2">
              <h3 className="text-sm font-semibold text-teal-900">Additional Regional Notes</h3>
              <ul className="list-disc pl-5 text-sm text-teal-900 space-y-1">
                {aiTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Day-Wise Itinerary Column */}
            <div className="lg:col-span-7 space-y-6">
              {generatedDays.map((day) => (
                <section
                  key={day.day_number}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <h3 className="font-display text-xl font-bold text-[#0B1B32]">{day.title}</h3>
                    <div className="no-print flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRegenerateDay(day.day_number)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Regenerate Day
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingToDay(addingToDay === day.day_number ? null : day.day_number)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Stop
                      </button>
                    </div>
                  </div>

                  {/* Add Activity Inline Panel */}
                  {addingToDay === day.day_number && (
                    <div className="no-print p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          placeholder="Activity name"
                          value={newAct.title}
                          onChange={(e) => setNewAct({ ...newAct, title: e.target.value })}
                          className="px-3 py-2 rounded-md border border-slate-200 text-sm bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Time slot (e.g. 04:00 PM – 06:00 PM)"
                          value={newAct.suggested_time}
                          onChange={(e) => setNewAct({ ...newAct, suggested_time: e.target.value })}
                          className="px-3 py-2 rounded-md border border-slate-200 text-sm bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Location"
                          value={newAct.location_name}
                          onChange={(e) => setNewAct({ ...newAct, location_name: e.target.value })}
                          className="px-3 py-2 rounded-md border border-slate-200 text-sm bg-white"
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="Est. expense (INR)"
                          value={newAct.estimated_expense}
                          onChange={(e) =>
                            setNewAct({ ...newAct, estimated_expense: Number(e.target.value) || 0 })
                          }
                          className="px-3 py-2 rounded-md border border-slate-200 text-sm bg-white font-mono"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Short description"
                        value={newAct.description}
                        onChange={(e) => setNewAct({ ...newAct, description: e.target.value })}
                        className="w-full px-3 py-2 rounded-md border border-slate-200 text-sm bg-white"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setAddingToDay(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddActivity(day.day_number)}
                          className="px-3.5 py-1.5 bg-[#0B1B32] text-white text-xs font-semibold rounded-md"
                        >
                          Add to Day {day.day_number}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Activity List */}
                  <div className="space-y-4">
                    {day.activities.map((act, idx) => {
                      const key = `${day.day_number}-${idx}`;
                      const isEditing = editingKey === key && editDraft;

                      return (
                        <div
                          key={key}
                          className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0"
                        >
                          {isEditing ? (
                            <div className="space-y-2.5 bg-slate-50 p-3 rounded-lg border border-slate-200">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={editDraft.title}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, title: e.target.value })
                                  }
                                  className="px-2.5 py-1.5 rounded border border-slate-200 text-sm bg-white"
                                />
                                <input
                                  type="text"
                                  value={editDraft.suggested_time}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, suggested_time: e.target.value })
                                  }
                                  className="px-2.5 py-1.5 rounded border border-slate-200 text-sm bg-white"
                                />
                              </div>
                              <textarea
                                rows={2}
                                value={editDraft.description}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, description: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 rounded border border-slate-200 text-sm bg-white"
                              />
                              <div className="flex items-center justify-between gap-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={editDraft.estimated_expense}
                                  onChange={(e) =>
                                    setEditDraft({
                                      ...editDraft,
                                      estimated_expense: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-32 px-2.5 py-1.5 rounded border border-slate-200 text-sm bg-white font-mono"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingKey(null);
                                      setEditDraft(null);
                                    }}
                                    aria-label="Cancel edit"
                                    className="p-1.5 text-slate-600 hover:bg-slate-200 rounded"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEditActivity(day.day_number, idx)}
                                    aria-label="Save activity edit"
                                    className="p-1.5 bg-teal-600 text-white rounded"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1">
                                <p className="text-xs text-slate-500 font-medium">
                                  {act.suggested_time} &middot; {act.category} &middot; {act.location_name}
                                </p>
                                <h4 className="font-semibold text-[#0B1B32]">{act.title}</h4>
                                <p className="text-sm text-slate-600 leading-relaxed">
                                  {act.description}
                                </p>
                                <p className="text-xs font-mono text-slate-500 tabular-nums pt-0.5">
                                  Est. activity spend: {formatInr(act.estimated_expense)}
                                </p>
                              </div>

                              <div className="no-print flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleMoveActivity(day.day_number, idx, -1)}
                                  disabled={idx === 0}
                                  aria-label={`Move ${act.title} up`}
                                  className="p-1.5 text-slate-500 hover:text-[#0B1B32] disabled:opacity-30"
                                >
                                  <ArrowUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveActivity(day.day_number, idx, 1)}
                                  disabled={idx === day.activities.length - 1}
                                  aria-label={`Move ${act.title} down`}
                                  className="p-1.5 text-slate-500 hover:text-[#0B1B32] disabled:opacity-30"
                                >
                                  <ArrowDown className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingKey(key);
                                    setEditDraft({ ...act });
                                  }}
                                  aria-label={`Edit ${act.title}`}
                                  className="p-1.5 text-slate-500 hover:text-teal-700"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveActivity(day.day_number, idx)}
                                  aria-label={`Remove ${act.title}`}
                                  className="p-1.5 text-slate-500 hover:text-rose-700"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            {/* Editable Smart Budget Column */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
              <BudgetPanel
                budget={liveBudget}
                editable
                onChangeCategory={(key, val) =>
                  setCustomOverrides((prev) => ({ ...prev, [key]: val }))
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
