FROM postgis/postgis:18-3.6
# Supply the extension binaries for both new and existing PostgreSQL 18 volumes.
# Provisioning enables the extension per database, before the application runs.
RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql-18-pgvector \
    && rm -rf /var/lib/apt/lists/*
