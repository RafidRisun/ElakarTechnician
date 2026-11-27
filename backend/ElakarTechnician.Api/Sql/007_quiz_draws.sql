ALTER TABLE course_quiz_groups ADD COLUMN attempt_size integer CHECK (attempt_size IN (5,10));

-- Positions identify questions within the immutable publication and quiz group.
-- Retain completed draws so a lost submission response can be recovered even after a failure.
CREATE TABLE quiz_draws (
 id uuid PRIMARY KEY,
 provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
 course_key text NOT NULL,
 quiz_id text NOT NULL,
 question_positions integer[] NOT NULL CHECK (cardinality(question_positions) IN (5,10)),
 attempt_id uuid UNIQUE REFERENCES quiz_attempts(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX quiz_draws_open_group ON quiz_draws(provider_id,course_key,quiz_id) WHERE attempt_id IS NULL;
