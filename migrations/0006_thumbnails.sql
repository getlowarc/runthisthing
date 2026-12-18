-- JPEGs as base64, in their own table so lists never load them. TODO: move to R2 if this gets big
CREATE TABLE thumbnails (
  program TEXT PRIMARY KEY REFERENCES programs ON DELETE CASCADE,
  jpeg TEXT NOT NULL
) STRICT;
-- When it was taken, empty if there isn't one
ALTER TABLE programs ADD COLUMN thumb INTEGER;
