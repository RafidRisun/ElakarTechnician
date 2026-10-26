-- Editable content is normalized. Publications retain text serialization, because
-- JSONB canonicalization would change the existing revision/progress hashes.
CREATE TABLE courses (
 id text PRIMARY KEY,
 schema_version integer NOT NULL CHECK(schema_version IN (1,2)),
 content_id text,
 badge text NOT NULL CHECK(badge IN ('fundamental','safety')),
 service text NOT NULL CHECK(service IN ('all','Electrician','Fridge Mechanic','AC Mechanic','TV Mechanic')),
 title text NOT NULL, title_bn text NOT NULL,
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 published_revision text,
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(badge,service)
);
CREATE TABLE course_lessons (
 course_id text NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 position integer NOT NULL CHECK(position>=0),
 id text, title text NOT NULL, title_bn text NOT NULL,
 body text, body_bn text, blocks json,
 PRIMARY KEY(course_id,position)
);
CREATE TABLE course_quiz_groups (
 course_id text NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 position integer NOT NULL CHECK(position>=0),
 id text NOT NULL, title text NOT NULL, title_bn text NOT NULL,
 lesson_ids text[] NOT NULL,
 PRIMARY KEY(course_id,position), UNIQUE(course_id,id)
);
CREATE TABLE course_quiz_questions (
 course_id text NOT NULL, quiz_position integer NOT NULL,
 position integer NOT NULL CHECK(position>=0),
 question_text text NOT NULL, question_bn text NOT NULL,
 options text[] NOT NULL, options_bn text[] NOT NULL,
 answer integer NOT NULL CHECK(answer BETWEEN -1 AND 3),
 PRIMARY KEY(course_id,quiz_position,position),
 FOREIGN KEY(course_id,quiz_position) REFERENCES course_quiz_groups(course_id,position) ON DELETE CASCADE
);
CREATE TABLE course_publications (
 course_id text NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
 revision text NOT NULL,
 serialized_content text NOT NULL,
 published_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(course_id,revision)
);
CREATE TABLE course_catalog_imports (
 name text PRIMARY KEY,
 imported_at timestamptz NOT NULL DEFAULT now(),
 course_count integer NOT NULL CHECK(course_count>=0)
);
CREATE TABLE admin_users (
 id uuid PRIMARY KEY,
 username text NOT NULL UNIQUE,
 password_hash text NOT NULL,
 must_change_password boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE admin_sessions (
 token_hash text PRIMARY KEY,
 admin_id uuid NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX admin_sessions_expiry_idx ON admin_sessions(expires_at);
