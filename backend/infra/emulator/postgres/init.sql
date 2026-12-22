-- PostgreSQL initialization of the emulator stack, the one local environment. It runs only when the PostgreSQL volume
-- is empty.
-- To run it again: pnpm nx run emulator:reset
--
-- Each service has its own catalog (<service>_catalog: its shard directory, shard map and catalog tables; identity's
-- also holds the global indexes) and two logical shards, on purpose, so routing is exercised locally.
-- Every database gets the extensions the data stack bootstrap creates.

CREATE DATABASE identity_catalog;
\c identity_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE identity_shard_0;
\c identity_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE identity_shard_1;
\c identity_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE tasks_catalog;
\c tasks_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE tasks_shard_0;
\c tasks_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE tasks_shard_1;
\c tasks_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE notifications_catalog;
\c notifications_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE notifications_shard_0;
\c notifications_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE notifications_shard_1;
\c notifications_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE reports_catalog;
\c reports_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE reports_shard_0;
\c reports_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE reports_shard_1;
\c reports_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE billing_catalog;
\c billing_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE billing_shard_0;
\c billing_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE billing_shard_1;
\c billing_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE backoffice_api_catalog;
\c backoffice_api_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE backoffice_api_shard_0;
\c backoffice_api_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE backoffice_api_shard_1;
\c backoffice_api_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE sagas_catalog;
\c sagas_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE sagas_shard_0;
\c sagas_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE sagas_shard_1;
\c sagas_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE files_catalog;
\c files_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE files_shard_0;
\c files_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE files_shard_1;
\c files_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE agreements_catalog;
\c agreements_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE agreements_shard_0;
\c agreements_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE agreements_shard_1;
\c agreements_shard_1
CREATE EXTENSION IF NOT EXISTS vector;

CREATE DATABASE webhooks_catalog;
\c webhooks_catalog
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE webhooks_shard_0;
\c webhooks_shard_0
CREATE EXTENSION IF NOT EXISTS vector;
CREATE DATABASE webhooks_shard_1;
\c webhooks_shard_1
CREATE EXTENSION IF NOT EXISTS vector;
