-- Up Migration
ALTER TABLE user_prompts DROP CONSTRAINT user_prompts_source_check;
ALTER TABLE user_prompts ADD CONSTRAINT user_prompts_source_check CHECK (source IN ('manual', 'imported', 'generated'));

-- Down Migration
ALTER TABLE user_prompts DROP CONSTRAINT user_prompts_source_check;
ALTER TABLE user_prompts ADD CONSTRAINT user_prompts_source_check CHECK (source IN ('manual', 'imported'));
