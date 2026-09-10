CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE providers (
 id uuid PRIMARY KEY, phone text UNIQUE NOT NULL, password_hash text NOT NULL,
 name text NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
 service text NOT NULL CHECK(service IN ('Electrician','Fridge Mechanic','AC Mechanic','TV Mechanic')),
 area text NOT NULL CHECK(length(area) BETWEEN 2 AND 160),
 location geography(Point,4326) NOT NULL,
 photo_url text, demo_verified boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX providers_location_idx ON providers USING gist(location);
CREATE INDEX providers_service_idx ON providers(service) WHERE demo_verified;
CREATE TABLE sessions (
 token_hash text PRIMARY KEY, provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE lesson_progress (
 provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
 course_key text NOT NULL, completed integer NOT NULL DEFAULT 0 CHECK(completed>=0),
 PRIMARY KEY(provider_id,course_key)
);
CREATE TABLE quiz_attempts (
 id uuid PRIMARY KEY, provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
 badge text NOT NULL CHECK(badge IN ('fundamental','safety')), course_key text NOT NULL,
 score integer NOT NULL CHECK(score BETWEEN 0 AND 10),
 created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz
);
CREATE TABLE earned_badges (
 provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
 badge text NOT NULL CHECK(badge IN ('fundamental','safety')),
 attempt_id uuid NOT NULL UNIQUE REFERENCES quiz_attempts(id),
 earned_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(provider_id,badge)
);
