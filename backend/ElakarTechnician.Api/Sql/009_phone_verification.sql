ALTER TABLE providers ADD COLUMN phone_verified_at timestamptz;
CREATE INDEX providers_verified_location_idx ON providers USING gist(location) WHERE phone_verified_at IS NOT NULL;

-- A reservation is durable before contacting the gateway. Every outcome counts
-- against the send budget, including a process crash or an ambiguous response.
CREATE TABLE phone_verification_challenges (
    id uuid PRIMARY KEY,
    purpose text NOT NULL CHECK (purpose IN ('signup','account')),
    phone text NOT NULL,
    provider_id uuid REFERENCES providers(id) ON DELETE SET NULL,
    code_mac bytea NOT NULL CHECK (octet_length(code_mac) = 32),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    expires_at timestamptz NOT NULL DEFAULT (statement_timestamp() + interval '5 minutes'),
    wrong_attempts integer NOT NULL DEFAULT 0 CHECK (wrong_attempts BETWEEN 0 AND 5),
    delivery text NOT NULL DEFAULT 'pending' CHECK (delivery IN ('pending','accepted','unknown','rejected')),
    consumed_at timestamptz,
    superseded_at timestamptz,
    CHECK (purpose <> 'signup' OR provider_id IS NULL)
);
CREATE INDEX phone_verification_created_idx ON phone_verification_challenges(created_at);
CREATE INDEX phone_verification_phone_idx ON phone_verification_challenges(phone, created_at);
