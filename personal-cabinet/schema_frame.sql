-- Googuly 3D — the site frame: money history, activity, daily counters.
-- Run ONCE in phpMyAdmin (database googulyo_cad → SQL). Safe to run twice: nothing is dropped or overwritten.
-- Needs the tables of schema_pilot.sql (account_balances) to exist already.

-- Every movement of money, one row each. Rows are only ADDED, never changed or deleted.
CREATE TABLE IF NOT EXISTS account_ledger (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  account_id VARCHAR(128) NOT NULL,
  kind VARCHAR(16) NOT NULL,                 -- opening | gift | pay | refund | topup | admin
  amount_usd DECIMAL(16,6) NOT NULL,         -- + in, - out
  balance_after DECIMAL(16,6) NOT NULL,
  op VARCHAR(64) NULL,                       -- the paid operation (price list id)
  note VARCHAR(255) NULL,                    -- reason, in plain words
  by_account VARCHAR(128) NULL,              -- who made an admin change
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  INDEX idx_ledger_account (account_id, id),
  INDEX idx_ledger_kind_created (kind, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- When an account was first and last seen (last is written at most once a day) — for "active users".
CREATE TABLE IF NOT EXISTS account_seen (
  account_id VARCHAR(128) NOT NULL,
  first_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  last_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (account_id),
  INDEX idx_seen_last (last_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Counters per day (assistant requests and tokens) — for the admin page.
CREATE TABLE IF NOT EXISTS site_daily (
  day DATE NOT NULL,
  metric VARCHAR(32) NOT NULL,
  n BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day, metric)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Balances that existed before this history: one "opening" row each, so every history adds up.
INSERT INTO account_ledger (account_id, kind, amount_usd, balance_after, note)
SELECT b.account_id, 'opening', b.balance_usd, b.balance_usd, 'balance before the history started'
FROM account_balances b
WHERE NOT EXISTS (SELECT 1 FROM account_ledger l WHERE l.account_id = b.account_id);
