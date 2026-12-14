import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, Printer, Save, Trash2 } from 'lucide-react';
import { BudgetPanel } from '../components/BudgetPanel';
import { apiRequest } from '../lib/api';
import { calculateTripBudget } from '../lib/plannerEngine';
import { formatInr } from '../lib/validation';
import type { BudgetBreakdown, TripActivity, TripDay, TripRecord } from '../lib/types';

interface TripDetailPageProps {
  tripId: number;
  autoPrint?: boolean;
  onNavigate: (path: string) => void;
}

export function TripDetailPage({ tripId, autoPrint = false, onNavigate }: TripDetailPageProps) {
  const [trip, setTrip] = useState<TripRecord | null>(null);
  const [days, setDays] = useState<TripDay[]>([]);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<'upcoming' | 'completed' | 'draft'>('upcoming');
  const [notes, setNotes] = useState('');
  const [totalBudget, setTotalBudget] = useState(25000);
  const [breakdown, setBreakdown] = useState<BudgetBreakdown | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [newActivityDay, setNewActivityDay] = useState<number | null>(null);
  const [newActTitle, setNewActTitle] = useState('');
  const [newActTime, setNewActTime] = useState('04:00 PM – 05:30 PM');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ trip: TripRecord }>(`/api/trips/${tripId}`)
      .then((res) => {
        if (!active) return;
        setTrip(res.trip);
        setDays(res.trip.days);
        setTitle(res.trip.title);
        setStatus(res.trip.status);
        setNotes(res.trip.notes);
        setTotalBudget(res.trip.total_budget);
        setBreakdown(res.trip.budget_breakdown);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load trip.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tripId]);

  useEffect(() => {
    if (autoPrint && trip && !loading) {
      const timer = setTimeout(() => window.print(), 300);
      return () => clearTimeout(timer);
    }
  }, [autoPrint, trip, loading]);

  const budgetSummary = useMemo(() => {
    if (!trip || !breakdown) return null;
    return calculateTripBudget({
      destinationDailyBudget: 2500,
      numDays: trip.num_days,
      travellersCount: trip.travellers_count,
      userBudget: totalBudget,
      travelStyle: trip.travel_style,
      accommodationPref: trip.accommodation_pref,
      transportPref: trip.transport_pref,
      customOverrides: breakdown,
    });
  }, [trip, breakdown, totalBudget]);

  const handleSaveChanges = async () => {
    if (!trip || !budgetSummary) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await apiRequest<{ trip: TripRecord }>(`/api/trips/${trip.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title,
          status,
          notes,
          total_budget: totalBudget,
          budget_breakdown: budgetSummary.breakdown,
          estimated_total_cost: budgetSummary.totalEstimatedCost,
          days,
        }),
      });
      setTrip(res.trip);
      setMsg('Trip changes saved to database.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const addQuickActivity = (dayNumber: number) => {
    if (!newActTitle.trim() || !trip) return;
    setDays((prev) =>
      prev.map((d) => {
        if (d.day_number !== dayNumber) return d;
        const next: TripActivity = {
          day_number: dayNumber,
          sort_order: d.activities.length + 1,
          title: newActTitle.trim(),
          description: 'Added via My Trips editor.',
          suggested_time: newActTime,
          estimated_expense: 250,
          location_name: trip.destination_name,
          category: 'Custom',
        };
        return { ...d, activities: [...d.activities, next] };
      })
    );
    setNewActTitle('');
    setNewActivityDay(null);
  };

  const removeActivity = (dayNumber: number, idx: number) => {
    setDays((prev) =>
      prev.map((d) =>
        d.day_number === dayNumber
          ? { ...d, activities: d.activities.filter((_, i) => i !== idx) }
          : d
      )
    );
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !trip || !budgetSummary) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0B1B32]">Trip Unavailable</h1>
        <p className="text-sm text-slate-600">{error || 'Unable to load this itinerary.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="px-4 py-2.5 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg"
        >
          Back to My Trips
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 print-sheet">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B1B32]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to My Trips
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Print / Export PDF
          </button>
          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={saving}
            className="min-h-[40px] px-4 py-2 bg-[#07111F] hover:bg-[#10263A] text-[#D6B779] rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {msg && (
        <div className="no-print p-3.5 bg-[#F8F5EF] border border-[#D6B779] rounded-lg text-sm text-[#07111F]">
          {msg}
        </div>
      )}

      {/* Summary & Metadata Editor */}
      <div className="bg-white border border-[#E5DFD3] rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <label htmlFor="trip-title-edit" className="block text-xs font-semibold text-slate-600 mb-1">
              Trip Title
            </label>
            <input
              id="trip-title-edit"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] font-display text-xl font-bold text-[#07111F]"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="trip-status-edit" className="block text-xs font-semibold text-slate-600 mb-1">
              Status
            </label>
            <select
              id="trip-status-edit"
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] text-sm bg-white"
            >
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label htmlFor="trip-budget-edit" className="block text-xs font-semibold text-slate-600 mb-1">
              Target Budget (INR)
            </label>
            <input
              id="trip-budget-edit"
              type="number"
              min={1000}
              value={totalBudget}
              onChange={(e) => setTotalBudget(Math.max(1000, Number(e.target.value) || 1000))}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5DFD3] text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <p className="text-sm text-slate-600 tabular-nums">
          Destination: <strong className="text-[#07111F]">{trip.destination_name}, {trip.destination_state}</strong>
          {trip.secondary_destinations && trip.secondary_destinations.length > 0
            ? ` + ${trip.secondary_destinations.join(' + ')}`
            : ''}{' '}
          &middot; From {trip.starting_city} &middot; {trip.departure_date} to {trip.return_date} ({trip.num_days} days) &middot;{' '}
          {trip.travellers_count} travellers &middot; {trip.travel_style}
        </p>

        {trip.route_summary && (
          <p className="text-xs font-medium text-[#07111F]">
            Route: <span className="font-mono">{trip.route_summary}</span>
          </p>
        )}

        <div>
          <label htmlFor="trip-notes-edit" className="block text-xs font-semibold text-slate-600 mb-1">
            Personal Packing &amp; Transit Notes
          </label>
          <textarea
            id="trip-notes-edit"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record train numbers, hotel booking IDs, or packing reminders..."
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
        </div>
      </div>

      {/* Days + Budget */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          {days.map((day) => (
            <section key={day.day_number} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <h2 className="font-display text-xl font-bold text-[#0B1B32]">{day.title}</h2>
                <button
                  type="button"
                  onClick={() => setNewActivityDay(newActivityDay === day.day_number ? null : day.day_number)}
                  className="no-print px-2.5 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 rounded-md inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Activity
                </button>
              </div>

              {newActivityDay === day.day_number && (
                <div className="no-print p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Activity title"
                    value={newActTitle}
                    onChange={(e) => setNewActTitle(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded border border-slate-200 text-sm bg-white"
                  />
                  <input
                    type="text"
                    placeholder="Time slot"
                    value={newActTime}
                    onChange={(e) => setNewActTime(e.target.value)}
                    className="w-44 px-3 py-1.5 rounded border border-slate-200 text-sm bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => addQuickActivity(day.day_number)}
                    className="px-3 py-1.5 bg-[#0B1B32] text-white text-xs font-semibold rounded"
                  >
                    Add
                  </button>
                </div>
              )}

              <div className="space-y-4">
                {day.activities.map((act, idx) => (
                  <div
                    key={`${day.day_number}-${idx}`}
                    className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0"
                  >
                    <div>
                      <p className="text-xs text-slate-500">
                        {act.suggested_time} &middot; {act.category} &middot; {act.location_name}
                      </p>
                      <h3 className="font-semibold text-[#0B1B32] mt-0.5">{act.title}</h3>
                      <p className="text-sm text-slate-600 mt-0.5">{act.description}</p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums mt-1">
                        Est. spend: {formatInr(act.estimated_expense)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeActivity(day.day_number, idx)}
                      aria-label={`Remove ${act.title}`}
                      className="no-print p-1.5 text-slate-400 hover:text-rose-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="lg:col-span-5">
          <BudgetPanel
            budget={budgetSummary}
            editable
            onChangeCategory={(key, val) =>
              setBreakdown((prev) => (prev ? { ...prev, [key]: val } : prev))
            }
          />
        </div>
      </div>
    </div>
  );
}
