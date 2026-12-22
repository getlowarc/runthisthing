-- Checkpoints people saved, and what each program was before its last save. New ones need the owner's upgrade
CREATE TABLE versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program TEXT NOT NULL REFERENCES programs ON DELETE CASCADE,
  code INTEGER NOT NULL REFERENCES blobs,
  person TEXT REFERENCES people ON DELETE SET NULL, -- who saved it
  created INTEGER NOT NULL,
  checkpoint INTEGER NOT NULL CHECK (checkpoint IN (0, 1)) -- 0 is the one from before the last save
) STRICT;
CREATE INDEX versions_program ON versions (program, id);
CREATE INDEX versions_code ON versions (code);
CREATE INDEX versions_person ON versions (person);

DROP VIEW unused;
CREATE VIEW unused AS SELECT id FROM blobs b WHERE NOT EXISTS (SELECT 1 FROM programs WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM programs WHERE forked_code = b.id)
  AND NOT EXISTS (SELECT 1 FROM programs WHERE picture = b.id) AND NOT EXISTS (SELECT 1 FROM suggestions WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM blobs WHERE base = b.id)
  AND NOT EXISTS (SELECT 1 FROM versions WHERE code = b.id) AND NOT EXISTS (SELECT 1 FROM evidence WHERE code = b.id);
CREATE TRIGGER version_let_go AFTER DELETE ON versions BEGIN
  DELETE FROM blobs WHERE id IN (SELECT id FROM unused WHERE id = old.code);
END;
-- only the newest one from before a save stays. Has to be after the save, or going back to it would delete its code
CREATE TRIGGER last_version AFTER UPDATE OF code ON programs WHEN old.code IS NOT new.code BEGIN
  DELETE FROM versions WHERE program = new.id AND checkpoint = 0 AND code IS NOT old.code;
END;
