-- Code and pictures, each stored once no matter how many programs use it. src/server/blobs.ts reads and writes these
CREATE TABLE blobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- never reused, or a fork could end up on top of the wrong code
  hash TEXT UNIQUE, -- empty on ones from before this
  packed INTEGER NOT NULL CHECK (packed IN (0, 1)),
  data BLOB NOT NULL,
  base INTEGER REFERENCES blobs -- if it's here, data is only what changed from that one
) STRICT;
CREATE INDEX blobs_base ON blobs (base);

ALTER TABLE programs ADD COLUMN code INTEGER REFERENCES blobs;
ALTER TABLE programs ADD COLUMN forked_code INTEGER REFERENCES blobs; -- what the original looked like when this was forked
ALTER TABLE programs ADD COLUMN picture INTEGER REFERENCES blobs;
ALTER TABLE suggestions ADD COLUMN code INTEGER REFERENCES blobs; -- empty once it closes
CREATE INDEX programs_code ON programs (code);
CREATE INDEX programs_forked_code ON programs (forked_code);
CREATE INDEX programs_picture ON programs (picture);
CREATE INDEX suggestions_code ON suggestions (code);

CREATE TABLE moving (kind TEXT, id ANY, data BLOB);
INSERT INTO moving SELECT 'code', program, CAST(json_group_object(path, text) AS BLOB) FROM files GROUP BY program;
INSERT INTO moving SELECT 'forked', program, CAST(files AS BLOB) FROM fork_bases;
INSERT INTO moving SELECT 'suggested', id, CAST(files AS BLOB) FROM suggestions WHERE closed IS NULL;
-- base64 to bytes, 4 letters at a time
WITH RECURSIVE part (program, i) AS (
  SELECT program, 1 FROM thumbnails UNION ALL SELECT p.program, i + 4 FROM part p JOIN thumbnails t ON t.program = p.program WHERE i + 4 <= length(t.jpeg)
), letters AS (SELECT 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/' AS l)
INSERT INTO moving SELECT 'picture', program, unhex(substr(group_concat(hex, ''), 1, length(rtrim(jpeg, '=')) * 3 / 4 * 2)) FROM (
  SELECT p.program, p.i, t.jpeg, printf('%06X', (max(instr(l, substr(jpeg, i, 1)) - 1, 0) << 18) + (max(instr(l, substr(jpeg, i + 1, 1)) - 1, 0) << 12)
    + (max(instr(l, substr(jpeg, i + 2, 1)) - 1, 0) << 6) + max(instr(l, substr(jpeg, i + 3, 1)) - 1, 0)) AS hex
  FROM part p JOIN thumbnails t ON t.program = p.program, letters ORDER BY p.program, p.i
) GROUP BY program;

INSERT INTO blobs (packed, data) SELECT DISTINCT 0, data FROM moving;
UPDATE programs SET
  code = (SELECT b.id FROM moving m JOIN blobs b ON b.data = m.data WHERE m.kind = 'code' AND m.id = programs.id),
  forked_code = (SELECT b.id FROM moving m JOIN blobs b ON b.data = m.data WHERE m.kind = 'forked' AND m.id = programs.id),
  picture = (SELECT b.id FROM moving m JOIN blobs b ON b.data = m.data WHERE m.kind = 'picture' AND m.id = programs.id);
UPDATE suggestions SET code = (SELECT b.id FROM moving m JOIN blobs b ON b.data = m.data WHERE m.kind = 'suggested' AND m.id = suggestions.id);

DROP TABLE moving;
DROP TABLE files;
DROP TABLE fork_bases;
DROP TABLE thumbnails;
ALTER TABLE suggestions DROP COLUMN files;

-- Once nothing uses one, it goes
CREATE VIEW unused AS SELECT id FROM blobs b WHERE NOT EXISTS (SELECT 1 FROM programs WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM programs WHERE forked_code = b.id)
  AND NOT EXISTS (SELECT 1 FROM programs WHERE picture = b.id) AND NOT EXISTS (SELECT 1 FROM suggestions WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM blobs WHERE base = b.id);
CREATE TRIGGER program_let_go AFTER DELETE ON programs BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id IN (old.code, old.forked_code, old.picture));
END;
CREATE TRIGGER program_changed AFTER UPDATE OF code, forked_code, picture ON programs BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id IN (old.code, old.forked_code, old.picture));
END;
CREATE TRIGGER suggestion_let_go AFTER DELETE ON suggestions BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id = old.code);
END;
CREATE TRIGGER suggestion_changed AFTER UPDATE OF code ON suggestions BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id = old.code);
END;
CREATE TRIGGER blob_let_go AFTER DELETE ON blobs WHEN old.base IS NOT NULL BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id = old.base);
END;
