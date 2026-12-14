import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTripBudget,
  generateDayWiseItinerary,
  regenerateSingleDay,
} from './plannerEngine';
import { SEED_DESTINATIONS } from '../data/destinationsData';
import type { Attraction, Destination } from './types';

function makeDestination(): { destination: Destination; attractions: Attraction[] } {
  const seed = SEED_DESTINATIONS[0];
  const destination: Destination = {
    id: 1,
    slug: seed.slug,
    name: seed.name,
    state: seed.state,
    country: seed.country,
    category: seed.category,
    description: seed.description,
    best_time_to_visit: seed.best_time_to_visit,
    estimated_daily_budget: seed.estimated_daily_budget,
    suggested_duration_days: seed.suggested_duration_days,
    image_url: seed.image_url,
    travel_tips: seed.travel_tips,
    latitude: seed.latitude,
    longitude: seed.longitude,
    is_featured: seed.is_featured,
    is_trending: seed.is_trending,
    sample_local_food: seed.sample_local_food,
  };
  const attractions: Attraction[] = seed.attractions.map((a, idx) => ({
    id: idx + 1,
    destination_id: 1,
    ...a,
  }));
  return { destination, attractions };
}

test('calculateTripBudget sums all 7 categories accurately and detects over-budget', () => {
  const summary = calculateTripBudget({
    destinationDailyBudget: 3000,
    numDays: 4,
    travellersCount: 2,
    userBudget: 15000,
    travelStyle: 'Standard',
    accommodationPref: '3-Star Boutique',
    transportPref: 'Flight + Cab',
  });

  const sum =
    summary.breakdown.transportation +
    summary.breakdown.accommodation +
    summary.breakdown.food +
    summary.breakdown.sightseeing +
    summary.breakdown.activities +
    summary.breakdown.local_transport +
    summary.breakdown.miscellaneous;

  assert.equal(summary.totalEstimatedCost, sum);
  assert.equal(summary.perPersonCost, Math.round(sum / 2));
  assert.equal(summary.dailyExpense, Math.round(sum / 4));
  assert.equal(summary.status, 'over_budget');
  assert.equal(summary.isEstimate, true);
});

test('calculateTripBudget applies custom category overrides cleanly', () => {
  const summary = calculateTripBudget({
    destinationDailyBudget: 2500,
    numDays: 3,
    travellersCount: 1,
    userBudget: 30000,
    travelStyle: 'Budget',
    accommodationPref: 'Hostel / Homestay',
    transportPref: 'Train / Bus',
    customOverrides: {
      transportation: 1000,
      accommodation: 2000,
      food: 1500,
      sightseeing: 500,
      activities: 500,
      local_transport: 400,
      miscellaneous: 300,
    },
  });

  assert.equal(summary.totalEstimatedCost, 6200);
  assert.equal(summary.remainingBudget, 23800);
  assert.equal(summary.status, 'within_budget');
});

test('generateDayWiseItinerary creates paced days with arrival and departure structure', () => {
  const { destination, attractions } = makeDestination();
  const days = generateDayWiseItinerary({
    destination,
    attractions,
    numDays: 3,
    startingCity: 'Pune',
    travelStyle: 'Standard',
    interests: ['Culture', 'Photography'],
    travellersCount: 2,
  });

  assert.equal(days.length, 3);
  assert.match(days[0].activities[0].title, /Arrival from Pune/i);
  assert.match(days[2].activities[days[2].activities.length - 1].title, /Return to Pune/i);
  for (const d of days) {
    assert.ok(d.activities.length >= 2 && d.activities.length <= 4);
  }
});

test('regenerateSingleDay returns a valid replacement day matching dayNumber', () => {
  const { destination, attractions } = makeDestination();
  const day2 = regenerateSingleDay({
    dayNumber: 2,
    totalDays: 3,
    destination,
    attractions,
    startingCity: 'Mumbai',
    travelStyle: 'Premium',
    interests: ['Adventure', 'Nature'],
    travellersCount: 2,
    seedOffset: 2,
  });

  assert.equal(day2.day_number, 2);
  assert.ok(day2.activities.length >= 2);
});

test('generateDayWiseItinerary never duplicates attraction titles across days', () => {
  const { destination, attractions } = makeDestination();
  for (const numDays of [3, 5]) {
    const days = generateDayWiseItinerary({
      destination,
      attractions,
      numDays,
      startingCity: 'Mumbai',
      travelStyle: 'Standard',
      interests: ['Nature', 'Photography'],
      travellersCount: 2,
    });
    const titles = days.flatMap((d) => d.activities.map((a) => a.title));
    assert.equal(new Set(titles).size, titles.length, `Duplicate activity title found in ${numDays}-day itinerary`);
  }
});

test('calculateTripBudget scales cleanly across Backpacker, Comfort, and Luxury styles', () => {
  const backpacker = calculateTripBudget({
    destinationDailyBudget: 3000,
    numDays: 4,
    travellersCount: 2,
    userBudget: 40000,
    travelStyle: 'Backpacker',
    accommodationPref: 'Hostel / Homestay',
    transportPref: 'Train / Bus',
  });
  const comfort = calculateTripBudget({
    destinationDailyBudget: 3000,
    numDays: 4,
    travellersCount: 2,
    userBudget: 40000,
    travelStyle: 'Comfort',
    accommodationPref: '3-Star Boutique',
    transportPref: 'Private Chauffeur',
  });
  const luxury = calculateTripBudget({
    destinationDailyBudget: 3000,
    numDays: 4,
    travellersCount: 2,
    userBudget: 120000,
    travelStyle: 'Luxury',
    accommodationPref: '5-Star Heritage',
    transportPref: 'Flight + Cab',
  });

  assert.ok(backpacker.totalEstimatedCost < comfort.totalEstimatedCost);
  assert.ok(comfort.totalEstimatedCost < luxury.totalEstimatedCost);
});

test('generateDayWiseItinerary supports multi-destination journeys without duplicate activities', () => {
  const { destination: primary, attractions: primaryAttrs } = makeDestination();
  const secondSeed = SEED_DESTINATIONS[1];
  const secondary: Destination = {
    id: 2,
    slug: secondSeed.slug,
    name: secondSeed.name,
    state: secondSeed.state,
    country: secondSeed.country,
    category: secondSeed.category,
    description: secondSeed.description,
    best_time_to_visit: secondSeed.best_time_to_visit,
    estimated_daily_budget: secondSeed.estimated_daily_budget,
    suggested_duration_days: secondSeed.suggested_duration_days,
    image_url: secondSeed.image_url,
    travel_tips: secondSeed.travel_tips,
    latitude: secondSeed.latitude,
    longitude: secondSeed.longitude,
    is_featured: secondSeed.is_featured,
    is_trending: secondSeed.is_trending,
    sample_local_food: secondSeed.sample_local_food,
  };
  const secondaryAttrs: Attraction[] = secondSeed.attractions.map((a, idx) => ({
    id: 100 + idx,
    destination_id: 2,
    ...a,
  }));

  const days = generateDayWiseItinerary({
    destination: primary,
    attractions: primaryAttrs,
    secondaryDestinations: [{ destination: secondary, attractions: secondaryAttrs }],
    numDays: 5,
    startingCity: 'New Delhi',
    travelStyle: 'Luxury',
    interests: ['Historical places', 'Photography'],
    travellersCount: 2,
  });

  assert.equal(days.length, 5);
  const allText = days.map((d) => `${d.title} ${d.activities.map((a) => a.title).join(' ')}`).join(' ');
  assert.match(allText, new RegExp(primary.name, 'i'));
  assert.match(allText, new RegExp(secondary.name, 'i'));
  const titles = days.flatMap((d) => d.activities.map((a) => a.title));
  assert.equal(new Set(titles).size, titles.length);
});

