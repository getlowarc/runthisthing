-- Codes that let someone sign up before sign-ups open, and which one each account used
CREATE TABLE invite_codes (code TEXT PRIMARY KEY, created INTEGER NOT NULL, uses INTEGER NOT NULL CHECK (uses > 0)) STRICT;
ALTER TABLE "user" ADD COLUMN invite TEXT;
CREATE INDEX user_invite ON "user" (invite);
