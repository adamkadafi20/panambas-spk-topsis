-- ============================================================
-- Panambas SPK TOPSIS — Skema Database MySQL/MariaDB
-- Database: panambas_spk
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS password_reset_otps;
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS favorites;
DROP TABLE IF EXISTS recommendations;
DROP TABLE IF EXISTS consultations;
DROP TABLE IF EXISTS plant_scores;
DROP TABLE IF EXISTS criteria;
DROP TABLE IF EXISTS plants;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  phone VARCHAR(30) NULL,
  address VARCHAR(255) NULL,
  avatar VARCHAR(255) NULL,
  token_version INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE plants (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  latin_name VARCHAR(120) NULL,
  category VARCHAR(60) NOT NULL,
  price INT UNSIGNED NOT NULL,
  size ENUM('small', 'medium', 'large') NOT NULL,
  light ENUM('low', 'medium', 'bright', 'full') NOT NULL,
  water ENUM('rare', 'weekly', 'frequent', 'daily') NOT NULL,
  humidity ENUM('low', 'medium', 'high') NOT NULL,
  temp_min TINYINT NOT NULL,
  temp_max TINYINT NOT NULL,
  care ENUM('easy', 'medium', 'hard') NOT NULL,
  pet_safe TINYINT(1) NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0,
  description TEXT NULL,
  tips TEXT NULL,
  warning TEXT NULL,
  image VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE criteria (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(5) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  weight DECIMAL(5,2) NOT NULL DEFAULT 0,
  attribute ENUM('benefit', 'cost') NOT NULL DEFAULT 'benefit',
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE plant_scores (
  plant_id INT UNSIGNED NOT NULL,
  criteria_id INT UNSIGNED NOT NULL,
  score DECIMAL(4,2) NOT NULL,
  PRIMARY KEY (plant_id, criteria_id),
  CONSTRAINT fk_score_plant FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE,
  CONSTRAINT fk_score_criteria FOREIGN KEY (criteria_id) REFERENCES criteria(id) ON DELETE CASCADE,
  CONSTRAINT chk_score_range CHECK (score >= 1 AND score <= 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE consultations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  light ENUM('low', 'medium', 'bright', 'full') NOT NULL,
  temperature TINYINT NOT NULL,
  humidity ENUM('low', 'medium', 'high') NOT NULL,
  area ENUM('small', 'medium', 'large') NOT NULL,
  water ENUM('rare', 'weekly', 'frequent', 'daily') NOT NULL,
  experience ENUM('beginner', 'intermediate', 'expert') NOT NULL,
  budget INT UNSIGNED NOT NULL,
  pet_owner TINYINT(1) NOT NULL DEFAULT 0,
  notes TEXT NULL,
  photo VARCHAR(255) NULL,
  eligible_count INT NOT NULL DEFAULT 0,
  excluded_count INT NOT NULL DEFAULT 0,
  calculation JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_consult_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE recommendations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  consultation_id INT UNSIGNED NOT NULL,
  plant_id INT UNSIGNED NOT NULL,
  score DECIMAL(7,5) NOT NULL,
  rank_no INT NOT NULL,
  reason TEXT NULL,
  CONSTRAINT fk_rec_consult FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_plant FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE favorites (
  user_id INT UNSIGNED NOT NULL,
  plant_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, plant_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_plant FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE password_reset_otps (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  email VARCHAR(150) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  max_attempts INT UNSIGNED NOT NULL DEFAULT 5,
  consumed_at DATETIME NULL,
  request_ip VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_otp_user_created (user_id, created_at),
  INDEX idx_otp_email_created (email, created_at),
  INDEX idx_otp_ip_created (request_ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE password_reset_tokens (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reset_token_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_reset_token_hash (token_hash),
  INDEX idx_reset_token_user (user_id),
  INDEX idx_reset_token_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE activity_logs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  type VARCHAR(40) NOT NULL,
  message VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_plant_scores_criteria ON plant_scores(criteria_id);
CREATE INDEX idx_consult_user ON consultations(user_id);
CREATE INDEX idx_consult_created ON consultations(created_at);
CREATE INDEX idx_rec_consult ON recommendations(consultation_id);
CREATE INDEX idx_fav_plant ON favorites(plant_id);
CREATE INDEX idx_log_created ON activity_logs(created_at);
