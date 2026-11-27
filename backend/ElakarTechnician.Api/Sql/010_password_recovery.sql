ALTER TABLE phone_verification_challenges
    DROP CONSTRAINT phone_verification_challenges_purpose_check,
    DROP CONSTRAINT phone_verification_challenges_delivery_check,
    ADD CHECK (purpose IN ('signup','account','password_reset')),
    ADD CHECK (delivery IN ('pending','accepted','unknown','rejected','not_sent')),
    ADD CHECK (delivery <> 'not_sent' OR (purpose = 'password_reset' AND provider_id IS NULL));

CREATE INDEX sessions_provider_idx ON sessions(provider_id);

-- The registered number is the permanent identity for sign-in and SMS recovery.
CREATE FUNCTION prevent_provider_phone_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'The registered phone is permanent' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER provider_phone_is_permanent BEFORE UPDATE OF phone ON providers
    FOR EACH ROW WHEN (NEW.phone IS DISTINCT FROM OLD.phone)
    EXECUTE FUNCTION prevent_provider_phone_change();
