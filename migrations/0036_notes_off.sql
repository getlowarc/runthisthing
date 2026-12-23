-- The notifications you turned off, as JSON. See src/noteKinds.ts. quiet isn't used anymore
ALTER TABLE people ADD COLUMN notes_off TEXT NOT NULL DEFAULT '[]';
UPDATE people SET notes_off = '["pop-comment","pop-reply","pop-follow","pop-fork","pop-suggest","pop-invite","pop-owner","pop-team","pop-team-ask","pop-team-in","pop-removed"]' WHERE quiet = 1;
