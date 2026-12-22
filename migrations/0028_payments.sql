-- Stripe's ids for someone who upgraded. A deleted account's subscription waits in cancels until Stripe stops it
ALTER TABLE people ADD COLUMN customer TEXT;
ALTER TABLE people ADD COLUMN subscription TEXT;
CREATE TABLE cancels (subscription TEXT PRIMARY KEY);
CREATE TRIGGER cancel_gone AFTER DELETE ON people WHEN old.subscription IS NOT NULL BEGIN
  INSERT OR IGNORE INTO cancels VALUES (old.subscription);
END;
