import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  const navLinks = [
    { label: 'India Explorer', path: '/india' },
    { label: 'Destinations', path: '/destinations' },
    { label: 'Map', path: '/map' },
    { label: 'My Trips', path: '/dashboard' },
    user?.role === 'admin'
      ? { label: 'Admin', path: '/admin' }
      : user
        ? { label: 'Experiences', path: '/experiences' }
        : { label: 'Sign In', path: '/login' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#07111F]/95 backdrop-blur-md border-b border-[#D6B779]/20 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Wordmark */}
        <a
          href="/"
          onClick={(e) => handleNav(e, '/')}
          className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B779]"
        >
          TripSaathi<span className="text-[#D6B779]">.</span>
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium text-[#CBD5E1]" aria-label="Primary">
          {navLinks.map((item) => {
            const active =
              currentPath === item.path ||
              (item.path !== '/' && currentPath.startsWith(item.path));
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleNav(e, item.path)}
                className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B779] ${
                  active
                    ? 'text-white border-[#D6B779] font-semibold'
                    : 'border-transparent hover:text-white hover:border-[#D6B779]/50'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA + mobile drawer button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={(e) => handleNav(e, '/planner')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-[#07111F] bg-[#D6B779] hover:bg-[#E2C994] rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B779]"
          >
            Plan My Journey
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-200 hover:bg-[#10263A] focus-visible:outline-2 focus-visible:outline-[#D6B779]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          className="md:hidden border-t border-[#D6B779]/20 bg-[#07111F] px-4 py-4 space-y-1"
          aria-label="Mobile"
        >
          {[
            { label: 'India Explorer (28 States & 8 UTs)', path: '/india' },
            { label: 'Destinations', path: '/destinations' },
            { label: 'Interactive Map', path: '/map' },
            { label: 'Hidden Gems & Experiences', path: '/experiences' },
            { label: 'My Trips', path: '/dashboard' },
            user?.role === 'admin'
              ? { label: 'Admin Console', path: '/admin' }
              : user
                ? { label: 'Contact', path: '/contact' }
                : { label: 'Sign In', path: '/login' },
          ].map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => handleNav(e, item.path)}
              className={`block px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] flex items-center ${
                currentPath === item.path || currentPath.startsWith(`${item.path}/`)
                  ? 'bg-[#10263A] text-[#D6B779] font-semibold'
                  : 'text-slate-200 hover:bg-[#10263A]'
              }`}
            >
              {item.label}
            </a>
          ))}
          <a
            href="/contact"
            onClick={(e) => handleNav(e, '/contact')}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-[#10263A] min-h-[44px] flex items-center"
          >
            Contact
          </a>
          <div className="pt-2">
            <button
              type="button"
              onClick={(e) => handleNav(e, '/planner')}
              className="w-full py-2.5 px-4 text-sm font-semibold text-[#07111F] bg-[#D6B779] rounded-lg min-h-[44px]"
            >
              Plan My Journey
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
