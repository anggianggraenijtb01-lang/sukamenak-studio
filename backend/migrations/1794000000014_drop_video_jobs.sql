-- Up Migration

-- The Remotion renderer (video worker, mp4 files) is gone. The app now writes video *prompts* for
-- external tools, so nothing writes video jobs any more and the table would only age.
DROP TABLE IF EXISTS video_jobs;

-- Down Migration

-- Deliberately not restored: the table was created by 1794000000010 and held rendered reels, and the
-- code that produced them no longer exists in this repository.
