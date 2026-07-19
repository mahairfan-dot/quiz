ALTER TABLE answers
  ADD COLUMN IF NOT EXISTS server_answered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS response_time_ms INT,
  ADD COLUMN IF NOT EXISTS points_awarded INT NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'answers_one_per_player_question'
  ) THEN
    ALTER TABLE answers
      ADD CONSTRAINT answers_one_per_player_question
      UNIQUE (room_id, uid, question_index);
  END IF;
END $$;
