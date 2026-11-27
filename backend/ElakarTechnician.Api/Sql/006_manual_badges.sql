ALTER TABLE badge_invoices ADD UNIQUE (reference, provider_id, badge);

CREATE INDEX quiz_attempts_review_pass_idx ON quiz_attempts(provider_id, badge, created_at DESC, id DESC)
    INCLUDE (course_key) WHERE qualifies_badge AND score * 100 >= total * 80;

CREATE TABLE manual_badges (
    provider_id uuid NOT NULL,
    badge text NOT NULL,
    invoice_reference bigint NOT NULL,
    enabled boolean NOT NULL,
    version integer NOT NULL CHECK (version > 0),
    PRIMARY KEY (provider_id, badge),
    FOREIGN KEY (invoice_reference, provider_id, badge)
        REFERENCES badge_invoices(reference, provider_id, badge) ON DELETE CASCADE
);

CREATE TABLE manual_badge_history (
    provider_id uuid NOT NULL,
    badge text NOT NULL,
    version integer NOT NULL CHECK (version > 0),
    admin_id uuid NOT NULL REFERENCES admin_users(id),
    invoice_reference bigint NOT NULL,
    previous_enabled boolean NOT NULL,
    enabled boolean NOT NULL CHECK (enabled <> previous_enabled),
    changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (provider_id, badge, version),
    FOREIGN KEY (invoice_reference, provider_id, badge)
        REFERENCES badge_invoices(reference, provider_id, badge) ON DELETE CASCADE
);
