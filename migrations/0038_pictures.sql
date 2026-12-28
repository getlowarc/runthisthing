-- unchecked is when a program got saved, until its pictures get checked. Its new thumbnail waits in next_picture, and the old one stays up until then
ALTER TABLE programs ADD COLUMN unchecked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE programs ADD COLUMN next_picture INTEGER REFERENCES blobs;
CREATE INDEX programs_unchecked ON programs (unchecked) WHERE unchecked > 0;
CREATE INDEX programs_next_picture ON programs (next_picture) WHERE next_picture IS NOT NULL;

-- what the picture check said about each one, so the same picture never gets checked twice
CREATE TABLE pictures (hash TEXT PRIMARY KEY, ok INTEGER NOT NULL CHECK (ok IN (0, 1))) STRICT;

DROP VIEW unused;
CREATE VIEW unused AS SELECT id FROM blobs b WHERE NOT EXISTS (SELECT 1 FROM programs WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM programs WHERE forked_code = b.id)
  AND NOT EXISTS (SELECT 1 FROM programs WHERE picture = b.id) AND NOT EXISTS (SELECT 1 FROM programs WHERE next_picture = b.id) AND NOT EXISTS (SELECT 1 FROM suggestions WHERE code = b.id)
  AND NOT EXISTS (SELECT 1 FROM blobs WHERE base = b.id) AND NOT EXISTS (SELECT 1 FROM versions WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM evidence WHERE code = b.id);
DROP TRIGGER program_let_go;
CREATE TRIGGER program_let_go AFTER DELETE ON programs BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id IN (old.code, old.forked_code, old.picture, old.next_picture));
END;
DROP TRIGGER program_changed;
CREATE TRIGGER program_changed AFTER UPDATE OF code, forked_code, picture, next_picture ON programs BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id IN (old.code, old.forked_code, old.picture, old.next_picture));
END;
