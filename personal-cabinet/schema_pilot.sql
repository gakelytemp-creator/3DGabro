-- SNARK personal cabinet: pilot MariaDB/MySQL schema
-- Run once on a TEST database first. No DROP or destructive migration.
-- Needs MariaDB >= 10.2 or MySQL >= 8.0.16: older MySQL (e.g. 5.7) accepts CHECK but IGNORES it,
-- so invalid JSON and negative balances would get in. Check the host with SELECT VERSION().
-- Verified 2026-12-22 on MariaDB 10.11: schema runs twice cleanly; both CHECKs reject; tests in tests/.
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
-- ORDER MATTERS (tests/test_cleanup_race.py): append = 1) SELECT the thread FOR UPDATE,
-- refuse if it is gone; 2) INSERT the message; 3) UPDATE thread.updated_at.
-- Inserting the message first deadlocks with a running cleanup (error 1213).
-- Cleanup: on 1213 roll back and retry later; never leave messages without a thread.
-- A notification about a thread: put the thread id in parent_id too, so cleanup finds it
-- by index instead of reading every notification's JSON.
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

CREATE TABLE IF NOT EXISTS account_balances (
  account_id VARCHAR(128) NOT NULL,
  balance_usd DECIMAL(16,6) NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id),
  CONSTRAINT chk_balance_nonnegative CHECK (balance_usd >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per account. Upon first verified account creation, INSERT with
-- balance=200.000000 exactly once; returning users are NOT granted again.
-- The platform has one reserved internal account, e.g. '__snark_platform__',
-- initialized with 0. This ID must be blocked from user registration.
-- NO transaction-history table and NO saved price breakdown.
--
-- A paid operation transfers its displayed price inside ONE DB transaction:
--   1. Validate authenticated user and server-calculated cost.
--   2. Lock both balance rows in a deterministic order (SELECT ... FOR UPDATE).
--   3. Reject if user balance < cost.
--   4. Subtract cost from user and add identical cost to platform balance.
--   5. COMMIT. On error, ROLLBACK.
-- On retries, do not charge again for an already-completed operation. A short-lived
-- request nonce/response cache can prevent duplicate clicks without keeping an
-- accounting history. None of the 3 tables holds it: keep the last nonces in the PHP
-- session ($_SESSION). PHP's default file sessions lock per request, so two clicks of one
-- user run one after the other and the second sees the first nonce. (Not a new table.)
-- Simultaneous-request test: tests/test_pay_concurrency.py (40 x 7.00 on 200.00 ->
-- 28 paid, 12 refused, 4.00 + 196.00, nothing lost).
-- Costs are USD-denominated internal account units, not external money transfers.
