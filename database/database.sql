-- =============================================================================
-- TripSaathi - Smart Travel & Local Experience Planner
-- Normalized MySQL Database Schema & Initial Seed Data (XAMPP / MySQL 8+)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS tripsaathi
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE tripsaathi;

-- 1. Users table
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  home_city VARCHAR(100) NOT NULL DEFAULT 'New Delhi',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- 2. Destinations table
CREATE TABLE IF NOT EXISTS destinations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL,
  state VARCHAR(100) NOT NULL,
  country VARCHAR(80) NOT NULL DEFAULT 'India',
  category ENUM(
    'Mountains',
    'Beaches',
    'Historical Places',
    'Religious Tourism',
    'Adventure',
    'Wildlife',
    'Cultural Tourism',
    'Weekend Getaways'
  ) NOT NULL,
  description TEXT NOT NULL,
  best_time_to_visit VARCHAR(120) NOT NULL,
  estimated_daily_budget INT UNSIGNED NOT NULL,
  suggested_duration_days TINYINT UNSIGNED NOT NULL DEFAULT 3,
  image_url VARCHAR(255) NOT NULL,
  travel_tips TEXT NOT NULL,
  latitude DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  is_trending TINYINT(1) NOT NULL DEFAULT 0,
  sample_local_food VARCHAR(180) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_dest_category (category),
  INDEX idx_dest_state (state),
  INDEX idx_dest_budget (estimated_daily_budget)
) ENGINE=InnoDB;

-- 3. Attractions table
CREATE TABLE IF NOT EXISTS attractions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  destination_id INT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  suggested_time VARCHAR(80) NOT NULL,
  estimated_cost INT UNSIGNED NOT NULL DEFAULT 0,
  latitude DECIMAL(9,6) NULL,
  longitude DECIMAL(9,6) NULL,
  is_hidden_gem TINYINT(1) NOT NULL DEFAULT 0,
  editorial_note VARCHAR(255) NOT NULL DEFAULT '',
  CONSTRAINT fk_attractions_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
    ON DELETE CASCADE,
  INDEX idx_attr_dest (destination_id)
) ENGINE=InnoDB;

-- 4. Trips table
CREATE TABLE IF NOT EXISTS trips (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  destination_id INT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  starting_city VARCHAR(100) NOT NULL,
  departure_date DATE NOT NULL,
  return_date DATE NOT NULL,
  travellers_count TINYINT UNSIGNED NOT NULL DEFAULT 1,
  num_days TINYINT UNSIGNED NOT NULL DEFAULT 3,
  total_budget INT UNSIGNED NOT NULL,
  travel_style ENUM('Budget', 'Standard', 'Premium', 'Luxury') NOT NULL DEFAULT 'Standard',
  interests_json JSON NOT NULL,
  accommodation_pref VARCHAR(80) NOT NULL,
  transport_pref VARCHAR(80) NOT NULL,
  budget_breakdown_json JSON NOT NULL,
  estimated_total_cost INT UNSIGNED NOT NULL,
  status ENUM('upcoming', 'completed', 'draft') NOT NULL DEFAULT 'upcoming',
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_trips_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_trips_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
    ON DELETE RESTRICT,
  INDEX idx_trips_user (user_id),
  INDEX idx_trips_status (status)
) ENGINE=InnoDB;

-- 5. Trip days table
CREATE TABLE IF NOT EXISTS trip_days (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  trip_id INT UNSIGNED NOT NULL,
  day_number TINYINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  CONSTRAINT fk_trip_days_trip
    FOREIGN KEY (trip_id) REFERENCES trips(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_trip_day (trip_id, day_number)
) ENGINE=InnoDB;

-- 6. Trip activities table
CREATE TABLE IF NOT EXISTS trip_activities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  trip_day_id INT UNSIGNED NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  suggested_time VARCHAR(80) NOT NULL,
  estimated_expense INT UNSIGNED NOT NULL DEFAULT 0,
  location_name VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL,
  CONSTRAINT fk_trip_activities_day
    FOREIGN KEY (trip_day_id) REFERENCES trip_days(id)
    ON DELETE CASCADE,
  INDEX idx_activities_day (trip_day_id)
) ENGINE=InnoDB;

-- 7. Saved destinations (favourites)
CREATE TABLE IF NOT EXISTS saved_destinations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  destination_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_saved_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_saved_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_user_saved_dest (user_id, destination_id)
) ENGINE=InnoDB;

-- 8. Reviews / traveller notes
CREATE TABLE IF NOT EXISTS reviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  destination_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  comment TEXT NOT NULL,
  travel_type VARCHAR(60) NOT NULL DEFAULT 'Solo',
  status ENUM('published', 'hidden') NOT NULL DEFAULT 'published',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_destination
    FOREIGN KEY (destination_id) REFERENCES destinations(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_reviews_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  INDEX idx_reviews_dest (destination_id)
) ENGINE=InnoDB;

-- 9. Contact messages
CREATE TABLE IF NOT EXISTS contact_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 10. Newsletter subscribers
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(160) NOT NULL UNIQUE,
  subscribed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =============================================================================
-- Initial Admin & Sample Traveller Setup Instructions
-- Note: In PHP, generate password hashes with password_hash($plain, PASSWORD_BCRYPT).
-- Sample destinations below can be imported directly into phpMyAdmin.
-- =============================================================================

INSERT INTO destinations (slug, name, state, country, category, description, best_time_to_visit, estimated_daily_budget, suggested_duration_days, image_url, travel_tips, latitude, longitude, is_featured, is_trending, sample_local_food)
VALUES
('goa', 'Goa', 'Goa', 'India', 'Beaches', 'Coastal blend of Konkan villages, Portuguese heritage, and southern coves.', 'November to February', 3200, 4, 'assets/images/goa.jpg', 'Renting a scooter is practical; carry a valid licence.', 15.299300, 74.124000, 1, 1, 'Goan Fish Curry & Bebinca'),
('manali', 'Manali', 'Himachal Pradesh', 'India', 'Mountains', 'Upper Beas Valley pairing cedar forests, orchards, and Himalayan passes.', 'March to June & October to January', 2600, 4, 'assets/images/manali.jpg', 'Pack layered woollens even in summer.', 32.243200, 77.189200, 1, 1, 'Himachali Siddu & Trout Fry'),
('jaipur', 'Jaipur', 'Rajasthan', 'India', 'Historical Places', 'Walled Pink City with hilltop Rajput forts, observatories, and craft bazaars.', 'October to March', 2900, 3, 'assets/images/jaipur.jpg', 'Consider the composite monument ticket.', 26.912400, 75.787300, 1, 1, 'Dal Baati Churma & Pyaaz Kachori'),
('udaipur', 'Udaipur', 'Rajasthan', 'India', 'Cultural Tourism', 'Aravalli hill city built around Lake Pichola and marble palaces.', 'October to March', 3300, 3, 'assets/images/udaipur.jpg', 'Stay near Lal Ghat for walkable waterfront access.', 24.585400, 73.712500, 1, 1, 'Gatte ki Sabzi & Ghevar'),
('varanasi', 'Varanasi', 'Uttar Pradesh', 'India', 'Religious Tourism', 'Ancient riverside city anchored by stone ghats and handloom quarters.', 'October to March', 2200, 3, 'assets/images/varanasi.jpg', 'Use wooden rowboats at dawn.', 25.317600, 82.973900, 1, 1, 'Banarasi Tamatar Chaat & Malaiyyo');
