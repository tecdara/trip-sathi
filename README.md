# TripSaathi – Ultra Luxury India Travel Platform & Smart Planner

**Tagline:** *Discover. Plan. Explore.*
**Brand Positioning:** Luxury travel intelligence meets grounded exploration across all 28 Indian States and 8 Union Territories.

---

## 1. Architecture & Upgrade Overview

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react` with `reducedMotion="user"`), Leaflet Cartography (`Standard`, `Satellite`, `Hybrid`, `Terrain`), Lucide Icons.
- **Visual Identity:** Midnight Navy (`#07111F`), Deep Ocean (`#10263A`), Champagne Gold (`#D6B779`), Warm Ivory (`#F8F5EF`), Pure White (`#FFFFFF`), Muted Slate (`#8D9BA9`), pairing `Playfair Display` editorial headings with `Plus Jakarta Sans` UI copy and `JetBrains Mono` tabular numbers.
- **Backend:** Node.js + Express (`server.ts`) + `node:sqlite` relational database (`data/tripsaathi.sqlite`) with safe non-destructive schema migrations (`PRAGMA table_info` column checks & `INSERT OR IGNORE` idempotent seeds preserving existing user, trip, saved destination, and review records).
- **Complete India Geographical Coverage (`src/data/indiaTerritoriesData.ts`):**
  - All **28 Indian States** and all **8 Union Territories** strictly classified as `'State'` vs `'Union Territory'` across **7 Regions** (`North`, `West`, `South`, `East`, `Central`, `Northeast`, `Islands`).
  - **50 curated Indian destinations** and **230+ mapped attractions**, guaranteeing **at least 5 attractions in every single State and Union Territory**.
  - Dedicated routes: `/india` (India Explorer Directory), `/india/:slug` (State/UT Guide), `/attractions/:id` (Attraction Guide), `/destinations` (11-category multi-facet discovery), `/destinations/:slug`.
- **MySQL Reference Schema & Migration:**
  - `database/database.sql` (base normalized schema)
  - `database/migration_v2_india_explorer.sql` (non-destructive MySQL 8+ / XAMPP upgrade adding `regions`, `states`, `union_territories`, `destination_categories`, `travel_seasons`, `destination_images`, `map_locations`, and multi-destination trip columns).

---

## 2. Advanced Map Integration (Satellite, Hybrid, Terrain & Street)

The `/map` page runs on **Leaflet** with four switchable real tile layers and visual cartographic preview cards:

1. **Standard Mode:** OpenStreetMap (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`)
2. **Satellite Mode (Default):** Esri World Imagery (`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`) — open public attribution tile layer requiring **no API key**.
3. **Hybrid Mode:** Esri World Imagery base + Esri `Reference/World_Boundaries_and_Places` overlay pane for city names, borders, and place labels.
4. **Terrain Mode:** OpenTopoMap (`https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png`) showing elevation contours and mountain passes.

### Optional Custom Satellite / MapTiler Configuration
Core maps require **zero paid keys**. To swap in MapTiler or a custom aerial tile provider, configure either environment variable in `.env` (see `.env.example`):

- `VITE_MAPTILER_KEY` — Automatically activates MapTiler Satellite tiles.
- `VITE_SATELLITE_TILE_URL` — Custom `{z}/{x}/{y}` tile template overriding the default imagery URL.

### Map Features Included
- Region filter (`7 regions`) & State/UT zoom selector (`all 28 States & 8 UTs`)
- Spatial grid marker clustering at India-wide zoom levels (`<= 5`)
- `Show all mapped attractions` toggle, focus-on-attraction pins, and Google Maps Directions links
- Floating Zoom In/Out, Reset All India, `Locate Me` (browser Geolocation API with graceful fallback), and Fullscreen toggle
- Graceful fallback banner when external tile servers are blocked in restricted networks

---

## 3. Multi-Destination Luxury Trip Planner (`/planner`)

- Supports **5 travel styles**: `Backpacker`, `Budget`, `Comfort`, `Premium`, `Luxury` (plus legacy `'Standard'` compatibility).
- Supports **Multi-Destination Journeys** (add up to 2 secondary Indian stops alongside the primary destination) with automatic intercity transfer pacing, duplicate-free attraction scheduling, route summaries (e.g., `New Delhi → Udaipur → Jaipur → New Delhi`), and 7-category editable INR budgets.
- Optional server-side **Gemini API** tips via `/api/planner/enhance` when `GEMINI_API_KEY` is configured (core planning works 100% deterministically without any key).

---

## 4. Running Locally & Verification

```bash
npm install
npm run dev
```

The server listens on `http://localhost:3000`.

### Demo Accounts (Seeded Automatically & Preserved Across Restarts)
- **Traveller Account:** `traveller@tripsaathi.in` / `TripSaathi@123`
- **Admin Account:** `admin@tripsaathi.in` / `AdminSaathi@123`

### Automated Unit Tests
```bash
npx --yes tsx --test src/lib/validation.test.ts src/lib/plannerEngine.test.ts
```

Covers date/budget/email validation, all travel style multipliers (`Backpacker` through `Luxury`), multi-destination itinerary pacing, duplicate-attraction prevention, and 7-category INR budget aggregation.
