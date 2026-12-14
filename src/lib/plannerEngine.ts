import type {
  AccommodationPreference,
  Attraction,
  BudgetBreakdown,
  BudgetSummary,
  Destination,
  InterestTag,
  TransportPreference,
  TravelStyle,
  TripActivity,
  TripDay,
} from './types';

const STYLE_MULTIPLIER: Record<TravelStyle, number> = {
  Backpacker: 0.58,
  Budget: 0.72,
  Standard: 1.0,
  Comfort: 1.08,
  Premium: 1.55,
  Luxury: 2.35,
};

const ACCOMMODATION_PER_NIGHT_ROOM: Record<AccommodationPreference, number> = {
  'Hostel / Homestay': 1200,
  '3-Star Boutique': 3200,
  '4-Star Resort': 6500,
  '5-Star Heritage': 14000,
};

const TRANSPORT_PER_PERSON: Record<TransportPreference, number> = {
  'Train / Bus': 1800,
  'Flight + Cab': 9500,
  'Self-Drive / Bike': 3600,
  'Private Chauffeur': 5400,
};

const INTEREST_CATEGORY_MAP: Record<InterestTag, string[]> = {
  Adventure: ['Adventure', 'Trekking', 'Water Sports', 'Wildlife', 'Nature'],
  Nature: ['Nature', 'Viewpoint', 'Waterfall', 'Lake', 'Backwaters', 'Wildlife'],
  Food: ['Food', 'Market', 'Cafe', 'Culinary'],
  'Historical places': ['Historical', 'Fort', 'Palace', 'Monument', 'Heritage', 'Museum'],
  Photography: ['Viewpoint', 'Heritage', 'Lake', 'Ghat', 'Beach', 'Nature'],
  Shopping: ['Market', 'Bazaar', 'Shopping', 'Craft'],
  Culture: ['Culture', 'Museum', 'Art', 'Heritage', 'Ghat'],
  'Religious tourism': ['Spiritual', 'Temple', 'Monastery', 'Ghat', 'Religious'],
  Relaxation: ['Beach', 'Lake', 'Garden', 'Backwaters', 'Wellness'],
};

export function calculateTripBudget(params: {
  destinationDailyBudget: number;
  numDays: number;
  travellersCount: number;
  userBudget: number;
  travelStyle: TravelStyle;
  accommodationPref: AccommodationPreference;
  transportPref: TransportPreference;
  customOverrides?: Partial<BudgetBreakdown>;
}): BudgetSummary {
  const days = Math.max(1, Math.round(params.numDays));
  const travellers = Math.max(1, Math.round(params.travellersCount));
  const styleFactor = STYLE_MULTIPLIER[params.travelStyle] ?? 1.0;
  const roomsNeeded = Math.ceil(travellers / 2);
  const nights = Math.max(1, days - 1);

  const baseDaily = Math.max(1200, params.destinationDailyBudget);

  const defaultBreakdown: BudgetBreakdown = {
    transportation: Math.round(TRANSPORT_PER_PERSON[params.transportPref] * travellers),
    accommodation: Math.round(ACCOMMODATION_PER_NIGHT_ROOM[params.accommodationPref] * roomsNeeded * nights),
    food: Math.round(baseDaily * 0.28 * styleFactor * travellers * days),
    sightseeing: Math.round(baseDaily * 0.12 * styleFactor * travellers * days),
    activities: Math.round(baseDaily * 0.14 * styleFactor * travellers * days),
    local_transport: Math.round(baseDaily * 0.1 * styleFactor * roomsNeeded * days),
    miscellaneous: Math.round(baseDaily * 0.08 * styleFactor * travellers * days),
  };

  const breakdown: BudgetBreakdown = {
    transportation: sanitizeExpense(params.customOverrides?.transportation, defaultBreakdown.transportation),
    accommodation: sanitizeExpense(params.customOverrides?.accommodation, defaultBreakdown.accommodation),
    food: sanitizeExpense(params.customOverrides?.food, defaultBreakdown.food),
    sightseeing: sanitizeExpense(params.customOverrides?.sightseeing, defaultBreakdown.sightseeing),
    activities: sanitizeExpense(params.customOverrides?.activities, defaultBreakdown.activities),
    local_transport: sanitizeExpense(params.customOverrides?.local_transport, defaultBreakdown.local_transport),
    miscellaneous: sanitizeExpense(params.customOverrides?.miscellaneous, defaultBreakdown.miscellaneous),
  };

  const totalEstimatedCost =
    breakdown.transportation +
    breakdown.accommodation +
    breakdown.food +
    breakdown.sightseeing +
    breakdown.activities +
    breakdown.local_transport +
    breakdown.miscellaneous;

  const perPersonCost = Math.round(totalEstimatedCost / travellers);
  const dailyExpense = Math.round(totalEstimatedCost / days);
  const remainingBudget = Math.round(params.userBudget - totalEstimatedCost);

  let status: BudgetSummary['status'] = 'within_budget';
  if (remainingBudget < 0) {
    status = 'over_budget';
  } else if (remainingBudget < params.userBudget * 0.12) {
    status = 'tight_margin';
  }

  return {
    breakdown,
    totalEstimatedCost,
    perPersonCost,
    dailyExpense,
    userBudget: Math.round(params.userBudget),
    remainingBudget,
    status,
    isEstimate: true,
  };
}

function sanitizeExpense(override: number | undefined, fallback: number): number {
  if (typeof override === 'number' && Number.isFinite(override) && override >= 0) {
    return Math.round(override);
  }
  return fallback;
}

export function scoreAttractionForInterests(attraction: Attraction, interests: InterestTag[]): number {
  let score = attraction.is_hidden_gem ? 2 : 1;
  const catLower = attraction.category.toLowerCase();
  const descLower = attraction.description.toLowerCase();

  for (const interest of interests) {
    const keywords = INTEREST_CATEGORY_MAP[interest] || [];
    for (const kw of keywords) {
      if (catLower.includes(kw.toLowerCase()) || descLower.includes(kw.toLowerCase())) {
        score += 5;
      }
    }
  }
  return score;
}

export interface SecondaryStopInput {
  destination: Destination;
  attractions: Attraction[];
}

export function buildRouteSummary(
  startingCity: string,
  primary: Destination,
  secondary: Destination[] = []
): string {
  const uniqueNames: string[] = [];
  const seen = new Set<string>();
  for (const name of [startingCity, primary.name, ...secondary.map((d) => d.name), startingCity]) {
    const clean = name.trim();
    if (!clean) continue;
    const prev = uniqueNames[uniqueNames.length - 1];
    if (prev && prev.toLowerCase() === clean.toLowerCase()) continue;
    if (uniqueNames.length > 0 && uniqueNames.length < 2 + secondary.length && seen.has(clean.toLowerCase())) continue;
    uniqueNames.push(clean);
    seen.add(clean.toLowerCase());
  }
  return uniqueNames.join(' → ');
}

export function generateDayWiseItinerary(params: {
  destination: Destination;
  attractions: Attraction[];
  secondaryDestinations?: SecondaryStopInput[];
  numDays: number;
  startingCity: string;
  travelStyle: TravelStyle;
  interests: InterestTag[];
  travellersCount: number;
}): TripDay[] {
  const daysCount = Math.max(1, Math.min(30, Math.round(params.numDays)));
  const styleFactor = STYLE_MULTIPLIER[params.travelStyle] ?? 1.0;
  const travellers = Math.max(1, params.travellersCount);

  // Deduplicate stops by destination id
  const stops: Array<{ destination: Destination; ranked: Attraction[]; cursor: number }> = [];
  const seenDestIds = new Set<number>();
  const rawStops: SecondaryStopInput[] = [
    { destination: params.destination, attractions: params.attractions },
    ...(params.secondaryDestinations ?? []),
  ];

  for (const s of rawStops) {
    if (seenDestIds.has(s.destination.id)) continue;
    seenDestIds.add(s.destination.id);
    const ranked = [...s.attractions].sort(
      (a, b) => scoreAttractionForInterests(b, params.interests) - scoreAttractionForInterests(a, params.interests)
    );
    stops.push({ destination: s.destination, ranked, cursor: 0 });
  }

  const usedTitles = new Set<string>();
  const nextUniqueSpot = (stopIdx: number): Attraction | undefined => {
    const stop = stops[stopIdx] ?? stops[0];
    while (stop.cursor < stop.ranked.length) {
      const candidate = stop.ranked[stop.cursor++];
      const key = candidate.name.trim().toLowerCase();
      if (!usedTitles.has(key)) {
        usedTitles.add(key);
        return candidate;
      }
    }
    return undefined;
  };

  // Assign each day index (0..daysCount-1) to a stop index
  const dayStopIndices: number[] = [];
  if (stops.length === 1 || daysCount <= 2) {
    for (let i = 0; i < daysCount; i++) dayStopIndices.push(0);
  } else {
    for (let i = 0; i < daysCount; i++) {
      const idx = Math.min(stops.length - 1, Math.floor((i * stops.length) / daysCount));
      dayStopIndices.push(idx);
    }
  }

  const days: TripDay[] = [];

  for (let d = 1; d <= daysCount; d++) {
    const stopIdx = dayStopIndices[d - 1];
    const activeStop = stops[stopIdx];
    const activeDest = activeStop.destination;
    const prevDest = d > 1 ? stops[dayStopIndices[d - 2]].destination : null;
    const isIntercityDay = prevDest !== null && prevDest.id !== activeDest.id;

    const activities: TripActivity[] = [];

    if (d === 1) {
      activities.push({
        day_number: 1,
        sort_order: 1,
        title: `Arrival from ${params.startingCity} & Check-In`,
        description: `Arrive in ${activeDest.name} (${activeDest.state}), settle into your accommodation, and take an unhurried orientation walk.`,
        suggested_time: '10:30 AM – 01:00 PM',
        estimated_expense: Math.round(600 * styleFactor * travellers),
        location_name: `${activeDest.name} Central`,
        category: 'Arrival',
      });

      const firstSpot = nextUniqueSpot(stopIdx);
      if (firstSpot) {
        activities.push({
          day_number: 1,
          sort_order: 2,
          title: firstSpot.name,
          description: firstSpot.description,
          suggested_time: '03:30 PM – 06:00 PM',
          estimated_expense: Math.round(firstSpot.estimated_cost * styleFactor * travellers),
          location_name: `${firstSpot.name} (${activeDest.name})`,
          category: firstSpot.category,
        });
      }

      activities.push({
        day_number: 1,
        sort_order: activities.length + 1,
        title: `Evening Regional Dinner: ${activeDest.sample_local_food || activeDest.name + ' Kitchen'}`,
        description: `Sample authentic local flavours of ${activeDest.state} at a curated neighbourhood dining spot.`,
        suggested_time: '07:30 PM – 09:30 PM',
        estimated_expense: Math.round(450 * styleFactor * travellers),
        location_name: `${activeDest.name} Old Quarter`,
        category: 'Food',
      });

      days.push({
        day_number: 1,
        title: `Day 1 · Arrival & First Impressions of ${activeDest.name}`,
        activities,
      });
      continue;
    }

    if (d === daysCount && daysCount > 1) {
      const morningSpot = nextUniqueSpot(stopIdx);
      if (morningSpot) {
        activities.push({
          day_number: d,
          sort_order: 1,
          title: morningSpot.name,
          description: morningSpot.description,
          suggested_time: '08:30 AM – 11:00 AM',
          estimated_expense: Math.round(morningSpot.estimated_cost * styleFactor * travellers),
          location_name: `${morningSpot.name} (${activeDest.name})`,
          category: morningSpot.category,
        });
      } else {
        activities.push({
          day_number: d,
          sort_order: 1,
          title: `Sunrise Walk & Local Breakfast in ${activeDest.name}`,
          description: `Enjoy a relaxed morning stroll through ${activeDest.name}'s quiet heritage streets before packing.`,
          suggested_time: '08:30 AM – 11:00 AM',
          estimated_expense: Math.round(350 * styleFactor * travellers),
          location_name: `${activeDest.name} Heritage Quarter`,
          category: 'Relaxation',
        });
      }

      activities.push({
        day_number: d,
        sort_order: 2,
        title: `${activeDest.name} Craft Bazaar & Regional Keepsakes`,
        description: `Browse local handloom textiles, spices, and regional crafts before your onward departure.`,
        suggested_time: '11:30 AM – 01:30 PM',
        estimated_expense: Math.round(700 * styleFactor * travellers),
        location_name: `${activeDest.name} Main Bazaar`,
        category: 'Shopping',
      });

      activities.push({
        day_number: d,
        sort_order: 3,
        title: `Check-Out & Return to ${params.startingCity}`,
        description: `Check out from your ${activeDest.name} stay and travel back to ${params.startingCity} with comfortable transit buffer.`,
        suggested_time: '03:00 PM – 06:00 PM',
        estimated_expense: Math.round(400 * styleFactor * travellers),
        location_name: `${activeDest.name} Transit Hub`,
        category: 'Departure',
      });

      days.push({
        day_number: d,
        title: `Day ${d} · ${activeDest.name} Crafts & Return to ${params.startingCity}`,
        activities,
      });
      continue;
    }

    // Middle exploration days (single-stop or multi-destination scenic transition)
    if (isIntercityDay && prevDest) {
      activities.push({
        day_number: d,
        sort_order: 1,
        title: `Scenic Transfer: ${prevDest.name} to ${activeDest.name}`,
        description: `Depart ${prevDest.name} after breakfast and travel onward to ${activeDest.name} (${activeDest.state}) for the next chapter of your journey.`,
        suggested_time: '08:30 AM – 12:30 PM',
        estimated_expense: Math.round(850 * styleFactor * travellers),
        location_name: `${prevDest.name} → ${activeDest.name}`,
        category: 'Transit',
      });

      const afternoonSpot = nextUniqueSpot(stopIdx);
      if (afternoonSpot) {
        activities.push({
          day_number: d,
          sort_order: 2,
          title: afternoonSpot.name,
          description: afternoonSpot.description,
          suggested_time: '02:30 PM – 05:00 PM',
          estimated_expense: Math.round(afternoonSpot.estimated_cost * styleFactor * travellers),
          location_name: `${afternoonSpot.name} (${activeDest.name})`,
          category: afternoonSpot.category,
        });
      }

      const eveningSpot = nextUniqueSpot(stopIdx);
      if (eveningSpot) {
        activities.push({
          day_number: d,
          sort_order: 3,
          title: eveningSpot.name,
          description: eveningSpot.description,
          suggested_time: '05:30 PM – 07:30 PM',
          estimated_expense: Math.round(eveningSpot.estimated_cost * styleFactor * travellers),
          location_name: `${eveningSpot.name} (${activeDest.name})`,
          category: eveningSpot.category,
        });
      } else {
        activities.push({
          day_number: d,
          sort_order: activities.length + 1,
          title: `First Evening Tasting in ${activeDest.name}`,
          description: `Settle in and sample ${activeDest.sample_local_food || 'regional specialties'} across ${activeDest.name}.`,
          suggested_time: '06:30 PM – 08:30 PM',
          estimated_expense: Math.round(450 * styleFactor * travellers),
          location_name: `${activeDest.name} Promenade`,
          category: 'Food',
        });
      }

      days.push({
        day_number: d,
        title: `Day ${d} · Onward to ${activeDest.name}`,
        activities,
      });
      continue;
    }

    const slots = ['08:30 AM – 11:30 AM', '01:30 PM – 04:00 PM', '05:00 PM – 07:00 PM'];
    const slotPeriods = ['Morning', 'Afternoon', 'Evening'];
    for (let s = 0; s < slots.length; s++) {
      const spot = nextUniqueSpot(stopIdx);
      if (spot) {
        activities.push({
          day_number: d,
          sort_order: s + 1,
          title: spot.name,
          description: spot.description,
          suggested_time: slots[s],
          estimated_expense: Math.round(spot.estimated_cost * styleFactor * travellers),
          location_name: `${spot.name} (${activeDest.name})`,
          category: spot.category,
        });
      } else {
        const interestPick = params.interests[(d + s) % Math.max(1, params.interests.length)] ?? 'Relaxation';
        activities.push({
          day_number: d,
          sort_order: s + 1,
          title: `Day ${d} ${slotPeriods[s]} · ${interestPick} Trail in ${activeDest.name}`,
          description: `Flexible ${interestPick.toLowerCase()} exploration paced around ${activeDest.name}'s quiet local corners.`,
          suggested_time: slots[s],
          estimated_expense: Math.round(350 * styleFactor * travellers),
          location_name: activeDest.name,
          category: interestPick,
        });
      }
    }

    days.push({
      day_number: d,
      title: `Day ${d} · Exploring ${activeDest.name}`,
      activities,
    });
  }

  return days;
}

export function regenerateSingleDay(params: {
  dayNumber: number;
  totalDays: number;
  destination: Destination;
  attractions: Attraction[];
  secondaryDestinations?: SecondaryStopInput[];
  startingCity: string;
  travelStyle: TravelStyle;
  interests: InterestTag[];
  travellersCount: number;
  seedOffset?: number;
}): TripDay {
  const rotated = [...params.attractions];
  const shift = (params.seedOffset ?? params.dayNumber) % Math.max(1, rotated.length);
  const shiftedAttractions = [...rotated.slice(shift), ...rotated.slice(0, shift)];

  const allDays = generateDayWiseItinerary({
    destination: params.destination,
    attractions: shiftedAttractions,
    secondaryDestinations: params.secondaryDestinations,
    numDays: params.totalDays,
    startingCity: params.startingCity,
    travelStyle: params.travelStyle,
    interests: params.interests,
    travellersCount: params.travellersCount,
  });

  return allDays[params.dayNumber - 1] ?? allDays[0];
}
