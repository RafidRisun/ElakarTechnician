-- Grant only application-owned tables. Leave extension objects, migration
-- history, the archived practice table and private AI data outside this set.
SELECT format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO elakar_app', tablename)
FROM pg_tables
WHERE schemaname='public' AND tableowner='elakar_migrate'
  AND tablename NOT IN ('__EFMigrationsHistory','schema_migrations','safety_pilot_sessions') \gexec
GRANT SELECT ON public."__EFMigrationsHistory" TO elakar_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO elakar_app;
DO $$
BEGIN
    IF has_schema_privilege('elakar_app', 'public', 'CREATE')
       OR has_schema_privilege('elakar_app', 'ai', 'USAGE')
       OR has_table_privilege('elakar_app', 'public."__EFMigrationsHistory"', 'INSERT')
       OR NOT has_table_privilege('elakar_app', 'public.providers', 'SELECT')
       OR has_table_privilege('elakar_ai', 'public.admin_users', 'SELECT') THEN
        RAISE EXCEPTION 'Unexpected production database permissions';
    END IF;
END $$;
