-- SNARK personal cabinet: pilot MariaDB/MySQL schema
-- Run once on a TEST database first. No DROP or destructive migration.
-- Amounts are USD-denominated promotional service credits, not cash.
CREATE TABLE IF NOT EXISTS records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id VARCHAR(128) NOT NULL,
  kind VARCHAR(64) NOT NULL,
  parent_id BIGINT UNSIGNED NULL,
  data LONGTEXT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  INDEX idx_owner_kind (owner_id,kind),
  INDEX idx_kind_parent_created (kind,parent_id,created_at),
  INDEX idx_kind_updated (kind,updated_at),
  CONSTRAINT chk_records_json CHECK (JSON_VALID(data))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A message is its OWN record: kind='message', parent_id=thread record id.
-- A thread is kind='thread'; each message append must update thread.updated_at
-- in the SAME transaction, with thread lock & recheck before cleanup.
-- Access is NEVER inferred from owner_id alone: evaluate space membership,
-- thread audience, or grants stored in JSON/server-side records on every read.

CREATE TABLE IF NOT EXISTS account_drawings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id VARCHAR(128) NOT NULL,
  title VARCHAR(255) NOT NULL,
  storage_kind VARCHAR(32) NOT NULL DEFAULT 'snark',
  storage_ref VARCHAR(1024) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  meta_json LONGTEXT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  INDEX idx_drawings_owner_updated (owner_id,updated_at),
  CONSTRAINT chk_drawings_meta_json CHECK (JSON_VALID(meta_json))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- For user-hosted storage, storage_ref points to a validated external location;
-- do NOT store third-party access tokens in this column. A link does not confer access.

CREATE TABLE IF NOT EXISTS account_ledger (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id VARCHAR(128) NOT NULL,
  amount_usd DECIMAL(16,6) NOT NULL,
  event_kind VARCHAR(48) NOT NULL,
  operation_key VARCHAR(128) NOT NULL,
  price_breakdown LONGTEXT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  UNIQUE KEY uq_owner_operation (owner_id,operation_key),
  INDEX idx_ledger_owner_created (owner_id,created_at),
  CONSTRAINT chk_ledger_json CHECK (JSON_VALID(price_breakdown))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Initial pilot grant: once per account, +200.000000 USD in ledger,
-- using operation_key='welcome-200-v1'; performed SERVER-SIDE on verified signup.
-- Never grant on every sign-in. Charge entries negative.
-- Balance = SUM(amount_usd). Never trust client-supplied prices/balances.
-- Debit operations require an account-scoped transaction/lock, insufficient
-- funds rejection, idempotent operation_key and reconciliation of estimates.
-- This SQL defines STORAGE, not the actual billing/authorization implementation.
