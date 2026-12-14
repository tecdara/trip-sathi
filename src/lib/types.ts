export type AdministrativeType = 'State' | 'Union Territory';

export type IndiaRegion =
  | 'North'
  | 'West'
  | 'South'
  | 'East'
  | 'Central'
  | 'Northeast'
  | 'Islands';

export type DestinationCategory =
  | 'Mountains'
  | 'Beaches'
  | 'Historical Places'
  | 'Religious Tourism'
  | 'Adventure'
  | 'Wildlife'
  | 'Cultural Tourism'
  | 'Weekend Getaways'
  | 'Nature';

export type DiscoveryCategory =
  | 'All'
  | 'Mountains'
  | 'Beaches'
  | 'Heritage'
  | 'Wildlife'
  | 'Adventure'
  | 'Religious'
  | 'Cultural'
  | 'Food tourism'
  | 'Nature'
  | 'Luxury escapes'
  | 'Weekend trips';

export type TravelStyle =
  | 'Backpacker'
  | 'Budget'
  | 'Standard'
  | 'Comfort'
  | 'Premium'
  | 'Luxury';

export type InterestTag =
  | 'Adventure'
  | 'Nature'
  | 'Food'
  | 'Historical places'
  | 'Photography'
  | 'Shopping'
  | 'Culture'
  | 'Religious tourism'
  | 'Relaxation';

export type AccommodationPreference =
  | 'Hostel / Homestay'
  | '3-Star Boutique'
  | '4-Star Resort'
  | '5-Star Heritage';

export type TransportPreference =
  | 'Train / Bus'
  | 'Flight + Cab'
  | 'Self-Drive / Bike'
  | 'Private Chauffeur';

export interface IndiaRegionInfo {
  slug: string;
  name: IndiaRegion;
  tagline: string;
  description: string;
}

export interface AdministrativeTerritory {
  id: number;
  slug: string;
  name: string;
  territory_type: AdministrativeType;
  region: IndiaRegion;
  capital: string;
  intro: string;
  culture: string;
  famous_food: string;
  best_season: string;
  estimated_daily_budget: number;
  hero_image: string;
  latitude: number;
  longitude: number;
  popular_experiences: string[];
  is_featured: boolean;
  destination_count?: number;
  attraction_count?: number;
}

export interface Attraction {
  id: number;
  destination_id: number;
  name: string;
  category: string;
  description: string;
  suggested_time: string;
  estimated_cost: number;
  latitude: number | null;
  longitude: number | null;
  is_hidden_gem: boolean;
  editorial_note: string;
  destination_name?: string;
  destination_slug?: string;
  destination_state?: string;
  territory_slug?: string;
  territory_type?: AdministrativeType;
}

export interface Destination {
  id: number;
  slug: string;
  name: string;
  state: string;
  country: string;
  category: DestinationCategory;
  description: string;
  best_time_to_visit: string;
  estimated_daily_budget: number;
  suggested_duration_days: number;
  image_url: string;
  travel_tips: string;
  latitude: number;
  longitude: number;
  is_featured: boolean;
  is_trending: boolean;
  sample_local_food: string;
  region?: IndiaRegion;
  territory_type?: AdministrativeType;
  territory_slug?: string;
  best_season_tag?: string;
  is_luxury_escape?: boolean;
  attractions?: Attraction[];
}

export interface LocalExperience {
  id: number;
  destination_id: number;
  destination_name: string;
  state: string;
  title: string;
  category: 'Local Culture' | 'Traditional Food' | 'Hidden Gem' | 'Nature' | 'Photography' | 'Historical';
  description: string;
  source_type: 'editorial_recommendation' | 'verified_partner_sample';
  estimated_cost: number;
  best_slot: string;
}

export interface BudgetBreakdown {
  transportation: number;
  accommodation: number;
  food: number;
  sightseeing: number;
  activities: number;
  local_transport: number;
  miscellaneous: number;
}

export interface BudgetSummary {
  breakdown: BudgetBreakdown;
  totalEstimatedCost: number;
  perPersonCost: number;
  dailyExpense: number;
  userBudget: number;
  remainingBudget: number;
  status: 'within_budget' | 'tight_margin' | 'over_budget';
  isEstimate: true;
}

export interface TripActivity {
  id?: number;
  day_number: number;
  sort_order: number;
  title: string;
  description: string;
  suggested_time: string;
  estimated_expense: number;
  location_name: string;
  category: string;
}

export interface TripDay {
  day_number: number;
  title: string;
  activities: TripActivity[];
}

export interface TripRecord {
  id: number;
  user_id: number;
  destination_id: number;
  destination_name: string;
  destination_state: string;
  destination_slug: string;
  title: string;
  starting_city: string;
  departure_date: string;
  return_date: string;
  travellers_count: number;
  num_days: number;
  total_budget: number;
  travel_style: TravelStyle;
  interests: InterestTag[];
  accommodation_pref: AccommodationPreference;
  transport_pref: TransportPreference;
  budget_breakdown: BudgetBreakdown;
  estimated_total_cost: number;
  status: 'upcoming' | 'completed' | 'draft';
  notes: string;
  secondary_destinations?: string[];
  route_summary?: string;
  created_at: string;
  updated_at: string;
  days: TripDay[];
}

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  role: 'user' | 'admin';
  home_city: string;
  created_at: string;
}

export interface DestinationReview {
  id: number;
  destination_id: number;
  user_id: number;
  author_name: string;
  destination_name?: string;
  title: string;
  comment: string;
  travel_type: string;
  status: 'published' | 'hidden';
  created_at: string;
}
