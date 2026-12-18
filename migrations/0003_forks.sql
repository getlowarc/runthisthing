-- forked_from is empty once the original is deleted, so this still knows it was a fork
ALTER TABLE programs ADD COLUMN is_fork INTEGER NOT NULL DEFAULT 0 CHECK (is_fork IN (0, 1));
UPDATE programs SET is_fork = 1 WHERE forked_from IS NOT NULL;
