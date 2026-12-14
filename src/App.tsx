import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { IndiaExplorerPage } from './pages/IndiaExplorerPage';
import { TerritoryDetailPage } from './pages/TerritoryDetailPage';
import { AttractionDetailPage } from './pages/AttractionDetailPage';
import { DestinationsPage } from './pages/DestinationsPage';
import { DestinationDetailPage } from './pages/DestinationDetailPage';
import { PlannerPage } from './pages/PlannerPage';
import { MapPage } from './pages/MapPage';
import { ExperiencesPage } from './pages/ExperiencesPage';
import { AuthPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { TripDetailPage } from './pages/TripDetailPage';
import { AdminPage } from './pages/AdminPage';
import { ContactPage } from './pages/ContactPage';
import { apiRequest } from './lib/api';
import type { AdministrativeTerritory, Destination } from './lib/types';

function TripSaathiApp() {
  const { user, favoriteIds, toggleFavorite } = useAuth();
  const [locationUrl, setLocationUrl] = useState(
    () => window.location.pathname + window.location.search
  );
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [territories, setTerritories] = useState<AdministrativeTerritory[]>([]);
  const [loadingDests, setLoadingDests] = useState(true);
  const [plannerDestId, setPlannerDestId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadDestinations = useCallback(async () => {
    setLoadingDests(true);
    try {
      const [destRes, terrRes] = await Promise.all([
        apiRequest<{ destinations: Destination[] }>('/api/destinations'),
        apiRequest<{ territories: AdministrativeTerritory[] }>('/api/india/territories'),
      ]);
      setDestinations(destRes.destinations);
      setTerritories(terrRes.territories);
    } finally {
      setLoadingDests(false);
    }
  }, []);

  useEffect(() => {
    loadDestinations();
  }, [loadDestinations]);

  useEffect(() => {
    const onPop = () => {
      setLocationUrl(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path);
    setLocationUrl(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handlePlanDestination = useCallback(
    (destinationId: number) => {
      setPlannerDestId(destinationId);
      navigate('/planner');
    },
    [navigate]
  );

  const handleToggleFavorite = useCallback(
    async (destinationId: number) => {
      if (!user) {
        setToast('Sign in to save destinations to your favourites.');
        setTimeout(() => setToast(null), 3500);
        navigate('/login');
        return;
      }
      const saved = await toggleFavorite(destinationId);
      setToast(saved ? 'Saved to your favourites.' : 'Removed from favourites.');
      setTimeout(() => setToast(null), 2500);
    },
    [user, toggleFavorite, navigate]
  );

  const [pathname, searchStr] = locationUrl.split('?');
  const searchParams = new URLSearchParams(searchStr ?? '');

  let pageView: React.ReactNode;

  if (pathname === '/' || pathname === '') {
    pageView = (
      <HomePage
        destinations={destinations}
        territories={territories}
        loading={loadingDests}
        favoriteIds={favoriteIds}
        onToggleFavorite={handleToggleFavorite}
        onNavigate={navigate}
        onPlanDestination={handlePlanDestination}
      />
    );
  } else if (pathname === '/india') {
    pageView = <IndiaExplorerPage onNavigate={navigate} />;
  } else if (pathname.startsWith('/india/')) {
    const slug = decodeURIComponent(pathname.replace('/india/', ''));
    pageView = (
      <TerritoryDetailPage
        slug={slug}
        favoriteIds={favoriteIds}
        onToggleFavorite={handleToggleFavorite}
        onNavigate={navigate}
        onPlanDestination={handlePlanDestination}
      />
    );
  } else if (pathname.startsWith('/attractions/')) {
    const id = Number(pathname.replace('/attractions/', ''));
    pageView = (
      <AttractionDetailPage
        attractionId={id}
        onNavigate={navigate}
        onPlanDestination={handlePlanDestination}
      />
    );
  } else if (pathname === '/destinations') {
    pageView = (
      <DestinationsPage
        initialQuery={searchParams.get('q') ?? ''}
        initialCategory={searchParams.get('category') ?? 'All'}
        favoriteIds={favoriteIds}
        onToggleFavorite={handleToggleFavorite}
        onNavigate={navigate}
        onPlanDestination={handlePlanDestination}
      />
    );
  } else if (pathname.startsWith('/destinations/')) {
    const slug = decodeURIComponent(pathname.replace('/destinations/', ''));
    pageView = (
      <DestinationDetailPage
        slug={slug}
        favoriteIds={favoriteIds}
        onToggleFavorite={handleToggleFavorite}
        onNavigate={navigate}
        onPlanDestination={handlePlanDestination}
      />
    );
  } else if (pathname === '/planner') {
    const paramDest = searchParams.get('dest');
    pageView = (
      <PlannerPage
        destinations={destinations}
        initialDestinationId={paramDest ? Number(paramDest) : plannerDestId}
        onNavigate={navigate}
        onSavedTrip={(tripId) => navigate(`/trips/${tripId}`)}
      />
    );
  } else if (pathname === '/map') {
    const attrParam = searchParams.get('attraction');
    pageView = (
      <MapPage
        destinations={destinations}
        territories={territories}
        loading={loadingDests}
        initialTerritorySlug={searchParams.get('territory') ?? ''}
        initialAttractionId={attrParam ? Number(attrParam) : null}
        onNavigate={navigate}
        onPlanDestination={handlePlanDestination}
      />
    );
  } else if (pathname === '/experiences') {
    pageView = (
      <ExperiencesPage
        onNavigate={navigate}
        onPlanDestination={handlePlanDestination}
      />
    );
  } else if (pathname === '/login') {
    pageView = (
      <AuthPage
        mode="login"
        onNavigate={navigate}
        onSuccess={(role) => navigate(role === 'admin' ? '/admin' : '/dashboard')}
      />
    );
  } else if (pathname === '/register') {
    pageView = (
      <AuthPage
        mode="register"
        onNavigate={navigate}
        onSuccess={() => navigate('/dashboard')}
      />
    );
  } else if (pathname === '/dashboard') {
    pageView = (
      <DashboardPage
        onNavigate={navigate}
        onPlanDestination={handlePlanDestination}
      />
    );
  } else if (pathname.startsWith('/trips/')) {
    const id = Number(pathname.replace('/trips/', ''));
    pageView = (
      <TripDetailPage
        tripId={id}
        autoPrint={searchParams.get('print') === '1'}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/admin') {
    pageView = (
      <AdminPage
        onNavigate={navigate}
        onRefreshDestinations={loadDestinations}
      />
    );
  } else if (pathname === '/contact') {
    pageView = <ContactPage />;
  } else {
    pageView = (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#07111F]">Page Not Found</h1>
        <p className="text-sm text-slate-600">
          The page you requested could not be found on TripSaathi.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-4 py-2.5 bg-[#07111F] text-[#D6B779] text-sm font-semibold rounded-lg"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5EF] text-[#07111F]">
      <Navbar currentPath={pathname} onNavigate={navigate} />
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 bg-[#07111F] text-[#D6B779] border border-[#D6B779]/40 text-sm font-medium px-4 py-3 rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
      <main className="flex-1">{pageView}</main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <TripSaathiApp />
    </AuthProvider>
  );
}
