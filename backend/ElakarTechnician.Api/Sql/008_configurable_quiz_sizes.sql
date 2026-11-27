ALTER TABLE course_quiz_groups
    DROP CONSTRAINT course_quiz_groups_attempt_size_check,
    ADD CHECK (attempt_size > 0);
ALTER TABLE quiz_draws
    DROP CONSTRAINT quiz_draws_question_positions_check,
    ADD CHECK (cardinality(question_positions) > 0);
ALTER TABLE quiz_attempts
    DROP CONSTRAINT quiz_attempts_total_check,
    DROP CONSTRAINT quiz_attempts_score_check,
    ADD CHECK (total > 0),
    ADD CHECK (score >= 0);
-- The existing score <= total constraint still applies to every attempt.
-- At 80%, at most one answer in five can be wrong. Integer division rounds down.
CREATE FUNCTION quiz_pass_score(question_count integer) RETURNS integer
    LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS 'SELECT question_count - question_count / 5';
DROP INDEX quiz_attempts_review_pass_idx;
CREATE INDEX quiz_attempts_review_pass_idx ON quiz_attempts(provider_id, badge, created_at DESC, id DESC)
    INCLUDE (course_key) WHERE qualifies_badge AND score >= quiz_pass_score(total);
