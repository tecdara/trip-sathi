import { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, Calendar, Compass, ExternalLink, MapPin, Utensils } from 'lucide-react';
import { DestinationImage } from '../components/DestinationImage';
import { DestinationCard } from '../components/DestinationCard';
import { apiRequest } from '../lib/api';
import { formatInr } from '../lib/validation';
import { useAuth } from '../context/AuthContext';
import type { Destination, DestinationReview } from '../lib/types';

interface DestinationDetailPageProps {
  slug: string;
  favoriteIds: Set<number>;
  onToggleFavorite: (destinationId: number) => void;
  onNavigate: (path: string) => void;
  onPlanDestination: (destinationId: number) => void;
}

export function DestinationDetailPage({
  slug,
  favoriteIds,
  onToggleFavorite,
  onNavigate,
  onPlanDestination,
}: DestinationDetailPageProps) {
  const { user } = useAuth();
  const [destination, setDestination] = useState<Destination | null>(null);
  const [related, setRelated] = useState<Destination[]>([]);
  const [reviews, setReviews] = useState<DestinationReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [travelType, setTravelType] = useState('Solo');
  const [reviewMsg, setReviewMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{
          destination: Destination;
          related: Destination[];
          reviews: DestinationReview[];
        }>(`/api/destinations/${encodeURIComponent(slug)}`);
        if (!active) return;
        setDestination(res.destination);
        setRelated(res.related);
        setReviews(res.reviews);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load destination details.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg(null);
    if (!user) {
      onNavigate('/login');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{ review: DestinationReview }>(
        `/api/destinations/${encodeURIComponent(slug)}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: reviewTitle,
            comment: reviewComment,
            travel_type: travelType,
          }),
        }
      );
      setReviews((prev) => [res.review, ...prev]);
      setReviewTitle('');
      setReviewComment('');
      setReviewMsg({ type: 'success', text: 'Your traveller note has been published.' });
    } catch (err) {
      setReviewMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not submit your note.',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-80 bg-slate-200 rounded-xl animate-pulse" />
        <div className="h-40 bg-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !destination) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0B1B32]">Destination Not Found</h1>
        <p className="text-sm text-slate-600">{error || 'The requested destination record does not exist.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/destinations')}
          className="px-4 py-2.5 bg-[#0B1B32] text-white text-sm font-semibold rounded-lg"
        >
          Back to Destinations
        </button>
      </div>
    );
  }

  const isSaved = favoriteIds.has(destination.id);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${destination.latitude},${destination.longitude}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-12">
      <button
        type="button"
        onClick={() => onNavigate('/destinations')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B1B32]"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Destinations
      </button>

      {/* Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#E5DFD3] min-h-[320px]">
          <DestinationImage
            src={destination.image_url}
            alt={`${destination.name}, ${destination.state}`}
            title={destination.name}
            category={destination.category}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5DFD3] rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#10263A]">
              {destination.category} &middot;{' '}
              {destination.territory_slug ? (
                <a
                  href={`/india/${destination.territory_slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/india/${destination.territory_slug}`);
                  }}
                  className="underline underline-offset-4 hover:text-[#07111F]"
                >
                  {destination.state}
                </a>
              ) : (
                destination.state
              )}
              {destination.territory_type === 'Union Territory' ? ' (Union Territory)' : ''}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#07111F]">
              {destination.name}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {destination.description}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-100 text-sm">
            <div>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-teal-700" /> Best Season
              </p>
              <p className="font-semibold text-[#0B1B32] mt-1">{destination.best_time_to_visit}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Est. Daily Budget</p>
              <p className="font-mono font-semibold text-[#0B1B32] mt-1 tabular-nums">
                {formatInr(destination.estimated_daily_budget)} / person
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Suggested Duration</p>
              <p className="font-semibold text-[#0B1B32] mt-1 tabular-nums">
                {destination.suggested_duration_days} Days
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Utensils className="w-3.5 h-3.5 text-teal-700" /> Regional Food
              </p>
              <p className="font-semibold text-[#0B1B32] mt-1">{destination.sample_local_food}</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onPlanDestination(destination.id)}
                className="flex-1 min-h-[44px] px-5 py-2.5 bg-[#07111F] hover:bg-[#10263A] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                Plan Journey Here
              </button>
              <button
                type="button"
                onClick={() => onToggleFavorite(destination.id)}
                className={`min-h-[44px] px-4 py-2.5 rounded-lg border text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                  isSaved
                    ? 'bg-[#F8F5EF] border-[#D6B779] text-[#07111F]'
                    : 'bg-white border-[#E5DFD3] text-slate-700 hover:bg-[#F8F5EF]'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current text-[#D6B779]' : ''}`} />
                {isSaved ? 'Saved' : 'Save'}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
              <span className="font-mono tabular-nums">
                Coords: {destination.latitude.toFixed(4)}, {destination.longitude.toFixed(4)}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      destination.territory_slug
                        ? `/map?territory=${encodeURIComponent(destination.territory_slug)}`
                        : '/map'
                    )
                  }
                  className="font-semibold text-[#10263A] hover:underline"
                >
                  Satellite Map
                </button>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#07111F] hover:text-[#10263A]"
                >
                  Google Maps <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Practical Travel Tips & Sample Expense Note */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#0B1B32]">Local Travel Tips</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{destination.travel_tips}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#0B1B32]">Sample Daily Expense Estimate</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Estimated <span className="font-mono font-semibold text-[#0B1B32]">{formatInr(destination.estimated_daily_budget)}/day</span> per person (Standard pace) covering modest stays, local meals, sightseeing entry, and intra-city transit. Actual prices vary by season and booking timing.
          </p>
        </div>
      </section>

      {/* Mapped Attractions */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1B32]">
              Attractions &amp; Hidden Gems in {destination.name}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Click any verified location to view directions or use them inside the Smart Trip Planner.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(destination.attractions ?? []).map((attr) => {
            const attrMapUrl =
              attr.latitude !== null && attr.longitude !== null
                ? `https://www.google.com/maps/dir/?api=1&destination=${attr.latitude},${attr.longitude}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    `${attr.name} ${destination.name} ${destination.state}`
                  )}`;

            return (
              <div
                key={attr.id}
                className="bg-white border border-[#E5DFD3] hover:border-[#D6B779] rounded-xl p-5 flex flex-col justify-between space-y-3 transition-colors"
              >
                <div>
                  <p className="text-xs text-slate-500 font-medium">
                    {attr.category} &middot; {attr.suggested_time}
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
                  {attr.editorial_note && (
                    <p className="text-xs text-[#07111F] bg-[#F8F5EF] border border-[#D6B779]/40 rounded-lg px-3 py-2 mt-3">
                      Tip: {attr.editorial_note}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EFECE4] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-slate-600 tabular-nums">
                    Est. spend: {attr.estimated_cost === 0 ? 'Free / Donation' : formatInr(attr.estimated_cost)}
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
                      Attraction Guide
                    </a>
                    <a
                      href={attrMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#10263A] hover:underline"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      {attr.latitude !== null ? 'Directions' : 'Search on Maps'}
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Traveller Notes & Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4 border-t border-slate-200">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#0B1B32]">
            Traveller Field Notes ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <div className="p-6 bg-white border border-slate-200 rounded-xl text-sm text-slate-600">
              No field notes published for {destination.name} yet. Share your experience to help fellow travellers.
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((rev) => (
                <article key={rev.id} className="p-5 bg-white border border-slate-200 rounded-xl space-y-2">
                  <p className="text-xs text-slate-500">
                    {rev.author_name} &middot; {rev.travel_type} Traveller &middot;{' '}
                    {rev.created_at.slice(0, 10)}
                  </p>
                  <h3 className="font-semibold text-[#0B1B32]">{rev.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{rev.comment}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form
            onSubmit={handleReviewSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            noValidate
          >
            <h3 className="font-display text-xl font-bold text-[#0B1B32]">Add a Traveller Note</h3>
            <p className="text-xs text-slate-600">
              Share practical route tips, seasonal insights, or local dining advice.
            </p>

            <div>
              <label htmlFor="review-type" className="block text-xs font-medium text-slate-700 mb-1">
                Travel Style
              </label>
              <select
                id="review-type"
                value={travelType}
                onChange={(e) => setTravelType(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option value="Solo">Solo</option>
                <option value="Couple">Couple</option>
                <option value="Family">Family</option>
                <option value="Friends / Group">Friends / Group</option>
                <option value="Student">Student</option>
              </select>
            </div>

            <div>
              <label htmlFor="review-title" className="block text-xs font-medium text-slate-700 mb-1">
                Headline
              </label>
              <input
                id="review-title"
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="e.g. Early mornings beat crowds at the fort"
                className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-xs font-medium text-slate-700 mb-1">
                Your Note
              </label>
              <textarea
                id="review-comment"
                rows={4}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Write concise, helpful advice for other travellers..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            {reviewMsg && (
              <p
                className={`text-xs ${
                  reviewMsg.type === 'success' ? 'text-teal-700' : 'text-rose-700'
                }`}
                role="status"
              >
                {reviewMsg.text}
              </p>
            )}

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full min-h-[44px] px-4 py-2.5 bg-[#0B1B32] hover:bg-[#13294B] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
            >
              {user ? (submittingReview ? 'Publishing...' : 'Publish Field Note') : 'Sign In to Publish Note'}
            </button>
          </form>
        </div>
      </section>

      {/* Related Destinations */}
      {related.length > 0 && (
        <section className="space-y-5 pt-4 border-t border-slate-200">
          <h2 className="font-display text-2xl font-bold text-[#0B1B32]">Related Destinations</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {related.map((rel) => (
              <DestinationCard
                key={rel.id}
                destination={rel}
                isFavorite={favoriteIds.has(rel.id)}
                onToggleFavorite={onToggleFavorite}
                onOpen={(s) => onNavigate(`/destinations/${s}`)}
                onPlan={onPlanDestination}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
