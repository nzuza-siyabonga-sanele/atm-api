CREATE TABLE IF NOT EXISTS customers (
  id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  account_number      CHAR(10)        NOT NULL UNIQUE,
  name                VARCHAR(100)    NOT NULL,
  email               VARCHAR(255)    NOT NULL UNIQUE,
  pin_hash            VARCHAR(60)     NOT NULL,
  balance_cents       BIGINT          NOT NULL DEFAULT 0,
  failed_pin_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked              BOOLEAN         NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP
);
