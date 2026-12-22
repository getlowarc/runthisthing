-- Private programs only exist for their developers. paid is when someone's upgrade runs out
ALTER TABLE programs ADD COLUMN private INTEGER NOT NULL DEFAULT 0 CHECK (private IN (0, 1));
ALTER TABLE people ADD COLUMN paid INTEGER NOT NULL DEFAULT 0;
