-- When sign-ups open, or null for closed. The dev page changes it. It starts at midnight in Florida on January 1, 2027
CREATE TABLE site (id INTEGER PRIMARY KEY CHECK (id = 1), sign_ups INTEGER) STRICT;
INSERT INTO site VALUES (1, unixepoch('2027-01-01 05:00:00') * 1000);
