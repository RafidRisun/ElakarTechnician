-- Run once per deployment as the cluster administrator. No runtime
-- container receives this password. psql quotes variable values as literals.
\getenv migrate_password MIGRATE_PASSWORD
\getenv api_password API_PASSWORD
\getenv ai_password AI_PASSWORD
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;

SELECT format('CREATE ROLE %I LOGIN', name)
FROM (VALUES ('elakar_migrate'), ('elakar_app'), ('elakar_ai')) AS roles(name)
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname=name) \gexec
ALTER ROLE elakar_migrate NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'migrate_password';
ALTER ROLE elakar_app NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'api_password';
ALTER ROLE elakar_ai NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD :'ai_password';

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CREATE ON DATABASE elakar TO elakar_migrate;
GRANT USAGE, CREATE ON SCHEMA public TO elakar_migrate;
GRANT USAGE ON SCHEMA public TO elakar_app, elakar_ai;
