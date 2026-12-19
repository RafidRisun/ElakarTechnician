-- Run as elakar_migrate after correcting an embedding error or changing models.
-- Only current, editor-approved publications are eligible. A repeated request
-- while the same revision is pending must not enqueue another job.
BEGIN;
LOCK TABLE ai_learning_work IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO ai_learning_work (id,course_id,draft_version,kind,payload)
SELECT gen_random_uuid(),i.course_id,i.draft_version,'index',i.payload
FROM current_lesson_indexes i
WHERE NOT EXISTS (
    SELECT 1 FROM ai_learning_work w
    WHERE w.course_id=i.course_id AND w.kind='index'
      AND w.payload->'revision'=i.payload->'revision'
      AND w.state IN ('queued','working')
)
RETURNING course_id,id;
COMMIT;
