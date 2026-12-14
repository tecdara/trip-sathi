import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isValidEmail } from '../lib/validation';

interface AuthPageProps {
  mode: 'login' | 'register';
  onNavigate: (path: string) => void;
  onSuccess: (role: 'user' | 'admin') => void;
}

export function AuthPage({ mode, onNavigate, onSuccess }: AuthPageProps) {
  const { login, register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [homeCity, setHomeCity] = useState('Pune');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        onSuccess(user.role);
      } else {
        const user = await register({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          home_city: homeCity.trim() || 'New Delhi',
        });
        onSuccess(user.role);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (type: 'user' | 'admin') => {
    setError(null);
    if (type === 'user') {
      setEmail('traveller@tripsaathi.in');
      setPassword('TripSaathi@123');
    } else {
      setEmail('admin@tripsaathi.in');
      setPassword('AdminSaathi@123');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs font-medium text-teal-700">TripSaathi Account</p>
          <h1 className="font-display text-3xl font-bold text-[#0B1B32] mt-1">
            {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            {mode === 'login'
              ? 'Sign in to access your saved itineraries, favourites, and travel budgets.'
              : 'Register to save custom itineraries, bookmark destinations, and share field notes.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label htmlFor="auth-city" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Home City
                </label>
                <input
                  id="auth-city"
                  type="text"
                  value={homeCity}
                  onChange={(e) => setHomeCity(e.target.value)}
                  placeholder="Pune"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-teal-600"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full min-h-[42px] pl-3.5 pr-10 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-teal-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] px-4 py-2.5 bg-[#0B1B32] hover:bg-[#13294B] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <p className="text-xs text-slate-500">Demo Prototype Accounts (for quick evaluation):</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('user')}
                className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg"
              >
                Fill Traveller Demo
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin')}
                className="px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg"
              >
                Fill Admin Demo
              </button>
            </div>
          </div>
        )}

        <div className="pt-2 text-center text-sm text-slate-600">
          {mode === 'login' ? (
            <>
              New to TripSaathi?{' '}
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="font-semibold text-teal-700 hover:text-teal-800"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="font-semibold text-teal-700 hover:text-teal-800"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
