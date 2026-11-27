-- Catalog inventory used by legacy adoption. Names and definitions are sorted
-- independently of the order in which the original SQL added columns.
WITH app_tables AS (
    SELECT c.oid, c.relname, c.relkind, c.relpersistence, c.relrowsecurity, c.relforcerowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      AND c.relname NOT IN ('schema_migrations', '__EFMigrationsHistory')
      AND NOT EXISTS (
          SELECT FROM pg_depend d WHERE d.classid = 'pg_class'::regclass
            AND d.objid = c.oid AND d.deptype = 'e'
      )
), columns AS (
    SELECT t.relname, a.attname, format_type(a.atttypid, a.atttypmod) AS type,
        a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin, d.adrelid) AS default_value,
        pg_get_serial_sequence('public.' || quote_ident(t.relname), a.attname) AS owned_sequence
    FROM app_tables t JOIN pg_attribute a ON a.attrelid = t.oid
    LEFT JOIN pg_attrdef d ON d.adrelid = t.oid AND d.adnum = a.attnum
    WHERE a.attnum > 0 AND NOT a.attisdropped
), constraints AS (
    SELECT t.relname, c.conname, pg_get_constraintdef(c.oid) AS definition, c.convalidated
    FROM app_tables t JOIN pg_constraint c ON c.conrelid = t.oid
    WHERE c.contype <> 'n'
), indexes AS (
    SELECT t.relname, c.relname AS index_name, pg_get_indexdef(c.oid) AS definition, i.indisvalid
    FROM app_tables t JOIN pg_index i ON i.indrelid = t.oid
    JOIN pg_class c ON c.oid = i.indexrelid
), triggers AS (
    SELECT t.relname, g.tgname, pg_get_triggerdef(g.oid) AS definition, g.tgenabled
    FROM app_tables t JOIN pg_trigger g ON g.tgrelid = t.oid
    WHERE NOT g.tgisinternal
), policies AS (
    SELECT t.relname, p.polname, p.polcmd, p.polpermissive,
        pg_get_expr(p.polqual, p.polrelid) AS using_expression,
        pg_get_expr(p.polwithcheck, p.polrelid) AS check_expression,
        ARRAY(
            SELECT coalesce(r.rolname::text, 'PUBLIC')
            FROM unnest(p.polroles) AS member(role_oid)
            LEFT JOIN pg_roles r ON r.oid = member.role_oid
            ORDER BY coalesce(r.rolname::text, 'PUBLIC') COLLATE "C"
        ) AS roles
    FROM app_tables t JOIN pg_policy p ON p.polrelid = t.oid
), functions AS (
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS arguments,
        replace(pg_get_functiondef(p.oid), E'\r\n', E'\n') AS definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f'
      AND NOT EXISTS (
          SELECT FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass
            AND d.objid = p.oid AND d.deptype = 'e'
      )
), sequences AS (
    SELECT c.relname, format_type(s.seqtypid, NULL) AS type,
        s.seqstart, s.seqincrement, s.seqmax, s.seqmin, s.seqcache, s.seqcycle
    FROM pg_sequence s JOIN pg_class c ON c.oid = s.seqrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
)
SELECT jsonb_build_object(
    'postgis', EXISTS (SELECT FROM pg_extension WHERE extname = 'postgis'),
    'tables', (
        SELECT jsonb_agg(to_jsonb(app_tables) - 'oid' ORDER BY relname COLLATE "C") FROM app_tables
    ),
    'columns', (SELECT jsonb_agg(columns ORDER BY relname COLLATE "C", attname COLLATE "C") FROM columns),
    'constraints', (SELECT jsonb_agg(constraints ORDER BY relname COLLATE "C", conname COLLATE "C") FROM constraints),
    'indexes', (SELECT jsonb_agg(indexes ORDER BY relname COLLATE "C", index_name COLLATE "C") FROM indexes),
    'triggers', (SELECT jsonb_agg(triggers ORDER BY relname COLLATE "C", tgname COLLATE "C") FROM triggers),
    'policies', (SELECT jsonb_agg(policies ORDER BY relname COLLATE "C", polname COLLATE "C") FROM policies),
    'functions', (SELECT jsonb_agg(functions ORDER BY proname COLLATE "C", arguments COLLATE "C") FROM functions),
    'sequences', (SELECT jsonb_agg(sequences ORDER BY relname COLLATE "C") FROM sequences)
)::text;
