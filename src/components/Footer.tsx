import { useState } from 'react';
import { apiRequest } from '../lib/api';
import { isValidEmail } from '../lib/validation';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (!isValidEmail(email)) {
      setStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setStatus({ type: 'success', text: res.message });
      setEmail('');
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to subscribe right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const nav = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="bg-[#07111F] text-slate-300 border-t border-[#D6B779]/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-4 space-y-3">
          <a
            href="/"
            onClick={(e) => nav(e, '/')}
            className="font-display text-2xl font-bold text-white inline-block"
          >
            TripSaathi<span className="text-[#D6B779]">.</span>
          </a>
          <p className="text-xs uppercase tracking-[0.2em] text-[#D6B779] font-medium">
            Discover. Plan. Explore.
          </p>
          <p className="text-sm text-[#8D9BA9] leading-relaxed max-w-sm">
            Luxury travel intelligence meets grounded exploration across all 28 Indian States and 8 Union Territories.
          </p>
          <p className="text-xs text-[#8D9BA9]/80">
            Budgets and itineraries are planning estimates; confirm seasonal permits and fares prior to departure.
          </p>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D6B779]">
            India Atlas
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <a href="/india" onClick={(e) => nav(e, '/india')} className="hover:text-[#D6B779] transition-colors">
                28 States &amp; 8 UTs
              </a>
            </li>
            <li>
              <a href="/destinations" onClick={(e) => nav(e, '/destinations')} className="hover:text-[#D6B779] transition-colors">
                Destinations
              </a>
            </li>
            <li>
              <a href="/experiences" onClick={(e) => nav(e, '/experiences')} className="hover:text-[#D6B779] transition-colors">
                Hidden Gems
              </a>
            </li>
            <li>
              <a href="/map" onClick={(e) => nav(e, '/map')} className="hover:text-[#D6B779] transition-colors">
                Satellite &amp; Terrain Map
              </a>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D6B779]">
            Journeys
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <a href="/planner" onClick={(e) => nav(e, '/planner')} className="hover:text-[#D6B779] transition-colors">
                Luxury Trip Planner
              </a>
            </li>
            <li>
              <a href="/dashboard" onClick={(e) => nav(e, '/dashboard')} className="hover:text-[#D6B779] transition-colors">
                My Trips
              </a>
            </li>
            <li>
              <a href="/login" onClick={(e) => nav(e, '/login')} className="hover:text-[#D6B779] transition-colors">
                Sign In
              </a>
            </li>
            <li>
              <a href="/contact" onClick={(e) => nav(e, '/contact')} className="hover:text-[#D6B779] transition-colors">
                Concierge &amp; Contact
              </a>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D6B779]">
            Seasonal Travel Dispatches
          </h3>
          <p className="text-sm text-[#8D9BA9]">
            Receive curated seasonal routes, heritage notes, and off-peak India guides.
          </p>
          <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2" noValidate>
            <label htmlFor="footer-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-newsletter-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-lg bg-[#10263A] border border-white/15 text-sm text-white placeholder:text-[#8D9BA9] focus:outline-none focus:border-[#D6B779]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 min-h-[42px] rounded-lg bg-[#D6B779] hover:bg-[#E2C994] text-[#07111F] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {submitting ? 'Joining...' : 'Subscribe'}
            </button>
          </form>
          {status && (
            <p
              className={`text-xs ${
                status.type === 'success' ? 'text-[#D6B779]' : 'text-rose-300'
              }`}
              role="status"
            >
              {status.text}
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#8D9BA9]">
          <p>&copy; {new Date().getFullYear()} TripSaathi. Smart Travel &amp; Local Experience Planner.</p>
          <p>All 28 States &amp; 8 Union Territories &middot; Built for transparent journey planning</p>
        </div>
      </div>
    </footer>
  );
}
