import { useCallback, useEffect, useState } from 'react';
import { Plus, Star, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/validation';
import { useAuth } from '../context/AuthContext';
import type { Destination, DestinationCategory, DestinationReview, UserProfile } from '../lib/types';

interface AdminPageProps {
  onNavigate: (path: string) => void;
  onRefreshDestinations: () => Promise<void>;
}

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalDestinations: number;
    totalAttractions: number;
    totalTrips: number;
    totalReviews: number;
    totalSubscribers: number;
  };
  users: UserProfile[];
  reviews: DestinationReview[];
  tripStats: Array<{ destination_name: string; trip_count: number; avg_budget: number }>;
}

const CATEGORIES: DestinationCategory[] = [
  'Mountains',
  'Beaches',
  'Historical Places',
  'Religious Tourism',
  'Adventure',
  'Wildlife',
  'Cultural Tourism',
  'Weekend Getaways',
];

export function AdminPage({ onNavigate, onRefreshDestinations }: AdminPageProps) {
  const { user, loading: authLoading } = useAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [tab, setTab] = useState<'destinations' | 'attractions' | 'users' | 'reviews'>('destinations');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add destination form
  const [newDest, setNewDest] = useState({
    name: '',
    state: '',
    category: 'Mountains' as DestinationCategory,
    description: '',
    best_time_to_visit: 'October to March',
    estimated_daily_budget: 2800,
    suggested_duration_days: 3,
    latitude: '30.4598',
    longitude: '78.0644',
    travel_tips: '',
    sample_local_food: '',
    is_featured: false,
  });

  // Add attraction form
  const [newAttr, setNewAttr] = useState({
    destination_id: 0,
    name: '',
    category: 'Heritage',
    description: '',
    suggested_time: '09:00 AM – 11:30 AM',
    estimated_cost: 150,
    is_hidden_gem: false,
    editorial_note: '',
  });

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [ov, destRes] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview'),
        apiRequest<{ destinations: Destination[] }>('/api/destinations'),
      ]);
      setOverview(ov);
      setDestinations(destRes.destinations);
      if (destRes.destinations[0] && newAttr.destination_id === 0) {
        setNewAttr((prev) => ({ ...prev, destination_id: destRes.destinations[0].id }));
      }
    } catch (err) {
      setMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load admin console.',
      });
    } finally {
      setLoading(false);
    }
  }, [user, newAttr.destination_id]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-3">
          <h1 className="font-display text-2xl font-bold text-[#0B1B32]">Admin Access Restricted</h1>
          <p className="text-sm text-slate-600">
            This protected panel requires an administrator session. Standard traveller accounts cannot access administrative actions.
          </p>
          <button
            type="button"
            onClick={() => onNavigate(user ? '/dashboard' : '/login')}
            className="px-4 py-2 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg"
          >
            {user ? 'Return to Dashboard' : 'Sign In as Admin'}
          </button>
        </div>
      </div>
    );
  }

  const handleAddDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/api/admin/destinations', {
        method: 'POST',
        body: JSON.stringify({
          ...newDest,
          latitude: Number(newDest.latitude),
          longitude: Number(newDest.longitude),
        }),
      });
      setNewDest({
        name: '',
        state: '',
        category: 'Mountains',
        description: '',
        best_time_to_visit: 'October to March',
        estimated_daily_budget: 2800,
        suggested_duration_days: 3,
        latitude: '30.4598',
        longitude: '78.0644',
        travel_tips: '',
        sample_local_food: '',
        is_featured: false,
      });
      await Promise.all([loadAdminData(), onRefreshDestinations()]);
      setMsg({ type: 'success', text: 'New destination added to database.' });
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to create destination.' });
    }
  };

  const handleToggleFeatured = async (dest: Destination) => {
    try {
      await apiRequest(`/api/admin/destinations/${dest.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_featured: !dest.is_featured }),
      });
      await Promise.all([loadAdminData(), onRefreshDestinations()]);
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handleDeleteDestination = async (id: number) => {
    try {
      await apiRequest(`/api/admin/destinations/${id}`, { method: 'DELETE' });
      await Promise.all([loadAdminData(), onRefreshDestinations()]);
      setMsg({ type: 'success', text: 'Destination removed.' });
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const handleAddAttraction = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/api/admin/attractions', {
        method: 'POST',
        body: JSON.stringify(newAttr),
      });
      setNewAttr((prev) => ({
        ...prev,
        name: '',
        description: '',
        editorial_note: '',
      }));
      await loadAdminData();
      setMsg({ type: 'success', text: 'Attraction added successfully.' });
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Unable to add attraction.' });
    }
  };

  const handleReviewStatus = async (id: number, status: 'published' | 'hidden') => {
    await apiRequest(`/api/admin/reviews/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    await loadAdminData();
  };

  const handleDeleteReview = async (id: number) => {
    await apiRequest(`/api/admin/reviews/${id}`, { method: 'DELETE' });
    await loadAdminData();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <p className="text-xs font-medium text-teal-700">Protected Admin Console</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1B32] mt-1">
          TripSaathi Platform Administration
        </h1>
      </div>

      {/* KPI Grid */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'Users', val: overview.stats.totalUsers },
            { label: 'Destinations', val: overview.stats.totalDestinations },
            { label: 'Attractions', val: overview.stats.totalAttractions },
            { label: 'Trips Planned', val: overview.stats.totalTrips },
            { label: 'Field Notes', val: overview.stats.totalReviews },
            { label: 'Subscribers', val: overview.stats.totalSubscribers },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">{k.label}</p>
              <p className="font-mono text-2xl font-semibold text-[#0B1B32] mt-1 tabular-nums">{k.val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'destinations', label: `Destinations (${destinations.length})` },
          { key: 'attractions', label: 'Add Attractions' },
          { key: 'users', label: `Users & Trip Stats (${overview?.users.length ?? 0})` },
          { key: 'reviews', label: `Field Notes (${overview?.reviews.length ?? 0})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold min-h-[40px] ${
              tab === t.key ? 'bg-[#0B1B32] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-lg border text-sm ${
            msg.type === 'success'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
          role="status"
        >
          {msg.text}
        </div>
      )}

      {tab === 'destinations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Add Form */}
          <form
            onSubmit={handleAddDestination}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-3"
          >
            <h2 className="font-display text-xl font-bold text-[#0B1B32]">Add Destination</h2>
            <input
              type="text"
              placeholder="Destination name (e.g. Mussoorie)"
              value={newDest.name}
              onChange={(e) => setNewDest({ ...newDest, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <input
              type="text"
              placeholder="State (e.g. Uttarakhand)"
              value={newDest.state}
              onChange={(e) => setNewDest({ ...newDest, state: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <select
              value={newDest.category}
              onChange={(e) => setNewDest({ ...newDest, category: e.target.value as DestinationCategory })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Daily budget"
                value={newDest.estimated_daily_budget}
                onChange={(e) =>
                  setNewDest({ ...newDest, estimated_daily_budget: Number(e.target.value) || 2000 })
                }
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono"
              />
              <input
                type="number"
                placeholder="Days"
                value={newDest.suggested_duration_days}
                onChange={(e) =>
                  setNewDest({ ...newDest, suggested_duration_days: Number(e.target.value) || 3 })
                }
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Latitude"
                value={newDest.latitude}
                onChange={(e) => setNewDest({ ...newDest, latitude: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono"
              />
              <input
                type="text"
                placeholder="Longitude"
                value={newDest.longitude}
                onChange={(e) => setNewDest({ ...newDest, longitude: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono"
              />
            </div>
            <textarea
              rows={3}
              placeholder="Destination editorial summary"
              value={newDest.description}
              onChange={(e) => setNewDest({ ...newDest, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={newDest.is_featured}
                onChange={(e) => setNewDest({ ...newDest, is_featured: e.target.checked })}
              />
              Feature on Homepage
            </label>
            <button
              type="submit"
              className="w-full min-h-[42px] px-4 py-2 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Create Destination
            </button>
          </form>

          {/* Table */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Destination</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Daily Est.</th>
                    <th className="py-3 px-4 text-center">Featured</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {destinations.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-medium text-[#0B1B32]">
                        {d.name}{' '}
                        <span className="text-xs text-slate-500 font-normal">&middot; {d.state}</span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{d.category}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatInr(d.estimated_daily_budget)}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(d)}
                          aria-label={`Toggle featured for ${d.name}`}
                          className={`p-1.5 rounded ${
                            d.is_featured ? 'text-amber-500' : 'text-slate-300 hover:text-slate-500'
                          }`}
                        >
                          <Star className={`w-4 h-4 ${d.is_featured ? 'fill-current' : ''}`} />
                        </button>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteDestination(d.id)}
                          aria-label={`Delete ${d.name}`}
                          className="p-1.5 text-slate-400 hover:text-rose-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'attractions' && (
        <form
          onSubmit={handleAddAttraction}
          className="max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#0B1B32]">Add Destination Attraction</h2>
          <div>
            <label htmlFor="attr-dest" className="block text-xs font-semibold text-slate-700 mb-1">
              Destination
            </label>
            <select
              id="attr-dest"
              value={newAttr.destination_id}
              onChange={(e) => setNewAttr({ ...newAttr, destination_id: Number(e.target.value) })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.state})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Attraction name"
              value={newAttr.name}
              onChange={(e) => setNewAttr({ ...newAttr, name: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <input
              type="text"
              placeholder="Category (Heritage, Nature...)"
              value={newAttr.category}
              onChange={(e) => setNewAttr({ ...newAttr, category: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <input
              type="text"
              placeholder="Suggested time"
              value={newAttr.suggested_time}
              onChange={(e) => setNewAttr({ ...newAttr, suggested_time: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <input
              type="number"
              min={0}
              placeholder="Est. spend (INR)"
              value={newAttr.estimated_cost}
              onChange={(e) => setNewAttr({ ...newAttr, estimated_cost: Number(e.target.value) || 0 })}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono"
            />
          </div>
          <textarea
            rows={3}
            placeholder="Description"
            value={newAttr.description}
            onChange={(e) => setNewAttr({ ...newAttr, description: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <input
            type="text"
            placeholder="Editorial tip (optional)"
            value={newAttr.editorial_note}
            onChange={(e) => setNewAttr({ ...newAttr, editorial_note: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg min-h-[42px]"
          >
            Save Attraction
          </button>
        </form>
      )}

      {tab === 'users' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-4 font-medium text-[#0B1B32]">{u.full_name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{u.email}</td>
                    <td className="py-2.5 px-4 text-slate-600">{u.home_city}</td>
                    <td className="py-2.5 px-4 font-mono text-xs">{u.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h2 className="font-display text-xl font-bold text-[#0B1B32]">Trip Demand by Destination</h2>
            {overview.tripStats.length === 0 ? (
              <p className="text-sm text-slate-500">No trips recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {overview.tripStats.map((ts) => (
                  <div
                    key={ts.destination_name}
                    className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100"
                  >
                    <span className="font-medium text-[#0B1B32]">{ts.destination_name}</span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {ts.trip_count} trips &middot; Avg {formatInr(ts.avg_budget)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'reviews' && overview && (
        <div className="space-y-4">
          {overview.reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <p className="text-xs text-slate-500">
                  {rev.destination_name} &middot; {rev.author_name} &middot; Status: {rev.status}
                </p>
                <h3 className="font-semibold text-[#0B1B32] mt-1">{rev.title}</h3>
                <p className="text-sm text-slate-600 mt-1">{rev.comment}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleReviewStatus(rev.id, rev.status === 'published' ? 'hidden' : 'published')
                  }
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
                >
                  {rev.status === 'published' ? 'Hide' : 'Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteReview(rev.id)}
                  className="px-3 py-1.5 border border-rose-200 text-rose-700 rounded-lg text-xs font-semibold"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
