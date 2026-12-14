-- =============================================================================
-- TripSaathi v2 Migration SQL (Non-Destructive Upgrade for MySQL 8+ / XAMPP)
-- Extends existing schema with Regions, 28 States, 8 Union Territories,
-- Destination Categories, Destination Images, Map Locations, Travel Seasons,
-- and Multi-Destination Trip Journey support WITHOUT deleting existing data.
-- =============================================================================

USE tripsaathi;

-- 1. Regions Table (7 Geographical Zones of India)
CREATE TABLE IF NOT EXISTS regions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(60) NOT NULL UNIQUE,
  tagline VARCHAR(180) NOT NULL,
  description TEXT NOT NULL
) ENGINE=InnoDB;

-- 2. States Table (All 28 Indian States)
CREATE TABLE IF NOT EXISTS states (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL UNIQUE,
  region_id INT UNSIGNED NOT NULL,
  capital VARCHAR(120) NOT NULL,
  intro TEXT NOT NULL,
  culture TEXT NOT NULL,
  famous_food VARCHAR(255) NOT NULL,
  best_season VARCHAR(120) NOT NULL,
  estimated_daily_budget INT UNSIGNED NOT NULL,
  hero_image VARCHAR(255) NOT NULL,
  latitude DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_states_region
    FOREIGN KEY (region_id) REFERENCES regions(id)
    ON DELETE RESTRICT,
  INDEX idx_states_region (region_id)
) ENGINE=InnoDB;

-- 3. Union Territories Table (All 8 Union Territories — strictly separated from States)
CREATE TABLE IF NOT EXISTS union_territories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL UNIQUE,
  region_id INT UNSIGNED NOT NULL,
  capital VARCHAR(120) NOT NULL,
  intro TEXT NOT NULL,
  culture TEXT NOT NULL,
  famous_food VARCHAR(255) NOT NULL,
  best_season VARCHAR(120) NOT NULL,
  estimated_daily_budget INT UNSIGNED NOT NULL,
  hero_image VARCHAR(255) NOT NULL,
  latitude DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_ut_region
    FOREIGN KEY (region_id) REFERENCES regions(id)
    ON DELETE RESTRICT,
  INDEX idx_ut_region (region_id)
) ENGINE=InnoDB;

-- 4. Destination Categories Taxonomy
CREATE TABLE IF NOT EXISTS destination_categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL DEFAULT ''
) ENGINE=InnoDB;

-- 5. Travel Seasons
CREATE TABLE IF NOT EXISTS travel_seasons (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL UNIQUE,
  months VARCHAR(120) NOT NULL,
  description TEXT NOT NULL
) ENGINE=InnoDB;

-- 6. Destination Images Gallery
CREATE TABLE IF NOT EXISTS destination_images (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  destination_id INT UNSIGNED NOT NULL,
  image_url VARCHAR(255) NOT NULL,
  caption VARCHAR(255) NOT NULL DEFAULT '',
  is_primary TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_dest_images_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_dest_image (destination_id, image_url)
) ENGINE=InnoDB;

-- 7. Unified Map Locations Index
CREATE TABLE IF NOT EXISTS map_locations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  entity_type ENUM('state', 'union_territory', 'destination', 'attraction') NOT NULL,
  entity_id INT UNSIGNED NOT NULL,
  label VARCHAR(160) NOT NULL,
  latitude DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  territory_slug VARCHAR(120) NOT NULL DEFAULT '',
  region_slug VARCHAR(60) NOT NULL DEFAULT '',
  UNIQUE KEY uq_map_entity (entity_type, entity_id),
  INDEX idx_map_territory (territory_slug),
  INDEX idx_map_coords (latitude, longitude)
) ENGINE=InnoDB;

-- 8. Non-Destructive Column Extensions on Existing Tables
ALTER TABLE destinations
  ADD COLUMN IF NOT EXISTS region_id INT UNSIGNED NULL,
  ADD COLUMN IF NOT EXISTS territory_type ENUM('State', 'Union Territory') NOT NULL DEFAULT 'State',
  ADD COLUMN IF NOT EXISTS territory_slug VARCHAR(120) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS best_season_tag VARCHAR(80) NOT NULL DEFAULT 'Winter (Oct–Mar)',
  ADD COLUMN IF NOT EXISTS is_luxury_escape TINYINT(1) NOT NULL DEFAULT 0,
  ADD INDEX IF NOT EXISTS idx_dest_territory_slug (territory_slug);

ALTER TABLE trips
  MODIFY COLUMN travel_style ENUM('Backpacker', 'Budget', 'Standard', 'Comfort', 'Premium', 'Luxury') NOT NULL DEFAULT 'Comfort',
  ADD COLUMN IF NOT EXISTS secondary_destinations_json JSON NULL,
  ADD COLUMN IF NOT EXISTS route_summary VARCHAR(255) NOT NULL DEFAULT '';

-- Normalize Delhi administrative classification safely
UPDATE destinations SET state = 'Delhi (NCT)', territory_type = 'Union Territory' WHERE state = 'Delhi';

-- 9. Seed Geographical Regions (Idempotent)
INSERT INTO regions (slug, name, tagline, description) VALUES
  ('north', 'North', 'Himalayan passes, royal citadels & river plains', 'Spanning Jammu & Kashmir, Ladakh, Himachal Pradesh, Uttarakhand, Punjab, Haryana, Chandigarh, Delhi (NCT), and Uttar Pradesh.'),
  ('west', 'West', 'Desert forts, Konkan shores & heritage crafts', 'Encompassing Rajasthan, Gujarat, Maharashtra, Goa, and Dadra & Nagar Haveli and Daman & Diu.'),
  ('south', 'South', 'Backwaters, Chola bronzes & coffee highlands', 'Covering Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh, and Puducherry.'),
  ('east', 'East', 'Himalayan tea estates, ancient universities & sea temples', 'Comprising West Bengal, Odisha, Bihar, and Jharkhand.'),
  ('central', 'Central', 'Tiger reserves, carved sandstone temples & plateau falls', 'Spanning Madhya Pradesh and Chhattisgarh.'),
  ('northeast', 'Northeast', 'Living root bridges, high passes & river islands', 'Connecting Sikkim, Assam, Meghalaya, Arunachal Pradesh, Nagaland, Manipur, Mizoram, and Tripura.'),
  ('islands', 'Islands', 'Coral lagoons, limestone beaches & bioluminescent bays', 'Comprising the Andaman and Nicobar Islands and Lakshadweep.')
ON DUPLICATE KEY UPDATE tagline = VALUES(tagline), description = VALUES(description);

-- 10. Seed Categories & Seasons (Idempotent)
INSERT INTO destination_categories (slug, name, description) VALUES
  ('mountains', 'Mountains', 'Himalayan ridges, tea hills, and alpine monasteries.'),
  ('beaches', 'Beaches', 'Coral atolls, Konkan coves, and serene coastlines.'),
  ('heritage', 'Heritage', 'Fortresses, stepwells, caves, and UNESCO monuments.'),
  ('wildlife', 'Wildlife', 'National parks, wetlands, and biosphere trails.'),
  ('adventure', 'Adventure', 'High passes, valley treks, reef dives, and river rapids.'),
  ('religious', 'Religious', 'Riverfront ghats, sacred shrines, and ancient stupas.'),
  ('cultural', 'Cultural', 'Living crafts, bazaars, music, and heritage lanes.'),
  ('food-tourism', 'Food tourism', 'Regional kitchens, spice trails, and heritage street food.'),
  ('nature', 'Nature', 'Canyons, root bridges, waterfalls, and botanical lakes.'),
  ('luxury-escapes', 'Luxury escapes', 'Palace lakes, island atolls, and refined retreats.'),
  ('weekend-trips', 'Weekend trips', 'Short 2–3 day coastal, fort, and hill breaks.')
ON DUPLICATE KEY UPDATE description = VALUES(description);

INSERT INTO travel_seasons (slug, name, months, description) VALUES
  ('winter', 'Winter (Oct–Mar)', 'October to March', 'Crisp skies across Rajasthan, Goa, Central India, South India, and coastal islands.'),
  ('spring-autumn', 'Spring & Autumn', 'March to May & Sep to Nov', 'Clear Himalayan passes, Northeast valleys, and blooming tea ridges.'),
  ('summer-monsoon', 'Summer & Monsoon', 'May to September', 'High-altitude Ladakh and Spiti escapes alongside Sahyadri waterfall retreats.'),
  ('year-round', 'Year-round', 'All Seasons', 'Urban heritage hubs and temperate hill retreats accessible year-round.')
ON DUPLICATE KEY UPDATE months = VALUES(months), description = VALUES(description);

-- 11. Seed All 28 Indian States (Idempotent)
INSERT INTO states (slug, name, region_id, capital, intro, culture, famous_food, best_season, estimated_daily_budget, hero_image, latitude, longitude, is_featured)
SELECT v.slug, v.name, r.id, v.capital, v.intro, v.culture, v.famous_food, v.best_season, v.budget, v.hero_image, v.lat, v.lng, v.featured
FROM (
  SELECT 'andhra-pradesh' AS slug, 'Andhra Pradesh' AS name, 'south' AS rslug, 'Amaravati' AS capital, 'Eastern Ghats coffee valleys of Araku and Bay of Bengal shoreline.' AS intro, 'Kuchipudi dance and Kalamkari textiles.' AS culture, 'Pesarattu, Gongura, Bamboo Chicken' AS famous_food, 'October to March' AS best_season, 2700 AS budget, '/src/assets/images/dest_beaches_goa_1797228864722.jpg' AS hero_image, 17.686800 AS lat, 83.218500 AS lng, 0 AS featured
  UNION ALL SELECT 'arunachal-pradesh', 'Arunachal Pradesh', 'northeast', 'Itanagar', 'Easternmost Himalayan frontier home to Tawang Monastery and Sela Pass.', 'Tibetan Buddhist art and Apatani bamboo crafts.', 'Thukpa, Zan Millet Porridge', 'March to June & October to November', 3400, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 27.586000, 91.859400, 1
  UNION ALL SELECT 'assam', 'Assam', 'northeast', 'Dispur', 'Brahmaputra floodplains, Kaziranga rhinos, and single-origin tea gardens.', 'Vaishnavite Satras and Muga silk.', 'Assamese Thali, Masor Tenga', 'November to April', 3100, '/src/assets/images/dest_backwaters_kerala_1797228865434.jpg', 26.577500, 93.171100, 1
  UNION ALL SELECT 'bihar', 'Bihar', 'east', 'Patna', 'UNESCO Mahabodhi Temple and ancient Nalanda residential university.', 'Madhubani murals and Buddhist pilgrimage heritage.', 'Litti Chokha, Silao Khaja', 'October to March', 2200, '/src/assets/images/dest_spiritual_varanasi_1797228865710.jpg', 24.696100, 84.986900, 0
  UNION ALL SELECT 'chhattisgarh', 'Chhattisgarh', 'central', 'Raipur', 'Chitrakote waterfall canyons and Bastar forest crafts.', 'Dhokra bell-metal casting.', 'Chila, Faraa Rice Dumplings', 'October to February', 2400, '/src/assets/images/dest_backwaters_kerala_1797228865434.jpg', 19.205600, 81.701600, 0
  UNION ALL SELECT 'goa', 'Goa', 'west', 'Panaji', 'Konkan villages, Fontainhas Latin lanes, and southern coves.', 'Indo-Portuguese masonry and Konkani music.', 'Goan Fish Curry, Bebinca', 'November to February', 3200, '/src/assets/images/dest_beaches_goa_1797228864722.jpg', 15.299300, 74.124000, 1
  UNION ALL SELECT 'gujarat', 'Gujarat', 'west', 'Gandhinagar', 'Dhordo white salt desert, Dholavira Harappan ruins, and carved stepwells.', 'Rogan art, Ajrakh printing, Patola silk.', 'Kutchi Dabeli, Undhiyu', 'November to February', 3300, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 23.733700, 69.859700, 1
  UNION ALL SELECT 'haryana', 'Haryana', 'north', 'Chandigarh', 'Kurukshetra sacred tanks, Sultanpur wetlands, and Morni foothills.', 'Surajkund craft traditions.', 'Bajra Khichdi, Kadhi Pakora', 'October to March', 2400, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 29.969500, 76.878300, 0
  UNION ALL SELECT 'himachal-pradesh', 'Himachal Pradesh', 'north', 'Shimla', 'Shimla cedar ridges, Manali orchards, and high-altitude Spiti monasteries.', 'Kath-Kuni architecture and Kullu handlooms.', 'Himachali Dham, Siddu, Trout', 'March to June & September to January', 2800, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 31.800000, 77.300000, 1
  UNION ALL SELECT 'jharkhand', 'Jharkhand', 'east', 'Ranchi', 'Netarhat pine plateaus, Hundru waterfalls, and Betla forests.', 'Sohrai murals and Chhau mask dance.', 'Dhuska, Rugra Curry', 'October to February', 2300, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 23.450000, 85.450000, 0
  UNION ALL SELECT 'karnataka', 'Karnataka', 'south', 'Bengaluru', 'Hampi UNESCO granite temples, Mysuru palaces, and Coorg coffee hills.', 'Carnatic music and Hoysala sculpture.', 'Bisi Bele Bath, Mysore Pak', 'October to March', 2900, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 14.520400, 75.722400, 1
  UNION ALL SELECT 'kerala', 'Kerala', 'south', 'Thiruvananthapuram', 'Kuttanad backwater canals, Munnar tea estates, and spice heritage.', 'Kathakali theatre and Kalari heritage.', 'Appam & Stew, Karimeen Pollichathu', 'September to March', 3200, '/src/assets/images/dest_backwaters_kerala_1797228865434.jpg', 10.163200, 76.641300, 1
  UNION ALL SELECT 'madhya-pradesh', 'Madhya Pradesh', 'central', 'Bhopal', 'Khajuraho sandstone shrines, canyon waterfalls, and tiger corridors.', 'Gond painting and Chanderi handlooms.', 'Poha Jalebi, Dal Bafla', 'October to March', 2700, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 24.831800, 79.919900, 0
  UNION ALL SELECT 'maharashtra', 'Maharashtra', 'west', 'Mumbai', 'Ajanta & Ellora rock-cut sanctuaries, Mumbai Art Deco, and Sahyadri forts.', 'Paithani weaving and basalt sculpture.', 'Misal Pav, Puran Poli', 'October to February', 3100, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 19.751500, 75.713900, 1
  UNION ALL SELECT 'manipur', 'Manipur', 'northeast', 'Imphal', 'Floating phumdis on Loktak Lake and Kangla Citadel.', 'Manipuri Raas Leela and Kouna crafts.', 'Eromba, Chak-Hao Black Rice Kheer', 'October to March', 2700, '/src/assets/images/dest_backwaters_kerala_1797228865434.jpg', 24.817000, 93.936800, 0
  UNION ALL SELECT 'meghalaya', 'Meghalaya', 'northeast', 'Shillong', 'Living root bridges, Dawki crystal river, and Sohra canyons.', 'Khasi matrilineal heritage and acoustic music.', 'Jadoh, Dohneiiong', 'October to May', 3000, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 25.578800, 91.893300, 1
  UNION ALL SELECT 'mizoram', 'Mizoram', 'northeast', 'Aizawl', 'Emerald hill ridges at Reiek and serene bamboo valleys.', 'Cheraw bamboo dance and Chapchar Kut.', 'Bai Stew, Sawhchiar', 'October to March', 2800, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 23.727100, 92.717600, 0
  UNION ALL SELECT 'nagaland', 'Nagaland', 'northeast', 'Kohima', 'Dzukou Valley alpine meadows and Khonoma terraced green village.', 'Tribal weaving and woodcarving heritage.', 'Smoked Pork with Axone, Galho', 'October to May', 3100, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 25.675100, 94.108600, 0
  UNION ALL SELECT 'odisha', 'Odisha', 'east', 'Bhubaneswar', 'Konark Sun Temple chariot, Chilika dolphin lagoon, and Puri shores.', 'Odissi dance and Pattachitra scrolls.', 'Dalma, Chhena Poda', 'October to March', 2500, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 19.813500, 85.831200, 0
  UNION ALL SELECT 'punjab', 'Punjab', 'north', 'Chandigarh', 'Golden Temple spiritual sanctuary and Partition Museum heritage.', 'Phulkari textiles and langar hospitality.', 'Amritsari Kulcha, Sarson da Saag', 'October to March', 2500, '/src/assets/images/dest_spiritual_varanasi_1797228865710.jpg', 31.634000, 74.872300, 1
  UNION ALL SELECT 'rajasthan', 'Rajasthan', 'west', 'Jaipur', 'Udaipur lake palaces, Jaipur forts, and Jaisalmer desert citadels.', 'Miniature painting and Rajputana architecture.', 'Dal Baati Churma, Ghevar', 'October to March', 3300, '/src/assets/images/hero_india_travel_1797228863952.jpg', 26.912400, 75.787300, 1
  UNION ALL SELECT 'sikkim', 'Sikkim', 'northeast', 'Gangtok', 'Organic mountain state with Tsomgo glacial lake and Kangchenjunga vistas.', 'Lepcha-Bhutia thangka art.', 'Phagshapa, Momos, Temi Tea', 'March to May & October to December', 3100, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 27.338900, 88.606500, 1
  UNION ALL SELECT 'tamil-nadu', 'Tamil Nadu', 'south', 'Chennai', 'Nilgiri mountain railway hills, Chola temples, and Coromandel heritage.', 'Bharatanatyam and Kanchipuram silk.', 'Filter Coffee, Chettinad Curry', 'November to March', 2700, '/src/assets/images/dest_backwaters_kerala_1797228865434.jpg', 11.410200, 76.695000, 0
  UNION ALL SELECT 'telangana', 'Telangana', 'south', 'Hyderabad', 'Golconda Fort, Charminar bazaars, and Kakatiya stone artistry.', 'Bidriware metalwork and Pochampally Ikat.', 'Hyderabadi Biryani, Irani Chai', 'October to February', 2800, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 17.385000, 78.486700, 0
  UNION ALL SELECT 'tripura', 'Tripura', 'northeast', 'Agartala', 'Floating Neermahal water palace and colossal Unakoti cliff carvings.', 'Rignai handlooms and bamboo crafts.', 'Mui Borok, Wahan Mosdeng', 'October to March', 2300, '/src/assets/images/dest_backwaters_kerala_1797228865434.jpg', 23.831500, 91.286800, 0
  UNION ALL SELECT 'uttar-pradesh', 'Uttar Pradesh', 'north', 'Lucknow', 'Varanasi dawn Ganga ghats and Agra Taj Mahal marble perfection.', 'Banarasi silk and Awadhi architecture.', 'Banarasi Chaat, Agra Petha', 'October to March', 2600, '/src/assets/images/dest_spiritual_varanasi_1797228865710.jpg', 25.317600, 82.973900, 1
  UNION ALL SELECT 'uttarakhand', 'Uttarakhand', 'north', 'Dehradun', 'Rishikesh Ganga rapids, cedar hill towns, and Himalayan trails.', 'Aipan folk art and Garhwali architecture.', 'Kafuli, Bal Mithai', 'September to November & March to June', 2700, '/src/assets/images/dest_spiritual_varanasi_1797228865710.jpg', 30.086900, 78.267600, 1
  UNION ALL SELECT 'west-bengal', 'West Bengal', 'east', 'Kolkata', 'Darjeeling tea hills, Kanchenjunga dawn ridges, and literary heritage.', 'Bengal terracotta art and classical crafts.', 'Darjeeling Tea, Mishti Doi', 'October to March', 2600, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 27.041000, 88.266300, 1
) AS v
JOIN regions r ON r.slug = v.rslug
ON DUPLICATE KEY UPDATE capital = VALUES(capital), intro = VALUES(intro), is_featured = VALUES(is_featured);

-- 12. Seed All 8 Union Territories (Strictly Separated Table)
INSERT INTO union_territories (slug, name, region_id, capital, intro, culture, famous_food, best_season, estimated_daily_budget, hero_image, latitude, longitude, is_featured)
SELECT v.slug, v.name, r.id, v.capital, v.intro, v.culture, v.famous_food, v.best_season, v.budget, v.hero_image, v.lat, v.lng, v.featured
FROM (
  SELECT 'andaman-and-nicobar-islands' AS slug, 'Andaman and Nicobar Islands' AS name, 'islands' AS rslug, 'Sri Vijaya Puram (Port Blair)' AS capital, 'Emerald rainforest islands, Radhanagar coral sands, and Cellular Jail heritage.' AS intro, 'Maritime island crafts and protected marine reserves.' AS culture, 'Grilled Reef Fish, Coconut Curry' AS famous_food, 'November to April' AS best_season, 4500 AS budget, '/src/assets/images/dest_beaches_goa_1797228864722.jpg' AS hero_image, 11.976100 AS lat, 92.987600 AS lng, 1 AS featured
  UNION ALL SELECT 'chandigarh', 'Chandigarh', 'north', 'Chandigarh', 'Le Corbusier modernist garden city, Nek Chand Rock Garden, and Sukhna Lake.', 'Modernist civic heritage and landscape parks.', 'Chole Bhature, Punjabi Lassi', 'October to March', 2800, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 30.733300, 76.779400, 0
  UNION ALL SELECT 'dadra-and-nagar-haveli-and-daman-and-diu', 'Dadra and Nagar Haveli and Daman and Diu', 'west', 'Daman', 'Diu sea citadel, Naida stone caverns, Daman coast, and Silvassa gardens.', 'Warli tribal art and coastal fort masonry.', 'Daman Seafood Curry, Ubadiyu', 'October to March', 2700, '/src/assets/images/dest_beaches_goa_1797228864722.jpg', 20.714400, 70.987400, 0
  UNION ALL SELECT 'delhi-nct', 'Delhi (NCT)', 'north', 'New Delhi', 'Seven layered historic capitals—Humayun’s Tomb, Qutub Minar, and Old Delhi.', 'National museums and Shahjahanabad craft heritage.', 'Chole Bhature, Old Delhi Kebabs', 'October to March', 3100, '/src/assets/images/dest_heritage_jaipur_1797228863955.jpg', 28.613900, 77.209000, 1
  UNION ALL SELECT 'jammu-and-kashmir', 'Jammu and Kashmir', 'north', 'Srinagar / Jammu', 'Dal Lake shikaras, chinar Mughal gardens, and alpine valleys.', 'Kashmiri Pashmina, walnut craft, papier-mache.', 'Kahwa Saffron Tea, Rogan Josh', 'April to October', 3500, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 34.083700, 74.797300, 1
  UNION ALL SELECT 'ladakh', 'Ladakh', 'north', 'Leh', 'High Himalayan desert monasteries, Pangong Tso, and starlit mountain passes.', 'Ladakhi cham festivals and earthen gompas.', 'Thukpa, Skyu, Butter Tea', 'May to September', 4200, '/src/assets/images/dest_mountains_ladakh_1797228864453.jpg', 34.152600, 77.577100, 1
  UNION ALL SELECT 'lakshadweep', 'Lakshadweep', 'islands', 'Kavaratti', 'Translucent coral atoll lagoons, Bangaram sandbars, and reef conservation.', 'Seafaring Maliku-Malayalam island crafts.', 'Tuna Mus Kavaab, Coconut Rice', 'October to May', 5200, '/src/assets/images/dest_beaches_goa_1797228864722.jpg', 10.850500, 72.192200, 1
  UNION ALL SELECT 'puducherry', 'Puducherry', 'south', 'Puducherry', 'Franco-Tamil boulevards in White Town, rocky promenades, and Auroville.', 'Handcrafted ceramics and Franco-Tamil heritage.', 'Puducherry Bouillabaisse, Thali', 'October to March', 2900, '/src/assets/images/dest_beaches_goa_1797228864722.jpg', 11.941600, 79.808300, 0
) AS v
JOIN regions r ON r.slug = v.rslug
ON DUPLICATE KEY UPDATE capital = VALUES(capital), intro = VALUES(intro), is_featured = VALUES(is_featured);
