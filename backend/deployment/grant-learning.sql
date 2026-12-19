-- Run against elakar as the database owner after migrating. Create elakar_ai separately.
GRANT USAGE ON SCHEMA ai TO elakar_ai;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ai TO elakar_ai;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA ai TO elakar_ai;
DO $$
BEGIN
  IF has_table_privilege('elakar_ai', 'public.providers', 'SELECT') THEN
    RAISE EXCEPTION 'The AI role has excess privileges';
  END IF;
END $$;
