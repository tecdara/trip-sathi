import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { db, initializeDatabase } from './server/db';
import {
  attachSession,
  createSession,
  deleteSession,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireCsrf,
  SESSION_COOKIE_NAME,
  verifyPassword,
  type AuthedRequest,
} from './server/auth';
import {
  buildRouteSummary,
  calculateTripBudget,
  generateDayWiseItinerary,
  regenerateSingleDay,
} from './src/lib/plannerEngine';
import { isValidEmail, validateTripDates, validateTripPlanInput } from './src/lib/validation';
import { SEED_LOCAL_EXPERIENCES } from './src/data/destinationsData';
import { INDIA_REGIONS } from './src/data/indiaTerritoriesData';
import type {
  AccommodationPreference,
  AdministrativeTerritory,
  AdministrativeType,
  Attraction,
  BudgetBreakdown,
  Destination,
  IndiaRegion,
  InterestTag,
  TransportPreference,
  TravelStyle,
  TripDay,
} from './src/lib/types';

initializeDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));
app.use(attachSession);

function mapDestinationRow(row: Record<string, unknown>): Destination {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    state: String(row.state),
    country: String(row.country),
    category: String(row.category) as Destination['category'],
    description: String(row.description),
    best_time_to_visit: String(row.best_time_to_visit),
    estimated_daily_budget: Number(row.estimated_daily_budget),
    suggested_duration_days: Number(row.suggested_duration_days),
    image_url: String(row.image_url),
    travel_tips: String(row.travel_tips),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    is_featured: Boolean(row.is_featured),
    is_trending: Boolean(row.is_trending),
    sample_local_food: String(row.sample_local_food ?? ''),
    region: row.region ? (String(row.region) as IndiaRegion) : undefined,
    territory_type: row.territory_type ? (String(row.territory_type) as AdministrativeType) : undefined,
    territory_slug: row.territory_slug ? String(row.territory_slug) : undefined,
    best_season_tag: row.best_season_tag ? String(row.best_season_tag) : undefined,
    is_luxury_escape: row.is_luxury_escape !== undefined ? Boolean(row.is_luxury_escape) : undefined,
  };
}

function mapAttractionRow(row: Record<string, unknown>): Attraction {
  return {
    id: Number(row.id),
    destination_id: Number(row.destination_id),
    name: String(row.name),
    category: String(row.category),
    description: String(row.description),
    suggested_time: String(row.suggested_time),
    estimated_cost: Number(row.estimated_cost),
    latitude: row.latitude === null || row.latitude === undefined ? null : Number(row.latitude),
    longitude: row.longitude === null || row.longitude === undefined ? null : Number(row.longitude),
    is_hidden_gem: Boolean(row.is_hidden_gem),
    editorial_note: String(row.editorial_note ?? ''),
    destination_name: row.destination_name ? String(row.destination_name) : undefined,
    destination_slug: row.destination_slug ? String(row.destination_slug) : undefined,
    destination_state: row.destination_state ? String(row.destination_state) : undefined,
    territory_slug: row.territory_slug ? String(row.territory_slug) : undefined,
    territory_type: row.territory_type ? (String(row.territory_type) as AdministrativeType) : undefined,
  };
}

function mapTerritoryRow(row: Record<string, unknown>): AdministrativeTerritory {
  let popularExperiences: string[] = [];
  try {
    popularExperiences = JSON.parse(String(row.popular_experiences_json ?? '[]'));
  } catch {
    popularExperiences = [];
  }
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    territory_type: String(row.territory_type) as AdministrativeType,
    region: String(row.region) as IndiaRegion,
    capital: String(row.capital),
    intro: String(row.intro),
    culture: String(row.culture),
    famous_food: String(row.famous_food),
    best_season: String(row.best_season),
    estimated_daily_budget: Number(row.estimated_daily_budget),
    hero_image: String(row.hero_image),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    popular_experiences: popularExperiences,
    is_featured: Boolean(row.is_featured),
    destination_count: row.destination_count !== undefined ? Number(row.destination_count) : undefined,
    attraction_count: row.attraction_count !== undefined ? Number(row.attraction_count) : undefined,
  };
}

function setSessionCookie(res: express.Response, sessionToken: string): void {
  res.cookie(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

// ---------------------------------------------------------------------------
// Health & Auth Endpoints
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', database: 'sqlite' });
});

app.get('/api/auth/me', (req: AuthedRequest, res) => {
  if (!req.user) {
    res.json({ user: null, csrfToken: null });
    return;
  }
  res.json({ user: req.user, csrfToken: req.csrfToken ?? null });
});

app.post('/api/auth/register', (req, res) => {
  const fullName = String(req.body?.full_name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const homeCity = String(req.body?.home_city ?? 'New Delhi').trim() || 'New Delhi';

  if (fullName.length < 2 || fullName.length > 120) {
    res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare('INSERT INTO users (full_name, email, password_hash, role, home_city) VALUES (?, ?, ?, ?, ?)')
    .run(fullName, email, passwordHash, 'user', homeCity);

  const userId = Number(result.lastInsertRowid);
  const userRow = db
    .prepare('SELECT id, full_name, email, role, home_city, created_at FROM users WHERE id = ?')
    .get(userId);

  const { sessionToken, csrfToken } = createSession(userId);
  setSessionCookie(res, sessionToken);
  res.status(201).json({ user: userRow, csrfToken });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const userRow = db
    .prepare('SELECT id, full_name, email, password_hash, role, home_city, created_at FROM users WHERE email = ?')
    .get(email) as (Record<string, unknown> & { password_hash: string }) | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const userId = Number(userRow.id);
  const { sessionToken, csrfToken } = createSession(userId);
  setSessionCookie(res, sessionToken);

  res.json({
    user: {
      id: userId,
      full_name: String(userRow.full_name),
      email: String(userRow.email),
      role: String(userRow.role),
      home_city: String(userRow.home_city),
      created_at: String(userRow.created_at),
    },
    csrfToken,
  });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  if (req.sessionToken) {
    deleteSession(req.sessionToken);
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  res.json({ success: true });
});

app.put('/api/auth/profile', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  const fullName = String(req.body?.full_name ?? '').trim();
  const homeCity = String(req.body?.home_city ?? '').trim();

  if (fullName.length < 2 || fullName.length > 120) {
    res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
    return;
  }
  if (homeCity.length < 2 || homeCity.length > 100) {
    res.status(400).json({ error: 'Home city must be at least 2 characters.' });
    return;
  }

  db.prepare(`UPDATE users SET full_name = ?, home_city = ?, updated_at = datetime('now') WHERE id = ?`).run(
    fullName,
    homeCity,
    req.user!.id
  );

  const updated = db
    .prepare('SELECT id, full_name, email, role, home_city, created_at FROM users WHERE id = ?')
    .get(req.user!.id);
  res.json({ user: updated });
});

app.put('/api/auth/password', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  const currentPassword = String(req.body?.current_password ?? '');
  const newPassword = String(req.body?.new_password ?? '');

  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }

  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as
    | { password_hash: string }
    | undefined;

  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }

  const nextHash = hashPassword(newPassword);
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
    nextHash,
    req.user!.id
  );

  res.json({ success: true, message: 'Password updated securely.' });
});

// ---------------------------------------------------------------------------
// Destinations, Attractions, Local Experiences & Reviews
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Complete India Explorer (All 28 States + All 8 Union Territories)
// ---------------------------------------------------------------------------

app.get('/api/india/territories', (req, res) => {
  const typeFilter = String(req.query.type ?? '').trim();
  const regionFilter = String(req.query.region ?? '').trim();
  const search = String(req.query.q ?? '').trim().toLowerCase();

  const conditions: string[] = [];
  const params: Array<string> = [];

  if (typeFilter === 'State' || typeFilter === 'Union Territory') {
    conditions.push('t.territory_type = ?');
    params.push(typeFilter);
  }
  if (regionFilter && regionFilter !== 'All') {
    conditions.push('t.region = ?');
    params.push(regionFilter);
  }
  if (search) {
    conditions.push(
      `(LOWER(t.name) LIKE ? OR LOWER(t.capital) LIKE ? OR LOWER(t.intro) LIKE ? OR LOWER(t.famous_food) LIKE ?)`
    );
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT t.*,
              (SELECT COUNT(*) FROM destinations d WHERE d.territory_slug = t.slug OR LOWER(d.state) = LOWER(t.name)) AS destination_count,
              (SELECT COUNT(*) FROM attractions a JOIN destinations d2 ON d2.id = a.destination_id WHERE d2.territory_slug = t.slug OR LOWER(d2.state) = LOWER(t.name)) AS attraction_count
       FROM administrative_territories t
       ${whereClause}
       ORDER BY t.territory_type ASC, t.name ASC`
    )
    .all(...params) as Array<Record<string, unknown>>;

  const totals = db
    .prepare(
      `SELECT territory_type, COUNT(*) AS cnt FROM administrative_territories GROUP BY territory_type`
    )
    .all() as Array<{ territory_type: string; cnt: number }>;

  const statesCount = totals.find((t) => t.territory_type === 'State')?.cnt ?? 0;
  const utsCount = totals.find((t) => t.territory_type === 'Union Territory')?.cnt ?? 0;

  res.json({
    territories: rows.map(mapTerritoryRow),
    regions: INDIA_REGIONS,
    counts: {
      total: statesCount + utsCount,
      states: statesCount,
      unionTerritories: utsCount,
    },
  });
});

app.get('/api/india/territories/:slug', (req, res) => {
  const slug = String(req.params.slug ?? '').trim();
  const row = db
    .prepare(
      `SELECT t.*,
              (SELECT COUNT(*) FROM destinations d WHERE d.territory_slug = t.slug OR LOWER(d.state) = LOWER(t.name)) AS destination_count,
              (SELECT COUNT(*) FROM attractions a JOIN destinations d2 ON d2.id = a.destination_id WHERE d2.territory_slug = t.slug OR LOWER(d2.state) = LOWER(t.name)) AS attraction_count
       FROM administrative_territories t
       WHERE t.slug = ?`
    )
    .get(slug) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'State or Union Territory not found.' });
    return;
  }

  const territory = mapTerritoryRow(row);
  const destRows = db
    .prepare(
      `SELECT * FROM destinations
       WHERE territory_slug = ? OR LOWER(state) = LOWER(?)
       ORDER BY is_featured DESC, name ASC`
    )
    .all(territory.slug, territory.name) as Array<Record<string, unknown>>;

  const destinations = destRows.map(mapDestinationRow);
  const attrRows = db
    .prepare(
      `SELECT a.*, d.name AS destination_name, d.slug AS destination_slug, d.state AS destination_state,
              d.territory_slug, d.territory_type
       FROM attractions a
       JOIN destinations d ON d.id = a.destination_id
       WHERE d.territory_slug = ? OR LOWER(d.state) = LOWER(?)
       ORDER BY a.is_hidden_gem ASC, a.id ASC`
    )
    .all(territory.slug, territory.name) as Array<Record<string, unknown>>;

  const relatedRows = db
    .prepare(
      `SELECT t.*,
              (SELECT COUNT(*) FROM destinations d WHERE d.territory_slug = t.slug OR LOWER(d.state) = LOWER(t.name)) AS destination_count,
              (SELECT COUNT(*) FROM attractions a JOIN destinations d2 ON d2.id = a.destination_id WHERE d2.territory_slug = t.slug OR LOWER(d2.state) = LOWER(t.name)) AS attraction_count
       FROM administrative_territories t
       WHERE t.region = ? AND t.slug != ?
       ORDER BY t.is_featured DESC, t.name ASC
       LIMIT 3`
    )
    .all(territory.region, territory.slug) as Array<Record<string, unknown>>;

  res.json({
    territory,
    destinations,
    attractions: attrRows.map(mapAttractionRow),
    relatedTerritories: relatedRows.map(mapTerritoryRow),
  });
});

app.get('/api/destinations', (req, res) => {
  const search = String(req.query.q ?? '').trim().toLowerCase();
  const category = String(req.query.category ?? '').trim();
  const state = String(req.query.state ?? '').trim();
  const region = String(req.query.region ?? '').trim();
  const season = String(req.query.season ?? '').trim();
  const duration = String(req.query.duration ?? '').trim();
  const budgetMax = req.query.maxBudget ? Number(req.query.maxBudget) : null;
  const sort = String(req.query.sort ?? 'featured');

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (search) {
    conditions.push(
      `(LOWER(name) LIKE ? OR LOWER(state) LIKE ? OR LOWER(description) LIKE ? OR LOWER(sample_local_food) LIKE ? OR EXISTS (SELECT 1 FROM attractions a WHERE a.destination_id = destinations.id AND LOWER(a.name) LIKE ?))`
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  if (category && category !== 'All') {
    const categoryAliases: Record<string, string[]> = {
      Heritage: ['Historical Places', 'Cultural Tourism'],
      Religious: ['Religious Tourism'],
      Cultural: ['Cultural Tourism', 'Historical Places'],
      'Weekend trips': ['Weekend Getaways'],
    };
    if (category === 'Luxury escapes') {
      conditions.push('(is_luxury_escape = 1 OR estimated_daily_budget >= 3500)');
    } else if (category === 'Food tourism') {
      conditions.push(
        `(LOWER(sample_local_food) != '' AND (LOWER(description) LIKE '%cuisine%' OR LOWER(description) LIKE '%culinary%' OR LOWER(description) LIKE '%street food%' OR LOWER(sample_local_food) LIKE '%,%' OR EXISTS (SELECT 1 FROM attractions a WHERE a.destination_id = destinations.id AND (LOWER(a.category) LIKE '%food%' OR LOWER(a.category) LIKE '%market%' OR LOWER(a.description) LIKE '%cuisine%'))))`
      );
    } else if (category === 'Nature') {
      conditions.push(
        `(category IN ('Mountains', 'Wildlife', 'Beaches') OR EXISTS (SELECT 1 FROM attractions a WHERE a.destination_id = destinations.id AND LOWER(a.category) IN ('nature', 'waterfall', 'lake', 'backwaters', 'viewpoint')))`
      );
    } else if (categoryAliases[category]) {
      const list = categoryAliases[category];
      conditions.push(`category IN (${list.map(() => '?').join(', ')})`);
      params.push(...list);
    } else {
      conditions.push('category = ?');
      params.push(category);
    }
  }
  if (state && state !== 'All') {
    conditions.push('state = ?');
    params.push(state);
  }
  if (region && region !== 'All') {
    conditions.push('region = ?');
    params.push(region);
  }
  if (season && season !== 'All') {
    conditions.push('best_season_tag = ?');
    params.push(season);
  }
  if (duration === 'short') {
    conditions.push('suggested_duration_days <= 3');
  } else if (duration === 'medium') {
    conditions.push('suggested_duration_days BETWEEN 4 AND 5');
  } else if (duration === 'long') {
    conditions.push('suggested_duration_days >= 6');
  }
  if (budgetMax !== null && Number.isFinite(budgetMax) && budgetMax > 0) {
    conditions.push('estimated_daily_budget <= ?');
    params.push(budgetMax);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  let orderBy = 'ORDER BY is_featured DESC, is_trending DESC, id ASC';
  if (sort === 'budget_asc') orderBy = 'ORDER BY estimated_daily_budget ASC, name ASC';
  else if (sort === 'budget_desc') orderBy = 'ORDER BY estimated_daily_budget DESC, name ASC';
  else if (sort === 'name_asc') orderBy = 'ORDER BY name ASC';
  else if (sort === 'duration_asc') orderBy = 'ORDER BY suggested_duration_days ASC, name ASC';

  const rows = db
    .prepare(`SELECT * FROM destinations ${whereClause} ${orderBy}`)
    .all(...params) as Array<Record<string, unknown>>;

  const statesRows = db.prepare('SELECT DISTINCT state FROM destinations ORDER BY state ASC').all() as Array<{ state: string }>;
  const categoriesRows = db.prepare('SELECT DISTINCT category FROM destinations ORDER BY category ASC').all() as Array<{ category: string }>;

  res.json({
    destinations: rows.map(mapDestinationRow),
    states: statesRows.map((s) => s.state),
    categories: categoriesRows.map((c) => c.category),
  });
});

app.get('/api/destinations/:slug', (req, res) => {
  const slug = String(req.params.slug ?? '').trim();
  const destRow = db.prepare('SELECT * FROM destinations WHERE slug = ?').get(slug) as
    | Record<string, unknown>
    | undefined;

  if (!destRow) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const destination = mapDestinationRow(destRow);
  const attrRows = db
    .prepare('SELECT * FROM attractions WHERE destination_id = ? ORDER BY is_hidden_gem ASC, id ASC')
    .all(destination.id) as Array<Record<string, unknown>>;

  const relatedRows = db
    .prepare('SELECT * FROM destinations WHERE id != ? AND (category = ? OR state = ?) LIMIT 3')
    .all(destination.id, destination.category, destination.state) as Array<Record<string, unknown>>;

  const reviewRows = db
    .prepare(
      `SELECT r.*, u.full_name AS author_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.destination_id = ? AND r.status = 'published'
       ORDER BY r.created_at DESC`
    )
    .all(destination.id) as Array<Record<string, unknown>>;

  res.json({
    destination: {
      ...destination,
      attractions: attrRows.map(mapAttractionRow),
    },
    related: relatedRows.map(mapDestinationRow),
    reviews: reviewRows,
  });
});

app.get('/api/attractions', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT a.*, d.name AS destination_name, d.slug AS destination_slug, d.state AS destination_state,
              d.territory_slug, d.territory_type, d.region
       FROM attractions a
       JOIN destinations d ON d.id = a.destination_id
       ORDER BY d.name ASC, a.id ASC`
    )
    .all() as Array<Record<string, unknown>>;
  res.json({ attractions: rows.map(mapAttractionRow) });
});

app.get('/api/attractions/:id', (req, res) => {
  const attrId = Number(req.params.id);
  if (!Number.isInteger(attrId) || attrId <= 0) {
    res.status(400).json({ error: 'Invalid attraction id.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT a.*, d.name AS destination_name, d.slug AS destination_slug, d.state AS destination_state,
              d.territory_slug, d.territory_type
       FROM attractions a
       JOIN destinations d ON d.id = a.destination_id
       WHERE a.id = ?`
    )
    .get(attrId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Attraction not found.' });
    return;
  }

  const attraction = mapAttractionRow(row);
  const destRow = db.prepare('SELECT * FROM destinations WHERE id = ?').get(attraction.destination_id) as Record<string, unknown>;
  const destination = mapDestinationRow(destRow);

  const territoryRow = destination.territory_slug
    ? (db.prepare('SELECT * FROM administrative_territories WHERE slug = ?').get(destination.territory_slug) as Record<string, unknown> | undefined)
    : undefined;

  const nearbyRows = db
    .prepare(
      `SELECT a.*, d.name AS destination_name, d.slug AS destination_slug, d.state AS destination_state,
              d.territory_slug, d.territory_type
       FROM attractions a
       JOIN destinations d ON d.id = a.destination_id
       WHERE a.destination_id = ? AND a.id != ?
       ORDER BY a.is_hidden_gem ASC, a.id ASC`
    )
    .all(attraction.destination_id, attraction.id) as Array<Record<string, unknown>>;

  res.json({
    attraction,
    destination,
    territory: territoryRow ? mapTerritoryRow(territoryRow) : null,
    nearbyAttractions: nearbyRows.map(mapAttractionRow),
  });
});

app.get('/api/experiences', (req, res) => {
  const search = String(req.query.q ?? '').trim().toLowerCase();
  const category = String(req.query.category ?? '').trim();

  const destRows = db.prepare('SELECT id, slug, name, state FROM destinations').all() as Array<{
    id: number;
    slug: string;
    name: string;
    state: string;
  }>;
  const bySlug = new Map(destRows.map((d) => [d.slug, d]));

  let list = SEED_LOCAL_EXPERIENCES.map((item, idx) => {
    const d = bySlug.get(item.destination_slug);
    return {
      id: idx + 1,
      destination_id: d?.id ?? 0,
      destination_slug: item.destination_slug,
      destination_name: d?.name ?? item.destination_slug,
      state: d?.state ?? 'India',
      title: item.title,
      category: item.category,
      description: item.description,
      source_type: item.source_type,
      estimated_cost: item.estimated_cost,
      best_slot: item.best_slot,
    };
  });

  if (category && category !== 'All') {
    list = list.filter((e) => e.category === category);
  }
  if (search) {
    list = list.filter(
      (e) =>
        e.title.toLowerCase().includes(search) ||
        e.destination_name.toLowerCase().includes(search) ||
        e.description.toLowerCase().includes(search) ||
        e.state.toLowerCase().includes(search)
    );
  }

  res.json({ experiences: list });
});

app.post('/api/destinations/:slug/reviews', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  const slug = String(req.params.slug ?? '').trim();
  const destRow = db.prepare('SELECT id FROM destinations WHERE slug = ?').get(slug) as { id: number } | undefined;
  if (!destRow) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const title = String(req.body?.title ?? '').trim();
  const comment = String(req.body?.comment ?? '').trim();
  const travelType = String(req.body?.travel_type ?? 'Solo').trim();

  if (title.length < 3 || title.length > 160) {
    res.status(400).json({ error: 'Note headline must be between 3 and 160 characters.' });
    return;
  }
  if (comment.length < 10 || comment.length > 1500) {
    res.status(400).json({ error: 'Traveller note must be between 10 and 1500 characters.' });
    return;
  }

  const inserted = db
    .prepare(
      `INSERT INTO reviews (destination_id, user_id, title, comment, travel_type, status) VALUES (?, ?, ?, ?, ?, 'published')`
    )
    .run(destRow.id, req.user!.id, title, comment, travelType);

  const created = db
    .prepare(
      `SELECT r.*, u.full_name AS author_name FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.id = ?`
    )
    .get(Number(inserted.lastInsertRowid));

  res.status(201).json({ review: created });
});

// ---------------------------------------------------------------------------
// Planner & Budget Endpoints (Deterministic Core + Optional Gemini)
// ---------------------------------------------------------------------------

app.post('/api/planner/generate', (req, res) => {
  const destinationId = Number(req.body?.destination_id);
  const secondaryIds: number[] = Array.isArray(req.body?.secondary_destination_ids)
    ? req.body.secondary_destination_ids
        .map((id: unknown) => Number(id))
        .filter((id: number) => Number.isInteger(id) && id > 0 && id !== destinationId)
        .slice(0, 3)
    : [];
  const startingCity = String(req.body?.starting_city ?? '').trim();
  const departureDate = String(req.body?.departure_date ?? '').trim();
  const returnDate = String(req.body?.return_date ?? '').trim();
  const travellersCount = Number(req.body?.travellers_count);
  const totalBudget = Number(req.body?.total_budget);
  const travelStyle = (String(req.body?.travel_style ?? 'Comfort') as TravelStyle) || 'Comfort';
  const interests = Array.isArray(req.body?.interests) ? (req.body.interests as InterestTag[]) : [];
  const accommodationPref = (String(req.body?.accommodation_pref ?? '3-Star Boutique') as AccommodationPreference);
  const transportPref = (String(req.body?.transport_pref ?? 'Train / Bus') as TransportPreference);
  const customOverrides = (req.body?.custom_overrides ?? undefined) as Partial<BudgetBreakdown> | undefined;

  const check = validateTripPlanInput({
    destinationId,
    startingCity,
    departureDate,
    returnDate,
    travellersCount,
    totalBudget,
    interests,
  });

  if (!check.valid) {
    res.status(400).json({ error: Object.values(check.errors)[0], errors: check.errors });
    return;
  }

  const destRow = db.prepare('SELECT * FROM destinations WHERE id = ?').get(destinationId) as
    | Record<string, unknown>
    | undefined;
  if (!destRow) {
    res.status(404).json({ error: 'Selected destination was not found.' });
    return;
  }

  const destination = mapDestinationRow(destRow);
  const attrRows = db
    .prepare('SELECT * FROM attractions WHERE destination_id = ?')
    .all(destination.id) as Array<Record<string, unknown>>;
  const attractions = attrRows.map(mapAttractionRow);

  const secondaryStops = secondaryIds
    .map((secId) => {
      const row = db.prepare('SELECT * FROM destinations WHERE id = ?').get(secId) as Record<string, unknown> | undefined;
      if (!row) return null;
      const secDest = mapDestinationRow(row);
      const secAttrs = (
        db.prepare('SELECT * FROM attractions WHERE destination_id = ?').all(secDest.id) as Array<Record<string, unknown>>
      ).map(mapAttractionRow);
      return { destination: secDest, attractions: secAttrs };
    })
    .filter((item): item is { destination: Destination; attractions: Attraction[] } => item !== null);

  const dateCheck = validateTripDates(departureDate, returnDate);
  const numDays = dateCheck.numDays;

  const days = generateDayWiseItinerary({
    destination,
    attractions,
    secondaryDestinations: secondaryStops,
    numDays,
    startingCity,
    travelStyle,
    interests,
    travellersCount,
  });

  const avgDailyBudget = Math.round(
    ([destination, ...secondaryStops.map((s) => s.destination)].reduce(
      (sum, d) => sum + d.estimated_daily_budget,
      0
    )) /
      (1 + secondaryStops.length)
  );

  const budget = calculateTripBudget({
    destinationDailyBudget: avgDailyBudget,
    numDays,
    travellersCount,
    userBudget: totalBudget,
    travelStyle,
    accommodationPref,
    transportPref,
    customOverrides,
  });

  const routeSummary = buildRouteSummary(
    startingCity,
    destination,
    secondaryStops.map((s) => s.destination)
  );

  res.json({
    destination,
    secondaryDestinations: secondaryStops.map((s) => s.destination),
    routeSummary,
    numDays,
    days,
    budget,
  });
});

app.post('/api/planner/regenerate-day', (req, res) => {
  const destinationId = Number(req.body?.destination_id);
  const secondaryIds: number[] = Array.isArray(req.body?.secondary_destination_ids)
    ? req.body.secondary_destination_ids
        .map((id: unknown) => Number(id))
        .filter((id: number) => Number.isInteger(id) && id > 0 && id !== destinationId)
        .slice(0, 3)
    : [];
  const dayNumber = Number(req.body?.day_number);
  const totalDays = Number(req.body?.total_days);
  const startingCity = String(req.body?.starting_city ?? 'New Delhi').trim();
  const travelStyle = (String(req.body?.travel_style ?? 'Comfort') as TravelStyle);
  const interests: InterestTag[] = Array.isArray(req.body?.interests)
    ? (req.body.interests as InterestTag[])
    : ['Culture'];
  const travellersCount = Math.max(1, Number(req.body?.travellers_count) || 1);
  const seedOffset = Number(req.body?.seed_offset) || 1;

  const destRow = db.prepare('SELECT * FROM destinations WHERE id = ?').get(destinationId) as
    | Record<string, unknown>
    | undefined;
  if (!destRow) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const destination = mapDestinationRow(destRow);
  const attrRows = db
    .prepare('SELECT * FROM attractions WHERE destination_id = ?')
    .all(destination.id) as Array<Record<string, unknown>>;

  const secondaryStops = secondaryIds
    .map((secId) => {
      const row = db.prepare('SELECT * FROM destinations WHERE id = ?').get(secId) as Record<string, unknown> | undefined;
      if (!row) return null;
      const secDest = mapDestinationRow(row);
      const secAttrs = (
        db.prepare('SELECT * FROM attractions WHERE destination_id = ?').all(secDest.id) as Array<Record<string, unknown>>
      ).map(mapAttractionRow);
      return { destination: secDest, attractions: secAttrs };
    })
    .filter((item): item is { destination: Destination; attractions: Attraction[] } => item !== null);

  const day = regenerateSingleDay({
    dayNumber: Math.max(1, Math.min(totalDays, dayNumber)),
    totalDays: Math.max(1, totalDays),
    destination,
    attractions: attrRows.map(mapAttractionRow),
    secondaryDestinations: secondaryStops,
    startingCity,
    travelStyle,
    interests,
    travellersCount,
    seedOffset,
  });

  res.json({ day });
});

app.post('/api/planner/enhance', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(200).json({
      available: false,
      tips: [],
      message: 'Optional AI tips are disabled (no Gemini API key configured). Core planner remains fully functional.',
    });
    return;
  }

  const destinationName = String(req.body?.destination_name ?? '').trim();
  const travelStyle = String(req.body?.travel_style ?? 'Standard');
  const interests = Array.isArray(req.body?.interests) ? req.body.interests.join(', ') : 'Culture';

  if (!destinationName) {
    res.status(400).json({ error: 'Destination name is required.' });
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Give 3 concise, practical, local travel tips for visiting ${destinationName}, India with a ${travelStyle} budget focusing on ${interests}. Do not invent ticket prices or opening hours. Return plain bullet lines.`,
    });
    const text = response.text ?? '';
    const tips = text
      .split('\n')
      .map((line) => line.replace(/^[-*•\d.]+\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 4);

    res.json({ available: true, tips });
  } catch {
    res.status(200).json({
      available: false,
      tips: [],
      message: 'Optional AI enhancement service unavailable right now. Deterministic itinerary generated cleanly.',
    });
  }
});

// ---------------------------------------------------------------------------
// Saved Favourites & User Trips CRUD (Private, Auth + CSRF + Ownership)
// ---------------------------------------------------------------------------

app.get('/api/favorites', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT d.*, sd.created_at AS saved_at
       FROM saved_destinations sd
       JOIN destinations d ON d.id = sd.destination_id
       WHERE sd.user_id = ?
       ORDER BY sd.created_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({ favorites: rows.map(mapDestinationRow) });
});

app.post('/api/favorites/toggle', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  const destinationId = Number(req.body?.destination_id);
  if (!Number.isInteger(destinationId) || destinationId <= 0) {
    res.status(400).json({ error: 'Valid destination_id is required.' });
    return;
  }

  const dest = db.prepare('SELECT id FROM destinations WHERE id = ?').get(destinationId);
  if (!dest) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM saved_destinations WHERE user_id = ? AND destination_id = ?')
    .get(req.user!.id, destinationId) as { id: number } | undefined;

  if (existing) {
    db.prepare('DELETE FROM saved_destinations WHERE id = ?').run(existing.id);
    res.json({ saved: false });
  } else {
    db.prepare('INSERT INTO saved_destinations (user_id, destination_id) VALUES (?, ?)').run(
      req.user!.id,
      destinationId
    );
    res.json({ saved: true });
  }
});

function hydrateTrip(tripRow: Record<string, unknown>) {
  const tripId = Number(tripRow.id);
  const dayRows = db
    .prepare('SELECT * FROM trip_days WHERE trip_id = ? ORDER BY day_number ASC')
    .all(tripId) as Array<Record<string, unknown>>;

  const days: TripDay[] = dayRows.map((d) => {
    const acts = db
      .prepare('SELECT * FROM trip_activities WHERE trip_day_id = ? ORDER BY sort_order ASC, id ASC')
      .all(Number(d.id)) as Array<Record<string, unknown>>;
    return {
      day_number: Number(d.day_number),
      title: String(d.title),
      activities: acts.map((a) => ({
        id: Number(a.id),
        day_number: Number(d.day_number),
        sort_order: Number(a.sort_order),
        title: String(a.title),
        description: String(a.description),
        suggested_time: String(a.suggested_time),
        estimated_expense: Number(a.estimated_expense),
        location_name: String(a.location_name),
        category: String(a.category),
      })),
    };
  });

  let secondaryDestinations: string[] = [];
  try {
    secondaryDestinations = JSON.parse(String(tripRow.secondary_destinations_json ?? '[]'));
  } catch {
    secondaryDestinations = [];
  }

  return {
    id: tripId,
    user_id: Number(tripRow.user_id),
    destination_id: Number(tripRow.destination_id),
    destination_name: String(tripRow.destination_name),
    destination_state: String(tripRow.destination_state),
    destination_slug: String(tripRow.destination_slug),
    title: String(tripRow.title),
    starting_city: String(tripRow.starting_city),
    departure_date: String(tripRow.departure_date),
    return_date: String(tripRow.return_date),
    travellers_count: Number(tripRow.travellers_count),
    num_days: Number(tripRow.num_days),
    total_budget: Number(tripRow.total_budget),
    travel_style: String(tripRow.travel_style),
    interests: JSON.parse(String(tripRow.interests_json)),
    accommodation_pref: String(tripRow.accommodation_pref),
    transport_pref: String(tripRow.transport_pref),
    budget_breakdown: JSON.parse(String(tripRow.budget_breakdown_json)),
    estimated_total_cost: Number(tripRow.estimated_total_cost),
    status: String(tripRow.status),
    notes: String(tripRow.notes ?? ''),
    secondary_destinations: secondaryDestinations,
    route_summary: String(tripRow.route_summary ?? ''),
    created_at: String(tripRow.created_at),
    updated_at: String(tripRow.updated_at),
    days,
  };
}

app.get('/api/trips', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT t.*, d.name AS destination_name, d.state AS destination_state, d.slug AS destination_slug
       FROM trips t
       JOIN destinations d ON d.id = t.destination_id
       WHERE t.user_id = ?
       ORDER BY t.created_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({ trips: rows.map(hydrateTrip) });
});

app.get('/api/trips/:id', requireAuth, (req: AuthedRequest, res) => {
  const tripId = Number(req.params.id);
  const row = db
    .prepare(
      `SELECT t.*, d.name AS destination_name, d.state AS destination_state, d.slug AS destination_slug
       FROM trips t
       JOIN destinations d ON d.id = t.destination_id
       WHERE t.id = ?`
    )
    .get(tripId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Trip not found.' });
    return;
  }
  if (Number(row.user_id) !== req.user!.id && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'You do not have permission to view this trip.' });
    return;
  }

  res.json({ trip: hydrateTrip(row) });
});

app.post('/api/trips', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  const destinationId = Number(req.body?.destination_id);
  const title = String(req.body?.title ?? '').trim();
  const startingCity = String(req.body?.starting_city ?? '').trim();
  const departureDate = String(req.body?.departure_date ?? '').trim();
  const returnDate = String(req.body?.return_date ?? '').trim();
  const travellersCount = Number(req.body?.travellers_count);
  const totalBudget = Number(req.body?.total_budget);
  const travelStyle = String(req.body?.travel_style ?? 'Standard') as TravelStyle;
  const interests = Array.isArray(req.body?.interests) ? (req.body.interests as InterestTag[]) : [];
  const accommodationPref = String(req.body?.accommodation_pref ?? '3-Star Boutique') as AccommodationPreference;
  const transportPref = String(req.body?.transport_pref ?? 'Train / Bus') as TransportPreference;
  const budgetBreakdown = req.body?.budget_breakdown as BudgetBreakdown;
  const estimatedTotalCost = Number(req.body?.estimated_total_cost);
  const days = Array.isArray(req.body?.days) ? (req.body.days as TripDay[]) : [];
  const notes = String(req.body?.notes ?? '').trim();
  const secondaryDestinations = Array.isArray(req.body?.secondary_destinations)
    ? req.body.secondary_destinations.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 3)
    : [];
  const routeSummary = String(req.body?.route_summary ?? '').trim();

  const check = validateTripPlanInput({
    destinationId,
    startingCity,
    departureDate,
    returnDate,
    travellersCount,
    totalBudget,
    interests,
  });

  if (!check.valid) {
    res.status(400).json({ error: Object.values(check.errors)[0] });
    return;
  }

  const dateCheck = validateTripDates(departureDate, returnDate);
  const dest = db.prepare('SELECT id, name FROM destinations WHERE id = ?').get(destinationId) as
    | { id: number; name: string }
    | undefined;
  if (!dest) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const tripTitle = title || `${dest.name} Trip Plan`;
  const computedTotal =
    budgetBreakdown && Number.isFinite(estimatedTotalCost)
      ? Math.round(estimatedTotalCost)
      : Math.round(totalBudget);

  db.exec('BEGIN');
  try {
    const tripRes = db
      .prepare(
        `INSERT INTO trips (
          user_id, destination_id, title, starting_city, departure_date, return_date,
          travellers_count, num_days, total_budget, travel_style, interests_json,
          accommodation_pref, transport_pref, budget_breakdown_json, estimated_total_cost,
          status, notes, secondary_destinations_json, route_summary
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'upcoming', ?, ?, ?)`
      )
      .run(
        req.user!.id,
        destinationId,
        tripTitle,
        startingCity,
        departureDate,
        returnDate,
        travellersCount,
        dateCheck.numDays,
        Math.round(totalBudget),
        travelStyle,
        JSON.stringify(interests),
        accommodationPref,
        transportPref,
        JSON.stringify(budgetBreakdown ?? {}),
        computedTotal,
        notes,
        JSON.stringify(secondaryDestinations),
        routeSummary
      );

    const tripId = Number(tripRes.lastInsertRowid);
    const insertDay = db.prepare('INSERT INTO trip_days (trip_id, day_number, title) VALUES (?, ?, ?)');
    const insertAct = db.prepare(
      `INSERT INTO trip_activities (trip_day_id, sort_order, title, description, suggested_time, estimated_expense, location_name, category)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const day of days) {
      const dRes = insertDay.run(tripId, day.day_number, day.title);
      const dayId = Number(dRes.lastInsertRowid);
      for (let i = 0; i < day.activities.length; i++) {
        const act = day.activities[i];
        insertAct.run(
          dayId,
          i + 1,
          String(act.title ?? 'Activity'),
          String(act.description ?? ''),
          String(act.suggested_time ?? 'Flexible'),
          Math.max(0, Math.round(Number(act.estimated_expense) || 0)),
          String(act.location_name ?? dest.name),
          String(act.category ?? 'General')
        );
      }
    }

    db.exec('COMMIT');

    const created = db
      .prepare(
        `SELECT t.*, d.name AS destination_name, d.state AS destination_state, d.slug AS destination_slug
         FROM trips t JOIN destinations d ON d.id = t.destination_id WHERE t.id = ?`
      )
      .get(tripId) as Record<string, unknown>;

    res.status(201).json({ trip: hydrateTrip(created) });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

app.put('/api/trips/:id', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  const tripId = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM trips WHERE id = ?').get(tripId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Trip not found.' });
    return;
  }
  if (Number(existing.user_id) !== req.user!.id) {
    res.status(403).json({ error: 'You cannot modify another traveller’s trip.' });
    return;
  }

  const title = String(req.body?.title ?? existing.title).trim();
  const status = String(req.body?.status ?? existing.status);
  const notes = String(req.body?.notes ?? existing.notes ?? '').trim();
  const totalBudget = Number(req.body?.total_budget ?? existing.total_budget);
  const budgetBreakdown = req.body?.budget_breakdown ?? JSON.parse(String(existing.budget_breakdown_json));
  const estimatedTotalCost = Number(req.body?.estimated_total_cost ?? existing.estimated_total_cost);
  const days = Array.isArray(req.body?.days) ? (req.body.days as TripDay[]) : null;

  if (!['upcoming', 'completed', 'draft'].includes(status)) {
    res.status(400).json({ error: 'Invalid trip status.' });
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE trips
       SET title = ?, status = ?, notes = ?, total_budget = ?,
           budget_breakdown_json = ?, estimated_total_cost = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      title || String(existing.title),
      status,
      notes,
      Math.max(1000, Math.round(totalBudget)),
      JSON.stringify(budgetBreakdown),
      Math.max(0, Math.round(estimatedTotalCost)),
      tripId
    );

    if (days) {
      db.prepare('DELETE FROM trip_days WHERE trip_id = ?').run(tripId);
      const insertDay = db.prepare('INSERT INTO trip_days (trip_id, day_number, title) VALUES (?, ?, ?)');
      const insertAct = db.prepare(
        `INSERT INTO trip_activities (trip_day_id, sort_order, title, description, suggested_time, estimated_expense, location_name, category)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const day of days) {
        const dRes = insertDay.run(tripId, day.day_number, day.title);
        const dayId = Number(dRes.lastInsertRowid);
        for (let i = 0; i < day.activities.length; i++) {
          const act = day.activities[i];
          insertAct.run(
            dayId,
            i + 1,
            String(act.title ?? 'Activity'),
            String(act.description ?? ''),
            String(act.suggested_time ?? 'Flexible'),
            Math.max(0, Math.round(Number(act.estimated_expense) || 0)),
            String(act.location_name ?? ''),
            String(act.category ?? 'General')
          );
        }
      }
    }

    db.exec('COMMIT');

    const updated = db
      .prepare(
        `SELECT t.*, d.name AS destination_name, d.state AS destination_state, d.slug AS destination_slug
         FROM trips t JOIN destinations d ON d.id = t.destination_id WHERE t.id = ?`
      )
      .get(tripId) as Record<string, unknown>;
    res.json({ trip: hydrateTrip(updated) });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

app.delete('/api/trips/:id', requireAuth, requireCsrf, (req: AuthedRequest, res) => {
  const tripId = Number(req.params.id);
  const existing = db.prepare('SELECT user_id FROM trips WHERE id = ?').get(tripId) as
    | { user_id: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Trip not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You cannot delete another traveller’s trip.' });
    return;
  }

  db.prepare('DELETE FROM trips WHERE id = ?').run(tripId);
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Public Contact & Newsletter Endpoints
// ---------------------------------------------------------------------------

app.post('/api/contact', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const subject = String(req.body?.subject ?? '').trim();
  const message = String(req.body?.message ?? '').trim();

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your name.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (subject.length < 3 || message.length < 10) {
    res.status(400).json({ error: 'Please provide a subject and a detailed message (min 10 characters).' });
    return;
  }

  db.prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)').run(
    name,
    email,
    subject,
    message
  );

  res.status(201).json({ success: true, message: 'Thank you. Your message has been recorded.' });
});

app.post('/api/newsletter', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM newsletter_subscribers WHERE email = ?').get(email);
  if (existing) {
    res.status(200).json({ success: true, message: 'You are already subscribed to TripSaathi dispatches.' });
    return;
  }

  db.prepare('INSERT INTO newsletter_subscribers (email) VALUES (?)').run(email);
  res.status(201).json({ success: true, message: 'Subscribed successfully to TripSaathi travel dispatches.' });
});

// ---------------------------------------------------------------------------
// Protected Admin Endpoints (RBAC: Admin Role Only)
// ---------------------------------------------------------------------------

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const stats = {
    totalUsers: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
    totalDestinations: (db.prepare('SELECT COUNT(*) AS c FROM destinations').get() as { c: number }).c,
    totalAttractions: (db.prepare('SELECT COUNT(*) AS c FROM attractions').get() as { c: number }).c,
    totalTrips: (db.prepare('SELECT COUNT(*) AS c FROM trips').get() as { c: number }).c,
    totalReviews: (db.prepare('SELECT COUNT(*) AS c FROM reviews').get() as { c: number }).c,
    totalSubscribers: (db.prepare('SELECT COUNT(*) AS c FROM newsletter_subscribers').get() as { c: number }).c,
  };

  const users = db
    .prepare('SELECT id, full_name, email, role, home_city, created_at FROM users ORDER BY created_at DESC')
    .all();

  const reviews = db
    .prepare(
      `SELECT r.*, u.full_name AS author_name, d.name AS destination_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       JOIN destinations d ON d.id = r.destination_id
       ORDER BY r.created_at DESC`
    )
    .all();

  const tripStats = db
    .prepare(
      `SELECT d.name AS destination_name, COUNT(t.id) AS trip_count, COALESCE(AVG(t.total_budget), 0) AS avg_budget
       FROM destinations d
       LEFT JOIN trips t ON t.destination_id = d.id
       GROUP BY d.id
       HAVING trip_count > 0
       ORDER BY trip_count DESC`
    )
    .all();

  res.json({ stats, users, reviews, tripStats });
});

app.post('/api/admin/destinations', requireAdmin, requireCsrf, (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const state = String(req.body?.state ?? '').trim();
  const category = String(req.body?.category ?? 'Cultural Tourism').trim();
  const description = String(req.body?.description ?? '').trim();
  const bestTime = String(req.body?.best_time_to_visit ?? 'October to March').trim();
  const dailyBudget = Number(req.body?.estimated_daily_budget) || 2500;
  const duration = Number(req.body?.suggested_duration_days) || 3;
  const imageUrl = String(req.body?.image_url ?? '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg').trim();
  const travelTips = String(req.body?.travel_tips ?? '').trim();
  const latitude = Number(req.body?.latitude);
  const longitude = Number(req.body?.longitude);
  const isFeatured = Boolean(req.body?.is_featured) ? 1 : 0;
  const isTrending = Boolean(req.body?.is_trending) ? 1 : 0;
  const sampleLocalFood = String(req.body?.sample_local_food ?? '').trim();

  if (name.length < 2 || state.length < 2 || description.length < 10) {
    res.status(400).json({ error: 'Name, state, and a descriptive summary are required.' });
    return;
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    return;
  }

  const baseSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const slugExists = db.prepare('SELECT id FROM destinations WHERE slug = ?').get(baseSlug);
  const slug = slugExists ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const result = db
    .prepare(
      `INSERT INTO destinations (
        slug, name, state, country, category, description, best_time_to_visit,
        estimated_daily_budget, suggested_duration_days, image_url, travel_tips,
        latitude, longitude, is_featured, is_trending, sample_local_food
      ) VALUES (?, ?, ?, 'India', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      name,
      state,
      category,
      description,
      bestTime,
      Math.max(500, Math.round(dailyBudget)),
      Math.max(1, Math.min(20, Math.round(duration))),
      imageUrl,
      travelTips || 'Verify local seasonal timings before departure.',
      latitude,
      longitude,
      isFeatured,
      isTrending,
      sampleLocalFood
    );

  const created = db
    .prepare('SELECT * FROM destinations WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;
  res.status(201).json({ destination: mapDestinationRow(created) });
});

app.put('/api/admin/destinations/:id', requireAdmin, requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM destinations WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const name = String(req.body?.name ?? existing.name).trim();
  const state = String(req.body?.state ?? existing.state).trim();
  const category = String(req.body?.category ?? existing.category).trim();
  const description = String(req.body?.description ?? existing.description).trim();
  const bestTime = String(req.body?.best_time_to_visit ?? existing.best_time_to_visit).trim();
  const dailyBudget = Number(req.body?.estimated_daily_budget ?? existing.estimated_daily_budget);
  const duration = Number(req.body?.suggested_duration_days ?? existing.suggested_duration_days);
  const travelTips = String(req.body?.travel_tips ?? existing.travel_tips).trim();
  const isFeatured = req.body?.is_featured !== undefined ? (req.body.is_featured ? 1 : 0) : Number(existing.is_featured);
  const isTrending = req.body?.is_trending !== undefined ? (req.body.is_trending ? 1 : 0) : Number(existing.is_trending);

  db.prepare(
    `UPDATE destinations
     SET name = ?, state = ?, category = ?, description = ?, best_time_to_visit = ?,
         estimated_daily_budget = ?, suggested_duration_days = ?, travel_tips = ?,
         is_featured = ?, is_trending = ?
     WHERE id = ?`
  ).run(
    name,
    state,
    category,
    description,
    bestTime,
    Math.max(500, Math.round(dailyBudget)),
    Math.max(1, Math.min(20, Math.round(duration))),
    travelTips,
    isFeatured,
    isTrending,
    id
  );

  const updated = db.prepare('SELECT * FROM destinations WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({ destination: mapDestinationRow(updated) });
});

app.delete('/api/admin/destinations/:id', requireAdmin, requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM destinations WHERE id = ?').get(id);
  if (!existing) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }
  db.prepare('DELETE FROM destinations WHERE id = ?').run(id);
  res.json({ success: true });
});

app.post('/api/admin/attractions', requireAdmin, requireCsrf, (req, res) => {
  const destinationId = Number(req.body?.destination_id);
  const name = String(req.body?.name ?? '').trim();
  const category = String(req.body?.category ?? 'Heritage').trim();
  const description = String(req.body?.description ?? '').trim();
  const suggestedTime = String(req.body?.suggested_time ?? '09:00 AM – 11:00 AM').trim();
  const estimatedCost = Math.max(0, Math.round(Number(req.body?.estimated_cost) || 0));
  const isHiddenGem = Boolean(req.body?.is_hidden_gem) ? 1 : 0;
  const editorialNote = String(req.body?.editorial_note ?? '').trim();

  if (!Number.isInteger(destinationId) || name.length < 2 || description.length < 5) {
    res.status(400).json({ error: 'Destination, attraction name, and description are required.' });
    return;
  }

  const dest = db.prepare('SELECT id FROM destinations WHERE id = ?').get(destinationId);
  if (!dest) {
    res.status(404).json({ error: 'Destination not found.' });
    return;
  }

  const resInsert = db
    .prepare(
      `INSERT INTO attractions (destination_id, name, category, description, suggested_time, estimated_cost, latitude, longitude, is_hidden_gem, editorial_note)
       VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`
    )
    .run(destinationId, name, category, description, suggestedTime, estimatedCost, isHiddenGem, editorialNote);

  const created = db
    .prepare('SELECT * FROM attractions WHERE id = ?')
    .get(Number(resInsert.lastInsertRowid)) as Record<string, unknown>;
  res.status(201).json({ attraction: mapAttractionRow(created) });
});

app.delete('/api/admin/attractions/:id', requireAdmin, requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM attractions WHERE id = ?').run(id);
  res.json({ success: true });
});

app.put('/api/admin/reviews/:id', requireAdmin, requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status ?? 'published');
  if (!['published', 'hidden'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }
  db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(status, id);
  res.json({ success: true });
});

app.delete('/api/admin/reviews/:id', requireAdmin, requireCsrf, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Vite Middleware (Dev) / Static Dist (Prod)
// ---------------------------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TripSaathi server running on http://localhost:${PORT}`);
  });
}

startServer();
