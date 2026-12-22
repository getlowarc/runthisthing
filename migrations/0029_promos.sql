-- Codes that give someone the upgrade for good. people.promo stays after a code is taken down
CREATE TABLE promos (code TEXT PRIMARY KEY, created INTEGER NOT NULL) STRICT;
ALTER TABLE people ADD COLUMN promo TEXT;

-- Who gets the dev page. Only added by hand, so moderators can't
CREATE TABLE devs (person TEXT PRIMARY KEY REFERENCES people ON DELETE CASCADE) STRICT;
