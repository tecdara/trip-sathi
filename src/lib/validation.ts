export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function calculateDaysBetween(departureDate: string, returnDate: string): number {
  const start = new Date(`${departureDate}T00:00:00Z`);
  const end = new Date(`${returnDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 0;
  }
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

export function validateTripDates(
  departureDate: string,
  returnDate: string,
  todayIso: string = new Date().toISOString().slice(0, 10)
): { valid: boolean; numDays: number; error?: string } {
  if (!departureDate || !returnDate) {
    return { valid: false, numDays: 0, error: 'Both departure and return dates are required.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(departureDate) || !/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
    return { valid: false, numDays: 0, error: 'Dates must use YYYY-MM-DD format.' };
  }
  if (departureDate < todayIso) {
    return { valid: false, numDays: 0, error: 'Departure date cannot be in the past.' };
  }
  if (returnDate < departureDate) {
    return { valid: false, numDays: 0, error: 'Return date must be on or after the departure date.' };
  }
  const numDays = calculateDaysBetween(departureDate, returnDate);
  if (numDays < 1 || numDays > 30) {
    return { valid: false, numDays: 0, error: 'Trip duration must be between 1 and 30 days.' };
  }
  return { valid: true, numDays };
}

export function validateTripPlanInput(input: {
  destinationId: number;
  startingCity: string;
  departureDate: string;
  returnDate: string;
  travellersCount: number;
  totalBudget: number;
  interests: string[];
  todayIso?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!Number.isInteger(input.destinationId) || input.destinationId <= 0) {
    errors.destinationId = 'Please choose a valid destination.';
  }
  if (!input.startingCity || input.startingCity.trim().length < 2) {
    errors.startingCity = 'Please enter your starting city.';
  }
  const dateCheck = validateTripDates(input.departureDate, input.returnDate, input.todayIso);
  if (!dateCheck.valid && dateCheck.error) {
    errors.dates = dateCheck.error;
  }
  if (!Number.isInteger(input.travellersCount) || input.travellersCount < 1 || input.travellersCount > 25) {
    errors.travellersCount = 'Travellers count must be between 1 and 25.';
  }
  if (!Number.isFinite(input.totalBudget) || input.totalBudget < 1000 || input.totalBudget > 5000000) {
    errors.totalBudget = 'Total budget must be between ₹1,000 and ₹50,00,000.';
  }
  if (!input.interests || input.interests.length === 0) {
    errors.interests = 'Select at least one travel interest to tailor the itinerary.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatInr(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rounded);
}
