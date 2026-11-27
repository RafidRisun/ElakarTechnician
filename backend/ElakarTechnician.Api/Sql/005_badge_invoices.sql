CREATE TABLE badge_invoices (
    reference bigint GENERATED ALWAYS AS IDENTITY (START WITH 100001) PRIMARY KEY,
    provider_id uuid NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
    badge text NOT NULL CHECK (badge IN ('fundamental', 'safety')),
    attempt_id uuid NOT NULL UNIQUE REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    provider_name text NOT NULL,
    amount_bdt integer NOT NULL CHECK (amount_bdt > 0),
    recipient text NOT NULL,
    support_phone text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (provider_id, badge)
);
