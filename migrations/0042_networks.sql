-- Where accounts got made in the last day, so nobody can make a ton of them. src/server/chores.ts deletes them after
CREATE TABLE sign_ups (network TEXT NOT NULL, created INTEGER NOT NULL) STRICT;
CREATE INDEX sign_ups_network ON sign_ups (network, created);

-- Connections that can't make new accounts, picked by a moderator when suspending someone.
-- person isn't linked to people, or deleting the account would end it early
CREATE TABLE blocked_networks (network TEXT NOT NULL, person TEXT PRIMARY KEY, until INTEGER NOT NULL) STRICT;
CREATE INDEX blocked_networks_network ON blocked_networks (network);
