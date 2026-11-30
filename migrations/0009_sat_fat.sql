-- Saturated fat: estimated per item, tracked against a daily limit. Not one of the four daily goals.
ALTER TABLE food_entries ADD COLUMN sat_fat_g REAL;      -- part of fat_g; one decimal; null = not estimated (logged before this existed)
ALTER TABLE players ADD COLUMN sat_fat_target INTEGER;   -- max grams a day; null = not tracking
-- Turn it on for anyone with a calorie target, at 10% of calories (9 cal per gram): 19g at 1,700 cal.
UPDATE players SET sat_fat_target = CAST(ROUND(calorie_target * 0.1 / 9) AS INTEGER) WHERE calorie_target IS NOT NULL;
