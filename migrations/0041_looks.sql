-- Nickname colors and effects are picked separately now. These two were both in one
UPDATE people SET effect = effect || CASE effect WHEN 'neon' THEN ' glow' ELSE ' shimmer' END WHERE effect IN ('neon', 'beta');
