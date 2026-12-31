-- Effects have two colors you pick now. The ones that were only colors turn into the effect that looks like them
UPDATE people SET effect = CASE
  WHEN effect = 'fire' THEN '#ff3b1f #ffc21a glow'
  WHEN effect = 'ocean' THEN '#1f6fff #12c9c0 glow'
  WHEN effect = 'frost' THEN '#3f8fd0 #8fd8ff glow'
  WHEN effect = 'candy' THEN '#ff4fa3 #a45cff flow'
  WHEN effect = 'gold' THEN '#d99a00 #fff0b0 shimmer'
  WHEN effect = 'beta' THEN '#14a85a #1fb8d6 beta'
  WHEN effect = 'mod' THEN '#d8323f #d8323f mod'
  WHEN effect LIKE '#______ pulse' OR effect LIKE '#______ sparkle' OR effect LIKE '#______ lightning' THEN substr(effect, 1, 7)
  WHEN effect LIKE '#______ wave' THEN substr(effect, 1, 8) || substr(effect, 1, 8) || 'flow'
  WHEN effect LIKE '#______ %' THEN substr(effect, 1, 8) || effect
  ELSE effect END
WHERE effect <> '' AND effect NOT LIKE '#______ #%';
