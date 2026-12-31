-- Nickname colors are any color now, and the old ones are effects with their own colors and motion
UPDATE people SET effect = CASE
  WHEN effect LIKE 'neon%' THEN trim('#c026ff' || substr(effect, 5))
  WHEN effect IN ('glow', 'shimmer') THEN '#8a8a8a ' || effect
  WHEN instr(effect, ' ') THEN substr(effect, 1, instr(effect, ' ') - 1)
  ELSE effect END
WHERE effect <> '' AND effect NOT LIKE '#%';
