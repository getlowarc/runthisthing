-- When you last opened notifications. Everything newer is unread
ALTER TABLE people ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
