CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

ALTER TABLE users
  DROP CONSTRAINT IF EXISTS users_id_fkey;

ALTER TABLE users
  ALTER COLUMN id SET DEFAULT uuid_generate_v4(),
  ADD COLUMN IF NOT EXISTS password_hash TEXT;

ALTER TABLE participants
  ADD COLUMN IF NOT EXISTS session_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS disconnected_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_participants_room_id ON participants(room_id);
CREATE INDEX IF NOT EXISTS idx_answers_room_question ON answers(room_id, question_index);
CREATE INDEX IF NOT EXISTS idx_questions_quiz_order ON questions(quiz_id, order_index);
