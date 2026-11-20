-- ============================================================
-- Migrasi aman 2026-11-17
-- Fitur: foto profil, invalidasi sesi setelah ganti/reset password,
--        OTP lupa password via email.
-- Sifat: ADDITIVE ONLY. Tidak ada DROP/TRUNCATE/DELETE data lama.
-- ============================================================

-- TiDB memvalidasi seluruh perubahan dalam satu ALTER TABLE terhadap skema
-- sebelum eksekusi, sehingga `ADD COLUMN token_version ... AFTER avatar`
-- ditolak bila `avatar` ditambahkan di pernyataan yang sama. Karena itu
-- pernyataan dipecah: avatar lebih dulu, baru token_version.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar VARCHAR(255) NULL AFTER address;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS token_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER avatar;

CREATE TABLE IF NOT EXISTS password_reset_otps (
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

CREATE TABLE IF NOT EXISTS password_reset_tokens (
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
