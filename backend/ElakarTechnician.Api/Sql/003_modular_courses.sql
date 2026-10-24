ALTER TABLE quiz_attempts ADD COLUMN total integer NOT NULL DEFAULT 10 CHECK(total IN (5,10));
ALTER TABLE quiz_attempts ADD COLUMN quiz_id text;
ALTER TABLE quiz_attempts ADD COLUMN qualifies_badge boolean NOT NULL DEFAULT true;
ALTER TABLE quiz_attempts ADD CONSTRAINT quiz_attempts_score_total_check CHECK(score<=total);
CREATE TABLE quiz_group_passes (
 provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
 course_key text NOT NULL, quiz_id text NOT NULL,
 attempt_id uuid NOT NULL UNIQUE REFERENCES quiz_attempts(id),
 passed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(provider_id,course_key,quiz_id)
);
