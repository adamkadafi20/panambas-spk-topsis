-- ============================================================
-- Panambas SPK TOPSIS — Skema produksi (CREATE-ONLY, aman TiDB)
-- Database: panambas_spk
-- ============================================================
-- Aturan file ini:
-- - Hanya CREATE TABLE IF NOT EXISTS. Tidak ada DROP, TRUNCATE,
--   ALTER, DELETE, INSERT, RENAME, atau reset.
-- - Tidak mengimpor data. Jalankan setelah koneksi cloud lolos tes.
-- - Semua index didefinisikan inline agar tidak bergantung pada
--   dukungan `CREATE INDEX IF NOT EXISTS` antar mesin.
-- - COLLATE eksplisit utf8mb4_general_ci menyamakan perilaku dengan
--   XAMPP lokal (default TiDB adalah utf8mb4_bin).
-- - CHECK dipertahankan untuk paritas skema, tetapi di TiDB hanya saat
--   tidb_enable_check_constraint=ON constraint ini ditegakkan;
--   validasi aplikasi tetap menjadi garda utama.
-- ============================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  id VARCHAR(120) NOT NULL PRIMARY KEY,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  phone VARCHAR(30) NULL,
  address VARCHAR(255) NULL,
  avatar VARCHAR(255) NULL,
  token_version INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS plants (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS criteria (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(5) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  weight DECIMAL(5,2) NOT NULL DEFAULT 0,
  attribute ENUM('benefit', 'cost') NOT NULL DEFAULT 'benefit',
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS plant_scores (
  plant_id INT UNSIGNED NOT NULL,
  criteria_id INT UNSIGNED NOT NULL,
  score DECIMAL(4,2) NOT NULL,
  PRIMARY KEY (plant_id, criteria_id),
  KEY idx_plant_scores_criteria (criteria_id),
  CONSTRAINT fk_score_plant FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE,
  CONSTRAINT fk_score_criteria FOREIGN KEY (criteria_id) REFERENCES criteria(id) ON DELETE CASCADE,
  CONSTRAINT chk_score_range CHECK (score >= 1 AND score <= 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS consultations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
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
  KEY idx_consult_user (user_id),
  KEY idx_consult_created (created_at),
  CONSTRAINT fk_consult_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS recommendations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  consultation_id INT UNSIGNED NOT NULL,
  plant_id INT UNSIGNED NOT NULL,
  score DECIMAL(7,5) NOT NULL,
  rank_no INT NOT NULL,
  reason TEXT NULL,
  KEY idx_rec_consult (consultation_id),
  CONSTRAINT fk_rec_consult FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE CASCADE,
  CONSTRAINT fk_rec_plant FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS favorites (
  user_id INT UNSIGNED NOT NULL,
  plant_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, plant_id),
  KEY idx_fav_plant (plant_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_plant FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS password_reset_otps (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  email VARCHAR(150) NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  max_attempts INT UNSIGNED NOT NULL DEFAULT 5,
  consumed_at DATETIME NULL,
  request_ip VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_otp_user_created (user_id, created_at),
  KEY idx_otp_email_created (email, created_at),
  KEY idx_otp_ip_created (request_ip, created_at),
  CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reset_token_hash (token_hash),
  KEY idx_reset_token_user (user_id),
  KEY idx_reset_token_expiry (expires_at),
  CONSTRAINT fk_reset_token_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS activity_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  type VARCHAR(40) NOT NULL,
  message VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_log_created (created_at),
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
