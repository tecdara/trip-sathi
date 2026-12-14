import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { SEED_DESTINATIONS } from '../src/data/destinationsData';
import {
  ALL_INDIA_TERRITORIES,
  EXTRA_ATTRACTIONS_BY_DESTINATION_SLUG,
  INDIA_REGIONS,
  NEW_TERRITORY_DESTINATIONS,
} from '../src/data/indiaTerritoriesData';
import { calculateTripBudget, generateDayWiseItinerary } from '../src/lib/plannerEngine';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'tripsaathi.sqlite');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function hashSeedPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function hasColumn(tableName: string, columnName: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === columnName);
}

function inferSeasonTag(bestTime: string): string {
  const lower = bestTime.toLowerCase();
  if (lower.includes('all') || lower.includes('year')) return 'Year-round';
  if (lower.includes('june') || lower.includes('may') || lower.includes('july') || lower.includes('monsoon')) {
    if (lower.includes('october') || lower.includes('november')) return 'Spring & Autumn';
    return 'Summer & Monsoon';
  }
  return 'Winter (Oct–Mar)';
}

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      home_city TEXT NOT NULL DEFAULT 'New Delhi',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      csrf_token TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS regions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      tagline TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS administrative_territories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      territory_type TEXT NOT NULL CHECK (territory_type IN ('State', 'Union Territory')),
      region TEXT NOT NULL,
      capital TEXT NOT NULL,
      intro TEXT NOT NULL,
      culture TEXT NOT NULL,
      famous_food TEXT NOT NULL,
      best_season TEXT NOT NULL,
      estimated_daily_budget INTEGER NOT NULL,
      hero_image TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      popular_experiences_json TEXT NOT NULL DEFAULT '[]',
      is_featured INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS destination_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS travel_seasons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      months TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS destinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      state TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      best_time_to_visit TEXT NOT NULL,
      estimated_daily_budget INTEGER NOT NULL,
      suggested_duration_days INTEGER NOT NULL DEFAULT 3,
      image_url TEXT NOT NULL,
      travel_tips TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_trending INTEGER NOT NULL DEFAULT 0,
      sample_local_food TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS destination_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      destination_id INTEGER NOT NULL,
      image_url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE,
      UNIQUE (destination_id, image_url)
    );

    CREATE TABLE IF NOT EXISTS attractions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      destination_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      suggested_time TEXT NOT NULL,
      estimated_cost INTEGER NOT NULL DEFAULT 0,
      latitude REAL,
      longitude REAL,
      is_hidden_gem INTEGER NOT NULL DEFAULT 0,
      editorial_note TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS map_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('territory', 'destination', 'attraction')),
      entity_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      territory_slug TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      UNIQUE (entity_type, entity_id)
    );

    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      destination_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      starting_city TEXT NOT NULL,
      departure_date TEXT NOT NULL,
      return_date TEXT NOT NULL,
      travellers_count INTEGER NOT NULL DEFAULT 1,
      num_days INTEGER NOT NULL DEFAULT 3,
      total_budget INTEGER NOT NULL,
      travel_style TEXT NOT NULL DEFAULT 'Comfort',
      interests_json TEXT NOT NULL,
      accommodation_pref TEXT NOT NULL,
      transport_pref TEXT NOT NULL,
      budget_breakdown_json TEXT NOT NULL,
      estimated_total_cost INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'completed', 'draft')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trip_days (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_id INTEGER NOT NULL,
      day_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
      UNIQUE (trip_id, day_number)
    );

    CREATE TABLE IF NOT EXISTS trip_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_day_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      suggested_time TEXT NOT NULL,
      estimated_expense INTEGER NOT NULL DEFAULT 0,
      location_name TEXT NOT NULL,
      category TEXT NOT NULL,
      FOREIGN KEY (trip_day_id) REFERENCES trip_days(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS saved_destinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      destination_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE,
      UNIQUE (user_id, destination_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      destination_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      travel_type TEXT NOT NULL DEFAULT 'Solo',
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (destination_id) REFERENCES destinations(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      subscribed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_dest_category ON destinations(category);
    CREATE INDEX IF NOT EXISTS idx_dest_state ON destinations(state);
    CREATE INDEX IF NOT EXISTS idx_attr_dest ON attractions(destination_id);
    CREATE INDEX IF NOT EXISTS idx_trips_user ON trips(user_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_dest ON reviews(destination_id);
    CREATE INDEX IF NOT EXISTS idx_territory_type ON administrative_territories(territory_type);
    CREATE INDEX IF NOT EXISTS idx_territory_region ON administrative_territories(region);
  `);

  // Safe non-destructive column migrations for existing databases
  if (!hasColumn('destinations', 'region')) {
    db.exec(`ALTER TABLE destinations ADD COLUMN region TEXT NOT NULL DEFAULT 'North';`);
  }
  if (!hasColumn('destinations', 'territory_type')) {
    db.exec(`ALTER TABLE destinations ADD COLUMN territory_type TEXT NOT NULL DEFAULT 'State';`);
  }
  if (!hasColumn('destinations', 'territory_slug')) {
    db.exec(`ALTER TABLE destinations ADD COLUMN territory_slug TEXT NOT NULL DEFAULT '';`);
  }
  if (!hasColumn('destinations', 'best_season_tag')) {
    db.exec(`ALTER TABLE destinations ADD COLUMN best_season_tag TEXT NOT NULL DEFAULT 'Winter (Oct–Mar)';`);
  }
  if (!hasColumn('destinations', 'is_luxury_escape')) {
    db.exec(`ALTER TABLE destinations ADD COLUMN is_luxury_escape INTEGER NOT NULL DEFAULT 0;`);
  }
  if (!hasColumn('trips', 'secondary_destinations_json')) {
    db.exec(`ALTER TABLE trips ADD COLUMN secondary_destinations_json TEXT NOT NULL DEFAULT '[]';`);
  }
  if (!hasColumn('trips', 'route_summary')) {
    db.exec(`ALTER TABLE trips ADD COLUMN route_summary TEXT NOT NULL DEFAULT '';`);
  }

  db.exec(`CREATE INDEX IF NOT EXISTS idx_dest_region ON destinations(region);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_dest_territory ON destinations(territory_slug);`);

  // Seed or update regions (7 regions)
  const upsertRegion = db.prepare(`
    INSERT INTO regions (slug, name, tagline, description)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      tagline = excluded.tagline,
      description = excluded.description
  `);
  for (const r of INDIA_REGIONS) {
    upsertRegion.run(r.slug, r.name, r.tagline, r.description);
  }

  // Seed or update travel seasons
  const seasons = [
    { slug: 'winter', name: 'Winter (Oct–Mar)', months: 'October to March', description: 'Crisp skies across Rajasthan, Goa, Central India, South India, and coastal islands.' },
    { slug: 'spring-autumn', name: 'Spring & Autumn', months: 'March to May & Sep to Nov', description: 'Clear Himalayan passes, Northeast valleys, and blooming tea ridges.' },
    { slug: 'summer-monsoon', name: 'Summer & Monsoon', months: 'May to September', description: 'High-altitude Ladakh and Spiti escapes alongside Sahyadri waterfall retreats.' },
    { slug: 'year-round', name: 'Year-round', months: 'All Seasons', description: 'Urban heritage hubs and temperate hill retreats accessible year-round.' },
  ];
  const upsertSeason = db.prepare(`
    INSERT INTO travel_seasons (slug, name, months, description)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET name = excluded.name, months = excluded.months, description = excluded.description
  `);
  for (const s of seasons) {
    upsertSeason.run(s.slug, s.name, s.months, s.description);
  }

  // Seed luxury discovery categories
  const categoryList = [
    { slug: 'mountains', name: 'Mountains', description: 'Himalayan ridges, tea hills, and alpine monasteries.' },
    { slug: 'beaches', name: 'Beaches', description: 'Coral atolls, Konkan coves, and serene coastlines.' },
    { slug: 'heritage', name: 'Heritage', description: 'Fortresses, stepwells, caves, and UNESCO monuments.' },
    { slug: 'wildlife', name: 'Wildlife', description: 'National parks, wetlands, and biosphere trails.' },
    { slug: 'adventure', name: 'Adventure', description: 'High passes, valley treks, reef dives, and river rapids.' },
    { slug: 'religious', name: 'Religious', description: 'Riverfront ghats, sacred shrines, and ancient stupas.' },
    { slug: 'cultural', name: 'Cultural', description: 'Living crafts, bazaars, music, and heritage lanes.' },
    { slug: 'food-tourism', name: 'Food tourism', description: 'Regional kitchens, spice trails, and heritage street food.' },
    { slug: 'nature', name: 'Nature', description: 'Canyons, root bridges, waterfalls, and botanical lakes.' },
    { slug: 'luxury-escapes', name: 'Luxury escapes', description: 'Palace lakes, island atolls, and refined retreats.' },
    { slug: 'weekend-trips', name: 'Weekend trips', description: 'Short 2–3 day coastal, fort, and hill breaks.' },
  ];
  const upsertCategory = db.prepare(`
    INSERT INTO destination_categories (slug, name, description)
    VALUES (?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET name = excluded.name, description = excluded.description
  `);
  for (const c of categoryList) {
    upsertCategory.run(c.slug, c.name, c.description);
  }

  // Upsert all 28 States + 8 Union Territories cleanly
  const upsertTerritory = db.prepare(`
    INSERT INTO administrative_territories (
      slug, name, territory_type, region, capital, intro, culture, famous_food,
      best_season, estimated_daily_budget, hero_image, latitude, longitude,
      popular_experiences_json, is_featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      territory_type = excluded.territory_type,
      region = excluded.region,
      capital = excluded.capital,
      intro = excluded.intro,
      culture = excluded.culture,
      famous_food = excluded.famous_food,
      best_season = excluded.best_season,
      estimated_daily_budget = excluded.estimated_daily_budget,
      hero_image = excluded.hero_image,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      popular_experiences_json = excluded.popular_experiences_json,
      is_featured = excluded.is_featured
  `);

  db.exec('BEGIN');
  try {
    for (const t of ALL_INDIA_TERRITORIES) {
      upsertTerritory.run(
        t.slug,
        t.name,
        t.territory_type,
        t.region,
        t.capital,
        t.intro,
        t.culture,
        t.famous_food,
        t.best_season,
        t.estimated_daily_budget,
        t.hero_image,
        t.latitude,
        t.longitude,
        JSON.stringify(t.popular_experiences),
        t.is_featured ? 1 : 0
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  // Seed initial 36 destinations if empty, otherwise preserve existing records
  const insertDest = db.prepare(`
    INSERT OR IGNORE INTO destinations (
      slug, name, state, country, category, description,
      best_time_to_visit, estimated_daily_budget, suggested_duration_days,
      image_url, travel_tips, latitude, longitude, is_featured, is_trending, sample_local_food
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAttr = db.prepare(`
    INSERT INTO attractions (
      destination_id, name, category, description, suggested_time,
      estimated_cost, latitude, longitude, is_hidden_gem, editorial_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const destCountRow = db.prepare('SELECT COUNT(*) AS count FROM destinations').get() as { count: number };
  if (destCountRow.count === 0) {
    db.exec('BEGIN');
    try {
      for (const dest of SEED_DESTINATIONS) {
        const res = insertDest.run(
          dest.slug,
          dest.name,
          dest.state,
          dest.country,
          dest.category,
          dest.description,
          dest.best_time_to_visit,
          dest.estimated_daily_budget,
          dest.suggested_duration_days,
          dest.image_url,
          dest.travel_tips,
          dest.latitude,
          dest.longitude,
          dest.is_featured ? 1 : 0,
          dest.is_trending ? 1 : 0,
          dest.sample_local_food
        );
        const destId = Number(res.lastInsertRowid);
        for (const attr of dest.attractions) {
          insertAttr.run(
            destId,
            attr.name,
            attr.category,
            attr.description,
            attr.suggested_time,
            attr.estimated_cost,
            attr.latitude,
            attr.longitude,
            attr.is_hidden_gem ? 1 : 0,
            attr.editorial_note
          );
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // Non-destructive Upgrade Step: normalize 'Delhi' -> 'Delhi (NCT)' and insert 14 new State/UT destinations + 5th attractions
  db.exec(`UPDATE destinations SET state = 'Delhi (NCT)' WHERE state = 'Delhi';`);

  const findDestBySlug = db.prepare('SELECT id FROM destinations WHERE slug = ?');
  const countAttrForDest = db.prepare('SELECT COUNT(*) AS count FROM attractions WHERE destination_id = ?');
  const findAttrByName = db.prepare('SELECT id FROM attractions WHERE destination_id = ? AND name = ?');

  db.exec('BEGIN');
  try {
    for (const dest of NEW_TERRITORY_DESTINATIONS) {
      insertDest.run(
        dest.slug,
        dest.name,
        dest.state,
        dest.country,
        dest.category,
        dest.description,
        dest.best_time_to_visit,
        dest.estimated_daily_budget,
        dest.suggested_duration_days,
        dest.image_url,
        dest.travel_tips,
        dest.latitude,
        dest.longitude,
        dest.is_featured ? 1 : 0,
        dest.is_trending ? 1 : 0,
        dest.sample_local_food
      );
      const row = findDestBySlug.get(dest.slug) as { id: number } | undefined;
      if (row) {
        const attrCount = (countAttrForDest.get(row.id) as { count: number }).count;
        if (attrCount === 0) {
          for (const attr of dest.attractions) {
            insertAttr.run(
              row.id,
              attr.name,
              attr.category,
              attr.description,
              attr.suggested_time,
              attr.estimated_cost,
              attr.latitude,
              attr.longitude,
              attr.is_hidden_gem ? 1 : 0,
              attr.editorial_note
            );
          }
        }
      }
    }

    // Add 5th attraction to existing single-destination States/UTs so EVERY State & UT has >= 5 attractions
    for (const [slug, extraAttr] of Object.entries(EXTRA_ATTRACTIONS_BY_DESTINATION_SLUG)) {
      const destRow = findDestBySlug.get(slug) as { id: number } | undefined;
      if (!destRow) continue;
      const exists = findAttrByName.get(destRow.id, extraAttr.name);
      if (!exists) {
        insertAttr.run(
          destRow.id,
          extraAttr.name,
          extraAttr.category,
          extraAttr.description,
          extraAttr.suggested_time,
          extraAttr.estimated_cost,
          extraAttr.latitude,
          extraAttr.longitude,
          extraAttr.is_hidden_gem ? 1 : 0,
          extraAttr.editorial_note
        );
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  // Enrich destinations with territory_slug, territory_type, region, best_season_tag, is_luxury_escape, destination_images
  const territoryMap = new Map(ALL_INDIA_TERRITORIES.map((t) => [t.name.toLowerCase(), t]));
  const allDests = db.prepare('SELECT id, slug, state, best_time_to_visit, estimated_daily_budget, image_url, latitude, longitude, name FROM destinations').all() as Array<{
    id: number;
    slug: string;
    name: string;
    state: string;
    best_time_to_visit: string;
    estimated_daily_budget: number;
    image_url: string;
    latitude: number;
    longitude: number;
  }>;

  const updateDestMeta = db.prepare(`
    UPDATE destinations
    SET region = ?, territory_type = ?, territory_slug = ?, best_season_tag = ?, is_luxury_escape = ?
    WHERE id = ?
  `);
  const upsertDestImg = db.prepare(`
    INSERT OR IGNORE INTO destination_images (destination_id, image_url, caption, is_primary)
    VALUES (?, ?, ?, 1)
  `);
  const upsertMapLoc = db.prepare(`
    INSERT INTO map_locations (entity_type, entity_id, label, latitude, longitude, territory_slug, region)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(entity_type, entity_id) DO UPDATE SET
      label = excluded.label,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      territory_slug = excluded.territory_slug,
      region = excluded.region
  `);

  const luxurySlugs = new Set(['udaipur', 'goa', 'kerala-alleppey', 'leh-ladakh', 'srinagar', 'andaman', 'lakshadweep-agatti', 'jaipur', 'jaisalmer', 'coorg']);

  db.exec('BEGIN');
  try {
    for (const d of allDests) {
      const t = territoryMap.get(d.state.toLowerCase());
      const region = t?.region ?? 'North';
      const tType = t?.territory_type ?? 'State';
      const tSlug = t?.slug ?? d.state.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const seasonTag = inferSeasonTag(d.best_time_to_visit);
      const isLux = d.estimated_daily_budget >= 3200 || luxurySlugs.has(d.slug) ? 1 : 0;

      updateDestMeta.run(region, tType, tSlug, seasonTag, isLux, d.id);
      upsertDestImg.run(d.id, d.image_url, `${d.name}, ${d.state}`);
      upsertMapLoc.run('destination', d.id, d.name, d.latitude, d.longitude, tSlug, region);
    }

    const attrsWithCoords = db
      .prepare(
        `SELECT a.id, a.name, a.latitude, a.longitude, d.territory_slug, d.region
         FROM attractions a
         JOIN destinations d ON d.id = a.destination_id
         WHERE a.latitude IS NOT NULL AND a.longitude IS NOT NULL`
      )
      .all() as Array<{
      id: number;
      name: string;
      latitude: number;
      longitude: number;
      territory_slug: string;
      region: string;
    }>;

    for (const a of attrsWithCoords) {
      upsertMapLoc.run('attraction', a.id, a.name, a.latitude, a.longitude, a.territory_slug, a.region);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  // Seed default users & sample trip ONLY if users table is empty (never overwrite existing user records!)
  const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (userCountRow.count === 0) {
    const insertUser = db.prepare(
      `INSERT INTO users (full_name, email, password_hash, role, home_city) VALUES (?, ?, ?, ?, ?)`
    );

    const travellerRes = insertUser.run(
      'Aarav Mehta',
      'traveller@tripsaathi.in',
      hashSeedPassword('TripSaathi@123'),
      'user',
      'Pune'
    );
    const adminRes = insertUser.run(
      'Ananya Rao (Admin)',
      'admin@tripsaathi.in',
      hashSeedPassword('AdminSaathi@123'),
      'admin',
      'Bengaluru'
    );

    const travellerId = Number(travellerRes.lastInsertRowid);
    const adminId = Number(adminRes.lastInsertRowid);

    const udaipur = db.prepare('SELECT * FROM destinations WHERE slug = ?').get('udaipur') as Record<string, unknown> | undefined;
    const goa = db.prepare('SELECT * FROM destinations WHERE slug = ?').get('goa') as Record<string, unknown> | undefined;

    if (udaipur) {
      const destId = Number(udaipur.id);
      const attrs = db.prepare('SELECT * FROM attractions WHERE destination_id = ?').all(destId) as Array<Record<string, unknown>>;
      const mappedAttrs = attrs.map((a) => ({
        id: Number(a.id),
        destination_id: destId,
        name: String(a.name),
        category: String(a.category),
        description: String(a.description),
        suggested_time: String(a.suggested_time),
        estimated_cost: Number(a.estimated_cost),
        latitude: a.latitude === null ? null : Number(a.latitude),
        longitude: a.longitude === null ? null : Number(a.longitude),
        is_hidden_gem: Boolean(a.is_hidden_gem),
        editorial_note: String(a.editorial_note),
      }));

      const budget = calculateTripBudget({
        destinationDailyBudget: Number(udaipur.estimated_daily_budget),
        numDays: 3,
        travellersCount: 2,
        userBudget: 28000,
        travelStyle: 'Comfort',
        accommodationPref: '3-Star Boutique',
        transportPref: 'Train / Bus',
      });

      const days = generateDayWiseItinerary({
        destination: {
          id: destId,
          slug: String(udaipur.slug),
          name: String(udaipur.name),
          state: String(udaipur.state),
          country: String(udaipur.country),
          category: String(udaipur.category) as never,
          description: String(udaipur.description),
          best_time_to_visit: String(udaipur.best_time_to_visit),
          estimated_daily_budget: Number(udaipur.estimated_daily_budget),
          suggested_duration_days: Number(udaipur.suggested_duration_days),
          image_url: String(udaipur.image_url),
          travel_tips: String(udaipur.travel_tips),
          latitude: Number(udaipur.latitude),
          longitude: Number(udaipur.longitude),
          is_featured: Boolean(udaipur.is_featured),
          is_trending: Boolean(udaipur.is_trending),
          sample_local_food: String(udaipur.sample_local_food),
        },
        attractions: mappedAttrs,
        numDays: 3,
        startingCity: 'Pune',
        travelStyle: 'Comfort',
        interests: ['Historical places', 'Photography', 'Food'],
        travellersCount: 2,
      });

      const tripRes = db
        .prepare(
          `INSERT INTO trips (
            user_id, destination_id, title, starting_city, departure_date, return_date,
            travellers_count, num_days, total_budget, travel_style, interests_json,
            accommodation_pref, transport_pref, budget_breakdown_json, estimated_total_cost,
            status, notes, secondary_destinations_json, route_summary
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          travellerId,
          destId,
          'Udaipur Heritage Lakes Escape',
          'Pune',
          '2027-01-14',
          '2027-01-16',
          2,
          3,
          28000,
          'Comfort',
          JSON.stringify(['Historical places', 'Photography', 'Food']),
          '3-Star Boutique',
          'Train / Bus',
          JSON.stringify(budget.breakdown),
          budget.totalEstimatedCost,
          'upcoming',
          'Sample planned trip ready to inspect or customize.',
          '[]',
          'Pune → Udaipur'
        );

      const tripId = Number(tripRes.lastInsertRowid);
      const insertDay = db.prepare(`INSERT INTO trip_days (trip_id, day_number, title) VALUES (?, ?, ?)`);
      const insertAct = db.prepare(`
        INSERT INTO trip_activities (trip_day_id, sort_order, title, description, suggested_time, estimated_expense, location_name, category)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const day of days) {
        const dRes = insertDay.run(tripId, day.day_number, day.title);
        const dayId = Number(dRes.lastInsertRowid);
        for (const act of day.activities) {
          insertAct.run(
            dayId,
            act.sort_order,
            act.title,
            act.description,
            act.suggested_time,
            act.estimated_expense,
            act.location_name,
            act.category
          );
        }
      }

      db.prepare(`INSERT OR IGNORE INTO saved_destinations (user_id, destination_id) VALUES (?, ?)`).run(
        travellerId,
        destId
      );

      db.prepare(
        `INSERT INTO reviews (destination_id, user_id, title, comment, travel_type) VALUES (?, ?, ?, ?, ?)`
      ).run(
        destId,
        travellerId,
        'Walkable old city & calm sunrise views',
        'Staying near Lal Ghat made morning walks to Bahubali Hills and City Palace effortless without needing cabs.',
        'Couple'
      );
    }

    if (goa) {
      db.prepare(`INSERT OR IGNORE INTO saved_destinations (user_id, destination_id) VALUES (?, ?)`).run(
        travellerId,
        Number(goa.id)
      );
      db.prepare(
        `INSERT INTO reviews (destination_id, user_id, title, comment, travel_type) VALUES (?, ?, ?, ?, ?)`
      ).run(
        Number(goa.id),
        adminId,
        'South Goa beaches stay quiet even in December',
        'Palolem early mornings and Fontainhas afternoon heritage walks felt unhurried and budget-friendly.',
        'Solo'
      );
    }
  }
}
