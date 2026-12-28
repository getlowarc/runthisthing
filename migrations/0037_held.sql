-- Reported programs hide until a moderator looks. They're private while they're held, so nothing else has to know about it
ALTER TABLE programs ADD COLUMN held INTEGER NOT NULL DEFAULT 0;
