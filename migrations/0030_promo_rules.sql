-- What each promo code gives and who can use it. Empty months is for good, empty ends, uses and every are no limit
ALTER TABLE promos ADD COLUMN percent INTEGER NOT NULL DEFAULT 100 CHECK (percent BETWEEN 1 AND 100);
ALTER TABLE promos ADD COLUMN months INTEGER;
ALTER TABLE promos ADD COLUMN ends INTEGER;
ALTER TABLE promos ADD COLUMN uses INTEGER;
ALTER TABLE promos ADD COLUMN every TEXT CHECK (every IN ('month', 'year'));
ALTER TABLE promos ADD COLUMN fresh INTEGER NOT NULL DEFAULT 0 CHECK (fresh IN (0, 1)); -- only people who never upgraded
ALTER TABLE promos ADD COLUMN note TEXT NOT NULL DEFAULT '';

-- Who used which. It still counts after they delete their account. people.promo is only for codes that are free for good
CREATE TABLE promo_uses (code TEXT NOT NULL, person TEXT REFERENCES people ON DELETE SET NULL, UNIQUE (code, person)) STRICT;
CREATE INDEX promo_uses_person ON promo_uses (person);
INSERT INTO promo_uses SELECT promo, id FROM people WHERE promo IS NOT NULL;
