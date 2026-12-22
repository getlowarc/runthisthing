-- Which nickname effect someone picked. It only shows while their upgrade lasts
ALTER TABLE people ADD COLUMN effect TEXT NOT NULL DEFAULT '';
