-- 1 if you turned off the notifications that pop up in the corner
ALTER TABLE people ADD COLUMN quiet INTEGER NOT NULL DEFAULT 0;
