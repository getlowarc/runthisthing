-- Big code and pictures go in R2, and this is their name there. data is empty on those
ALTER TABLE blobs ADD COLUMN file TEXT;

-- files in R2 that nothing uses. The daily cleanup deletes them after a week
CREATE TABLE trash (
  file TEXT PRIMARY KEY,
  added INTEGER NOT NULL
) STRICT;
CREATE TRIGGER blob_file_used AFTER INSERT ON blobs WHEN new.file IS NOT NULL BEGIN
  DELETE FROM trash WHERE file = new.file;
END;
CREATE TRIGGER blob_file_let_go AFTER DELETE ON blobs WHEN old.file IS NOT NULL BEGIN
  INSERT INTO trash VALUES (old.file, unixepoch() * 1000);
END;

-- evidence holds on to the code itself when it's too big to copy
ALTER TABLE evidence ADD COLUMN code INTEGER REFERENCES blobs;
CREATE INDEX evidence_code ON evidence (code);

DROP VIEW unused;
CREATE VIEW unused AS SELECT id FROM blobs b WHERE NOT EXISTS (SELECT 1 FROM programs WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM programs WHERE forked_code = b.id)
  AND NOT EXISTS (SELECT 1 FROM programs WHERE picture = b.id) AND NOT EXISTS (SELECT 1 FROM suggestions WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM blobs WHERE base = b.id)
  AND NOT EXISTS (SELECT 1 FROM evidence WHERE code = b.id);
CREATE TRIGGER evidence_let_go AFTER DELETE ON evidence BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id = old.code);
END;
