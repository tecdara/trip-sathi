import { useCallback, useEffect, useState } from 'react';
import { LogOut, Plus, Printer, Shield, Trash2 } from 'lucide-react';
import { DestinationCard } from '../components/DestinationCard';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/validation';
import { useAuth } from '../context/AuthContext';
import type { TripRecord } from '../lib/types';

interface DashboardPageProps {
  onNavigate: (path: string) => void;
  onPlanDestination: (destinationId: number) => void;
}

export function DashboardPage({ onNavigate, onPlanDestination }: DashboardPageProps) {
  const { user, loading: authLoading, favorites, favoriteIds, toggleFavorite, logout, refreshAuth } = useAuth();

  const [tab, setTab] = useState<'trips' | 'favorites' | 'profile'>('trips');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'completed' | 'draft'>('all');
  const [trips, setTrips] = useState<TripRecord[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Profile form
  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [homeCity, setHomeCity] = useState(user?.home_city ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setHomeCity(user.home_city);
    }
  }, [user]);

  const loadTrips = useCallback(async () => {
    if (!user) {
      setTrips([]);
      setLoadingTrips(false);
      return;
    }
    setLoadingTrips(true);
    try {
      const res = await apiRequest<{ trips: TripRecord[] }>('/api/trips');
      setTrips(res.trips);
    } catch (err) {
      setMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to fetch saved trips.',
      });
    } finally {
      setLoadingTrips(false);
    }
  }, [user]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  if (authLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-48 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <h1 className="font-display text-3xl font-bold text-[#0B1B32]">My Trips Dashboard</h1>
          <p className="text-sm text-slate-600">
            Sign in to view your planned itineraries, budget breakdowns, and saved Indian destinations.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="px-5 py-2.5 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg min-h-[42px]"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="px-5 py-2.5 border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg min-h-[42px]"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const upcomingCount = trips.filter((t) => t.status === 'upcoming').length;
  const completedCount = trips.filter((t) => t.status === 'completed').length;
  const filteredTrips = statusFilter === 'all' ? trips : trips.filter((t) => t.status === statusFilter);

  const handleDeleteTrip = async (id: number) => {
    setMsg(null);
    try {
      await apiRequest(`/api/trips/${id}`, { method: 'DELETE' });
      setTrips((prev) => prev.filter((t) => t.id !== id));
      setConfirmDeleteId(null);
      setMsg({ type: 'success', text: 'Trip deleted permanently.' });
    } catch (err) {
      setMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete trip.',
      });
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ full_name: fullName, home_city: homeCity }),
      });
      await refreshAuth();
      setMsg({ type: 'success', text: 'Profile updated.' });
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setMsg({ type: 'success', text: res.message });
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Password change failed.' });
    }
  };

  const handleLogout = async () => {
    await logout();
    onNavigate('/');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700">
            Personal Dashboard &middot; {user.home_city}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B1B32] mt-1">
            Hello, {user.full_name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="min-h-[42px] px-4 py-2 border border-teal-600 text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Shield className="w-4 h-4" /> Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/planner')}
            className="min-h-[42px] px-4 py-2 bg-[#0B1B32] hover:bg-[#13294B] text-white rounded-lg text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Plan New Trip
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[42px] px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Trips Planned</p>
          <p className="font-mono text-2xl font-semibold text-[#0B1B32] mt-1 tabular-nums">
            {trips.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Upcoming Trips</p>
          <p className="font-mono text-2xl font-semibold text-teal-700 mt-1 tabular-nums">
            {upcomingCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Completed Trips</p>
          <p className="font-mono text-2xl font-semibold text-[#0B1B32] mt-1 tabular-nums">
            {completedCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Saved Destinations</p>
          <p className="font-mono text-2xl font-semibold text-[#0B1B32] mt-1 tabular-nums">
            {favorites.length}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3" role="tablist">
        {[
          { key: 'trips', label: `My Trips (${trips.length})` },
          { key: 'favorites', label: `Saved Destinations (${favorites.length})` },
          { key: 'profile', label: 'Profile & Security' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key as typeof tab)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors min-h-[40px] ${
              tab === item.key
                ? 'bg-[#0B1B32] text-white'
                : 'text-slate-600 hover:text-[#0B1B32] hover:bg-slate-100'
            }`}
          >
            {item.label}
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

      {/* Tab 1: My Trips */}
      {tab === 'trips' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            {(['all', 'upcoming', 'completed', 'draft'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize ${
                  statusFilter === s
                    ? 'bg-teal-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-[#0B1B32]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          {loadingTrips ? (
            <div className="h-40 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ) : filteredTrips.length === 0 ? (
            <div className="p-10 bg-white border border-slate-200 rounded-xl text-center space-y-3">
              <p className="font-display text-2xl font-semibold text-[#0B1B32]">No trips in this view</p>
              <p className="text-sm text-slate-600">
                Use the Smart Trip Planner to create a day-wise itinerary and budget estimate.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/planner')}
                className="px-4 py-2 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg"
              >
                Create Your First Trip
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTrips.map((trip) => (
                <article
                  key={trip.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <p className="text-xs text-slate-500 font-medium capitalize">
                      {trip.status} &middot; {trip.destination_name}, {trip.destination_state}
                      {trip.secondary_destinations && trip.secondary_destinations.length > 0
                        ? ` + ${trip.secondary_destinations.join(' + ')}`
                        : ''}{' '}
                      &middot; {trip.travel_style}
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#07111F]">
                      <a
                        href={`/trips/${trip.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate(`/trips/${trip.id}`);
                        }}
                        className="hover:text-[#10263A]"
                      >
                        {trip.title}
                      </a>
                    </h2>
                    <p className="text-sm text-slate-600 tabular-nums">
                      {trip.departure_date} to {trip.return_date} ({trip.num_days} days) &middot;{' '}
                      {trip.travellers_count} travellers &middot; Est. Cost{' '}
                      <span className="font-mono font-semibold text-[#07111F]">
                        {formatInr(trip.estimated_total_cost)}
                      </span>{' '}
                      / Budget {formatInr(trip.total_budget)}
                    </p>
                    {trip.route_summary && (
                      <p className="text-xs font-mono text-slate-500">{trip.route_summary}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/trips/${trip.id}`)}
                      className="px-3.5 py-2 bg-[#0B1B32] hover:bg-[#13294B] text-white text-xs font-semibold rounded-lg min-h-[38px]"
                    >
                      View &amp; Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/trips/${trip.id}?print=1`)}
                      aria-label={`Print ${trip.title}`}
                      className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center gap-1 min-h-[38px]"
                    >
                      <Printer className="w-3.5 h-3.5" /> PDF
                    </button>

                    {confirmDeleteId === trip.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteTrip(trip.id)}
                          className="px-3 py-2 bg-rose-600 text-white text-xs font-semibold rounded-lg min-h-[38px]"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 text-xs text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(trip.id)}
                        aria-label={`Delete ${trip.title}`}
                        className="p-2 text-slate-500 hover:text-rose-700 border border-slate-200 rounded-lg min-h-[38px]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Saved Destinations */}
      {tab === 'favorites' && (
        <div>
          {favorites.length === 0 ? (
            <div className="p-10 bg-white border border-slate-200 rounded-xl text-center space-y-3">
              <p className="font-display text-2xl font-semibold text-[#0B1B32]">
                No saved destinations yet
              </p>
              <p className="text-sm text-slate-600">
                Bookmark places while browsing to shortlist your upcoming trips.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/destinations')}
                className="px-4 py-2 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg"
              >
                Explore Destinations
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {favorites.map((dest) => (
                <DestinationCard
                  key={dest.id}
                  destination={dest}
                  isFavorite={favoriteIds.has(dest.id)}
                  onToggleFavorite={toggleFavorite}
                  onOpen={(slug) => onNavigate(`/destinations/${slug}`)}
                  onPlan={onPlanDestination}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Profile & Password */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={handleProfileUpdate}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#0B1B32]">Profile Details</h2>
            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-600 mb-1">
                Email (read-only)
              </label>
              <input
                id="prof-email"
                type="email"
                value={user.email}
                disabled
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-500"
              />
            </div>
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-city" className="block text-xs font-semibold text-slate-700 mb-1">
                Home City
              </label>
              <input
                id="prof-city"
                type="text"
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg min-h-[42px]"
            >
              Save Profile
            </button>
          </form>

          <form
            onSubmit={handlePasswordChange}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#0B1B32]">Change Password</h2>
            <div>
              <label htmlFor="curr-pw" className="block text-xs font-semibold text-slate-700 mb-1">
                Current Password
              </label>
              <input
                id="curr-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label htmlFor="new-pw" className="block text-xs font-semibold text-slate-700 mb-1">
                New Password (min 8 characters)
              </label>
              <input
                id="new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold rounded-lg min-h-[42px]"
            >
              Update Password
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
