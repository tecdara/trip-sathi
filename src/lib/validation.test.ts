import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDaysBetween,
  formatInr,
  isValidEmail,
  validateTripDates,
  validateTripPlanInput,
} from './validation';

test('isValidEmail validates standard and rejects malformed emails', () => {
  assert.equal(isValidEmail('traveller@tripsaathi.in'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidEmail('missing@domain'), false);
});

test('calculateDaysBetween includes both arrival and departure day', () => {
  assert.equal(calculateDaysBetween('2027-02-10', '2027-02-10'), 1);
  assert.equal(calculateDaysBetween('2027-02-10', '2027-02-13'), 4);
});

test('validateTripDates rejects past dates and reversed date ranges', () => {
  const past = validateTripDates('2025-01-01', '2025-01-04', '2026-12-13');
  assert.equal(past.valid, false);
  assert.match(past.error ?? '', /past/i);

  const reversed = validateTripDates('2027-03-10', '2027-03-08', '2026-12-13');
  assert.equal(reversed.valid, false);
  assert.match(reversed.error ?? '', /after/i);

  const ok = validateTripDates('2027-03-10', '2027-03-12', '2026-12-13');
  assert.equal(ok.valid, true);
  assert.equal(ok.numDays, 3);
});

test('validateTripPlanInput checks required interests and minimum budget', () => {
  const bad = validateTripPlanInput({
    destinationId: 1,
    startingCity: 'Pune',
    departureDate: '2027-04-01',
    returnDate: '2027-04-03',
    travellersCount: 2,
    totalBudget: 200,
    interests: [],
    todayIso: '2026-12-13',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.totalBudget);
  assert.ok(bad.errors.interests);
});

test('formatInr formats Indian currency without decimals', () => {
  assert.equal(formatInr(12500), '₹12,500');
});
