-- What kind of program a piece of code is, like pjs. Empty on webpages and pictures
ALTER TABLE blobs ADD COLUMN type TEXT;
