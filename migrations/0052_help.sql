-- Comments that ask for help, and the reply that answered them
ALTER TABLE comments ADD COLUMN help INTEGER NOT NULL DEFAULT 0 CHECK (help IN (0, 1));
ALTER TABLE comments ADD COLUMN answer INTEGER REFERENCES comments ON DELETE SET NULL;
ALTER TABLE comments ADD COLUMN answered INTEGER;
CREATE INDEX comments_help ON comments (created) WHERE help = 1;
CREATE INDEX comments_answer ON comments (answer) WHERE answer IS NOT NULL;
