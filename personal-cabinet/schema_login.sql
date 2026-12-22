-- Optional password sign-in for the SNARK PHP API.
-- Existing three data tables remain unchanged.
CREATE TABLE IF NOT EXISTS login_accounts (
  id VARCHAR(128) NOT NULL PRIMARY KEY,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uq_login_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Password hashes are made with PHP password_hash and verified with password_verify.
-- Raw passwords must never be logged, emailed, or stored in SQL.
-- Email ownership verification/password recovery are not enabled in pilot.
