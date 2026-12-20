# Configuration

Each variable a deployed service reads, with the source that sets it and the environments where it does. `config-coverage-cli.ts` writes this file from the planned `service-base` and `service` stacks of every environment and from `backend/infra/terraform/config-requirements.json`, which `contracts-export` builds from the configuration schema of each service and the sections every deployed service validates. Do not edit it by hand: change the tfvars or the schema, then run `node backend/infra/scripts/config-coverage-cli.ts --write` from the repository root. CI fails when a required variable has no source or when this file is out of date.

Sources: `service-base` is the shared environment of the service or the environment of one component; `service-base secret` is a Secrets Manager secret, delivered through `valueFrom` on Fargate and `SECRETS_MAP` on Lambda; `service` is what the runtime modules of the `service` stack add; `Lambda runtime` is set by Lambda itself; `schema default` is never set, so the schema default or its absence applies. Components are `all` when every component of the service gets the variable from that source.

## backoffice-api

| Variable                              | Requirement | Source              | Components                | Environments       |
| ------------------------------------- | ----------- | ------------------- | ------------------------- | ------------------ |
| `ALARM_METRICS_ENABLED`               | optional    | service-base        | all                       | dev, staging, prod |
| `AUTH_ISSUER`                         | required    | service-base        | all                       | dev, staging, prod |
| `AUTH_JWKS_URL`                       | optional    | service-base        | all                       | dev, staging, prod |
| `AWS_ACCOUNT_ID`                      | required    | service-base        | all                       | dev, staging, prod |
| `AWS_ENDPOINT_URL`                    | optional    | schema default      | -                         | -                  |
| `AWS_REGION`                          | required    | service-base        | all                       | dev, staging, prod |
| `DB_AUTH`                             | optional    | service-base        | all                       | dev, staging, prod |
| `DB_CATALOG_INSTANCE`                 | optional    | service-base        | all                       | dev, staging, prod |
| `DB_CATALOG_NAME`                     | required    | service-base        | all                       | dev, staging, prod |
| `DB_CONNECT_TIMEOUT_MS`               | optional    | service-base        | all                       | dev, staging, prod |
| `DB_INSTANCES`                        | optional    | service-base        | all                       | dev, staging, prod |
| `DB_PASSWORD`                         | optional    | schema default      | -                         | -                  |
| `DB_POOL_MAX`                         | optional    | service-base        | all                       | dev, staging, prod |
| `DB_READER_USER`                      | optional    | service-base        | api, one-off, worker-jobs | dev, staging, prod |
| `DB_SSL`                              | optional    | service-base        | all                       | dev, staging, prod |
| `DB_STATEMENT_TIMEOUT_MS`             | optional    | service-base        | all                       | dev, staging, prod |
| `DB_USER`                             | required    | service-base        | all                       | dev, staging, prod |
| `DEPLOY_ENVIRONMENT`                  | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_AUTH`                   | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_BASE_URLS`              | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_CALLERS`                | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_FUNCTIONS`              | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_ROLE_PREFIX`            | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_SHARED_SECRET`          | optional    | schema default      | -                         | -                  |
| `INTERNAL_API_SHARED_SECRET_PREVIOUS` | optional    | schema default      | -                         | -                  |
| `INTERNAL_API_SIGNER`                 | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_SIGV4_SERVICE`          | optional    | service-base        | all                       | dev, staging, prod |
| `LATTICE_PORT`                        | -           | service             | api                       | dev, staging, prod |
| `LOG_DEBUG_CONTEXTS`                  | optional    | schema default      | -                         | -                  |
| `LOG_LEVEL`                           | optional    | schema default      | -                         | -                  |
| `LOG_SAMPLE_RATE`                     | optional    | schema default      | -                         | -                  |
| `MESSAGING_NAME_PREFIX`               | required    | service-base        | all                       | dev, staging, prod |
| `MIGRATE_SHARD_INSTANCES`             | optional    | service-base        | migrate                   | dev, staging, prod |
| `NODE_ENV`                            | optional    | service             | api, worker-jobs          | dev, staging, prod |
| `NODE_EXTRA_CA_CERTS`                 | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_HEADERS`          | -           | service-base secret | all                       | dev, staging, prod |
| `OTEL_METRIC_EXPORT_INTERVAL`         | optional    | schema default      | -                         | -                  |
| `OTEL_RESOURCE_ATTRIBUTES`            | -           | service             | api, worker-jobs          | dev, staging, prod |
| `OTEL_SDK_DISABLED`                   | optional    | schema default      | -                         | -                  |
| `OTEL_SERVICE_NAME`                   | -           | service             | api, worker-jobs          | dev, staging, prod |
| `OTEL_TRACES_SAMPLER`                 | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_TRACES_SAMPLER_ARG`             | optional    | service-base        | all                       | dev, staging, prod |
| `PROBLEM_TYPE_BASE_URL`               | optional    | schema default      | -                         | -                  |
| `REGIONS`                             | optional    | service-base        | all                       | dev, staging, prod |
| `SERVICE_NAME`                        | required    | service-base        | all                       | dev, staging, prod |
| `SERVICE_REGION`                      | optional    | service-base        | all                       | dev, staging, prod |
| `SERVICE_VERSION`                     | optional    | schema default      | -                         | -                  |
| `SESSION_IDLE_TTL`                    | optional    | schema default      | -                         | -                  |
| `TENANT_MOVE_MAX_WAIT_MS`             | optional    | schema default      | -                         | -                  |
| `TENANT_MOVE_STRATEGY`                | -           | service-base        | all                       | dev, staging, prod |
| `TENANT_WRITE_GATE`                   | optional    | schema default      | -                         | -                  |
| `VALKEY_AUTH`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_CACHE_NAME`                   | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_CLUSTER`                      | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_HOST`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_KEY_PREFIX`                   | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_PORT`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_TLS`                          | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_URL`                          | optional    | schema default      | -                         | -                  |
| `VALKEY_USER`                         | optional    | service-base        | all                       | dev, staging, prod |
| `WEB_ORIGINS`                         | optional    | service-base        | all                       | dev, staging, prod |

## billing

| Variable                              | Requirement | Source              | Components                                  | Environments       |
| ------------------------------------- | ----------- | ------------------- | ------------------------------------------- | ------------------ |
| `ALARM_METRICS_ENABLED`               | optional    | service-base        | all                                         | dev, staging, prod |
| `AUTH_ISSUER`                         | required    | service-base        | all                                         | dev, staging, prod |
| `AUTH_JWKS_URL`                       | optional    | service-base        | all                                         | dev, staging, prod |
| `AWS_ACCOUNT_ID`                      | required    | service-base        | all                                         | dev, staging, prod |
| `AWS_ENDPOINT_URL`                    | optional    | schema default      | -                                           | -                  |
| `AWS_REGION`                          | required    | service-base        | all                                         | dev, staging, prod |
| `BILLING_FAKE_PAYMENT_OUTCOME`        | optional    | service-base        | all                                         | dev                |
| `BILLING_GRACE_DAYS`                  | required    | service-base        | all                                         | dev, staging, prod |
| `BILLING_INVOICE_SERIES`              | optional    | service-base        | all                                         | dev, staging, prod |
| `BILLING_PAYMENT_PROVIDER`            | optional    | service-base        | all                                         | dev, staging, prod |
| `BILLING_PLAN_CATALOG`                | optional    | service-base        | all                                         | dev, staging, prod |
| `BILLING_TRIAL_DAYS`                  | required    | service-base        | all                                         | dev, staging, prod |
| `BILLING_TRIAL_PLAN`                  | required    | service-base        | all                                         | dev, staging, prod |
| `DB_AUTH`                             | optional    | service-base        | all                                         | dev, staging, prod |
| `DB_CATALOG_INSTANCE`                 | optional    | service-base        | all                                         | dev, staging, prod |
| `DB_CATALOG_NAME`                     | required    | service-base        | all                                         | dev, staging, prod |
| `DB_CONNECT_TIMEOUT_MS`               | optional    | service-base        | all                                         | dev, staging, prod |
| `DB_INSTANCES`                        | optional    | service-base        | all                                         | dev, staging, prod |
| `DB_PASSWORD`                         | optional    | schema default      | -                                           | -                  |
| `DB_POOL_MAX`                         | optional    | service-base        | all                                         | dev, staging, prod |
| `DB_READER_USER`                      | optional    | service-base        | api, one-off, worker-identity, worker-usage | dev, staging, prod |
| `DB_SSL`                              | optional    | service-base        | all                                         | dev, staging, prod |
| `DB_STATEMENT_TIMEOUT_MS`             | optional    | service-base        | all                                         | dev, staging, prod |
| `DB_USER`                             | required    | service-base        | all                                         | dev, staging, prod |
| `DEPLOY_ENVIRONMENT`                  | optional    | service-base        | all                                         | dev, staging, prod |
| `INTERNAL_API_AUTH`                   | optional    | service-base        | all                                         | dev, staging, prod |
| `INTERNAL_API_BASE_URLS`              | optional    | service-base        | all                                         | dev, staging, prod |
| `INTERNAL_API_CALLERS`                | optional    | service-base        | all                                         | dev, staging, prod |
| `INTERNAL_API_FUNCTIONS`              | optional    | service-base        | all                                         | dev, staging, prod |
| `INTERNAL_API_ROLE_PREFIX`            | optional    | service-base        | all                                         | dev, staging, prod |
| `INTERNAL_API_SHARED_SECRET`          | optional    | schema default      | -                                           | -                  |
| `INTERNAL_API_SHARED_SECRET_PREVIOUS` | optional    | schema default      | -                                           | -                  |
| `INTERNAL_API_SIGNER`                 | optional    | service-base        | all                                         | dev, staging, prod |
| `INTERNAL_API_SIGV4_SERVICE`          | optional    | service-base        | all                                         | dev, staging, prod |
| `LATTICE_PORT`                        | -           | service             | api                                         | dev, staging, prod |
| `LOG_DEBUG_CONTEXTS`                  | optional    | schema default      | -                                           | -                  |
| `LOG_LEVEL`                           | optional    | schema default      | -                                           | -                  |
| `LOG_SAMPLE_RATE`                     | optional    | schema default      | -                                           | -                  |
| `MESSAGING_NAME_PREFIX`               | required    | service-base        | all                                         | dev, staging, prod |
| `MIGRATE_SHARD_INSTANCES`             | optional    | service-base        | migrate                                     | dev, staging, prod |
| `NODE_ENV`                            | optional    | service             | api, worker-identity, worker-usage          | dev, staging, prod |
| `NODE_EXTRA_CA_CERTS`                 | -           | service-base        | all                                         | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | -           | service-base        | all                                         | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_HEADERS`          | -           | service-base secret | all                                         | dev, staging, prod |
| `OTEL_METRIC_EXPORT_INTERVAL`         | optional    | schema default      | -                                           | -                  |
| `OTEL_RESOURCE_ATTRIBUTES`            | -           | service             | api, worker-identity, worker-usage          | dev, staging, prod |
| `OTEL_SDK_DISABLED`                   | optional    | schema default      | -                                           | -                  |
| `OTEL_SERVICE_NAME`                   | -           | service             | api, worker-identity, worker-usage          | dev, staging, prod |
| `OTEL_TRACES_SAMPLER`                 | -           | service-base        | all                                         | dev, staging, prod |
| `OTEL_TRACES_SAMPLER_ARG`             | optional    | service-base        | all                                         | dev, staging, prod |
| `PROBLEM_TYPE_BASE_URL`               | optional    | schema default      | -                                           | -                  |
| `QUEUE_URL`                           | -           | service-base        | worker-identity, worker-usage               | dev, staging, prod |
| `REGIONS`                             | optional    | service-base        | all                                         | dev, staging, prod |
| `SERVICE_NAME`                        | required    | service-base        | all                                         | dev, staging, prod |
| `SERVICE_REGION`                      | optional    | service-base        | all                                         | dev, staging, prod |
| `SERVICE_VERSION`                     | optional    | schema default      | -                                           | -                  |
| `SESSION_IDLE_TTL`                    | optional    | schema default      | -                                           | -                  |
| `TENANT_MOVE_MAX_WAIT_MS`             | optional    | schema default      | -                                           | -                  |
| `TENANT_MOVE_STRATEGY`                | -           | service-base        | all                                         | dev, staging, prod |
| `TENANT_WRITE_GATE`                   | optional    | schema default      | -                                           | -                  |
| `VALKEY_AUTH`                         | optional    | service-base        | all                                         | dev, staging, prod |
| `VALKEY_CACHE_NAME`                   | optional    | service-base        | all                                         | dev, staging, prod |
| `VALKEY_CLUSTER`                      | optional    | service-base        | all                                         | dev, staging, prod |
| `VALKEY_HOST`                         | optional    | service-base        | all                                         | dev, staging, prod |
| `VALKEY_KEY_PREFIX`                   | optional    | service-base        | all                                         | dev, staging, prod |
| `VALKEY_PORT`                         | optional    | service-base        | all                                         | dev, staging, prod |
| `VALKEY_TLS`                          | optional    | service-base        | all                                         | dev, staging, prod |
| `VALKEY_URL`                          | optional    | schema default      | -                                           | -                  |
| `VALKEY_USER`                         | optional    | service-base        | all                                         | dev, staging, prod |
| `WEB_ORIGINS`                         | optional    | service-base        | all                                         | dev, staging, prod |

## files

| Variable                              | Requirement | Source              | Components                | Environments       |
| ------------------------------------- | ----------- | ------------------- | ------------------------- | ------------------ |
| `ALARM_METRICS_ENABLED`               | optional    | service-base        | all                       | dev, staging, prod |
| `AUTH_ISSUER`                         | required    | service-base        | all                       | dev, staging, prod |
| `AUTH_JWKS_URL`                       | optional    | service-base        | all                       | dev, staging, prod |
| `AWS_ACCOUNT_ID`                      | required    | service-base        | all                       | dev, staging, prod |
| `AWS_ENDPOINT_URL`                    | optional    | schema default      | -                         | -                  |
| `AWS_REGION`                          | required    | service-base        | all                       | dev, staging, prod |
| `DB_AUTH`                             | optional    | service-base        | all                       | dev, staging, prod |
| `DB_CATALOG_INSTANCE`                 | optional    | service-base        | all                       | dev, staging, prod |
| `DB_CATALOG_NAME`                     | required    | service-base        | all                       | dev, staging, prod |
| `DB_CONNECT_TIMEOUT_MS`               | optional    | service-base        | all                       | dev, staging, prod |
| `DB_INSTANCES`                        | optional    | service-base        | all                       | dev, staging, prod |
| `DB_PASSWORD`                         | optional    | schema default      | -                         | -                  |
| `DB_POOL_MAX`                         | optional    | service-base        | all                       | dev, staging, prod |
| `DB_READER_USER`                      | optional    | service-base        | api, one-off, worker-jobs | dev, staging, prod |
| `DB_SSL`                              | optional    | service-base        | all                       | dev, staging, prod |
| `DB_STATEMENT_TIMEOUT_MS`             | optional    | service-base        | all                       | dev, staging, prod |
| `DB_USER`                             | required    | service-base        | all                       | dev, staging, prod |
| `DEPLOY_ENVIRONMENT`                  | optional    | service-base        | all                       | dev, staging, prod |
| `FILES_BUCKET`                        | optional    | service-base        | api, worker-jobs          | dev, staging, prod |
| `FILES_ERASURE_GRACE_DAYS`            | optional    | schema default      | -                         | -                  |
| `FILES_LINK_SECRET`                   | optional    | schema default      | -                         | -                  |
| `FILES_PUBLIC_BASE_URL`               | optional    | schema default      | -                         | -                  |
| `FILES_STORAGE`                       | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_AUTH`                   | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_BASE_URLS`              | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_CALLERS`                | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_FUNCTIONS`              | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_ROLE_PREFIX`            | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_SHARED_SECRET`          | optional    | schema default      | -                         | -                  |
| `INTERNAL_API_SHARED_SECRET_PREVIOUS` | optional    | schema default      | -                         | -                  |
| `INTERNAL_API_SIGNER`                 | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_SIGV4_SERVICE`          | optional    | service-base        | all                       | dev, staging, prod |
| `LATTICE_PORT`                        | -           | service             | api                       | dev, staging, prod |
| `LOG_DEBUG_CONTEXTS`                  | optional    | schema default      | -                         | -                  |
| `LOG_LEVEL`                           | optional    | schema default      | -                         | -                  |
| `LOG_SAMPLE_RATE`                     | optional    | schema default      | -                         | -                  |
| `MESSAGING_NAME_PREFIX`               | required    | service-base        | all                       | dev, staging, prod |
| `MIGRATE_SHARD_INSTANCES`             | optional    | service-base        | migrate                   | dev, staging, prod |
| `NODE_ENV`                            | optional    | service             | api, worker-jobs          | dev, staging, prod |
| `NODE_EXTRA_CA_CERTS`                 | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_HEADERS`          | -           | service-base secret | all                       | dev, staging, prod |
| `OTEL_METRIC_EXPORT_INTERVAL`         | optional    | schema default      | -                         | -                  |
| `OTEL_RESOURCE_ATTRIBUTES`            | -           | service             | api, worker-jobs          | dev, staging, prod |
| `OTEL_SDK_DISABLED`                   | optional    | schema default      | -                         | -                  |
| `OTEL_SERVICE_NAME`                   | -           | service             | api, worker-jobs          | dev, staging, prod |
| `OTEL_TRACES_SAMPLER`                 | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_TRACES_SAMPLER_ARG`             | optional    | service-base        | all                       | dev, staging, prod |
| `PROBLEM_TYPE_BASE_URL`               | optional    | schema default      | -                         | -                  |
| `REGIONS`                             | optional    | service-base        | all                       | dev, staging, prod |
| `SERVICE_NAME`                        | required    | service-base        | all                       | dev, staging, prod |
| `SERVICE_REGION`                      | optional    | service-base        | all                       | dev, staging, prod |
| `SERVICE_VERSION`                     | optional    | schema default      | -                         | -                  |
| `SESSION_IDLE_TTL`                    | optional    | schema default      | -                         | -                  |
| `TENANT_MOVE_MAX_WAIT_MS`             | optional    | schema default      | -                         | -                  |
| `TENANT_MOVE_STRATEGY`                | -           | service-base        | all                       | dev, staging, prod |
| `TENANT_WRITE_GATE`                   | optional    | schema default      | -                         | -                  |
| `VALKEY_AUTH`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_CACHE_NAME`                   | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_CLUSTER`                      | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_HOST`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_KEY_PREFIX`                   | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_PORT`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_TLS`                          | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_URL`                          | optional    | schema default      | -                         | -                  |
| `VALKEY_USER`                         | optional    | service-base        | all                       | dev, staging, prod |
| `WEB_ORIGINS`                         | optional    | service-base        | all                       | dev, staging, prod |

## identity

| Variable                              | Requirement | Source              | Components                                                                                        | Environments       |
| ------------------------------------- | ----------- | ------------------- | ------------------------------------------------------------------------------------------------- | ------------------ |
| `ACCESS_TOKEN_TTL`                    | optional    | schema default      | -                                                                                                 | -                  |
| `ALARM_METRICS_ENABLED`               | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `API_KEY_ROTATION_GRACE_HOURS`        | optional    | schema default      | -                                                                                                 | -                  |
| `AUTH_ISSUER`                         | required    | service-base        | all                                                                                               | dev, staging, prod |
| `AUTH_JWKS_URL`                       | required    | service-base        | all                                                                                               | dev, staging, prod |
| `AWS_ACCOUNT_ID`                      | required    | service-base        | all                                                                                               | dev, staging, prod |
| `AWS_ENDPOINT_URL`                    | optional    | schema default      | -                                                                                                 | -                  |
| `AWS_REGION`                          | required    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_AUTH`                             | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_CATALOG_INSTANCE`                 | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_CATALOG_NAME`                     | required    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_CONNECT_TIMEOUT_MS`               | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_INSTANCES`                        | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_PASSWORD`                         | optional    | schema default      | -                                                                                                 | -                  |
| `DB_POOL_MAX`                         | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_READER_USER`                      | optional    | service-base        | api, one-off, worker-access-projection, worker-auth-state, worker-billing, worker-password-resets | dev, staging, prod |
| `DB_SSL`                              | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_STATEMENT_TIMEOUT_MS`             | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `DB_USER`                             | required    | service-base        | all                                                                                               | dev, staging, prod |
| `DEPLOY_ENVIRONMENT`                  | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `IDENTITY_API_KEY_PEPPER`             | required    | service-base secret | all                                                                                               | dev, staging, prod |
| `IDENTITY_DATA_KEY`                   | required    | service-base secret | all                                                                                               | dev, staging, prod |
| `IDENTITY_DEFAULT_TENANT_ID`          | required    | service-base        | all                                                                                               | dev, staging, prod |
| `IDENTITY_DEVICE_ID_KEY`              | required    | service-base secret | all                                                                                               | dev, staging, prod |
| `IDENTITY_EMAIL_PEPPER`               | required    | service-base secret | all                                                                                               | dev, staging, prod |
| `IDENTITY_ERASURE_GRACE_DAYS`         | optional    | schema default      | -                                                                                                 | -                  |
| `IDENTITY_MAILER`                     | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `IDENTITY_PLATFORM_TENANT_ID`         | required    | service-base        | all                                                                                               | dev, staging, prod |
| `IDENTITY_SIGNING_KEYS`               | required    | service-base secret | all                                                                                               | dev, staging, prod |
| `IDENTITY_SOCIAL_APPLE_CLIENT_IDS`    | optional    | schema default      | -                                                                                                 | -                  |
| `IDENTITY_SOCIAL_GOOGLE_CLIENT_IDS`   | optional    | schema default      | -                                                                                                 | -                  |
| `IDENTITY_TOKEN_PEPPER`               | required    | service-base secret | all                                                                                               | dev, staging, prod |
| `INTERNAL_API_AUTH`                   | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `INTERNAL_API_BASE_URLS`              | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `INTERNAL_API_CALLERS`                | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `INTERNAL_API_FUNCTIONS`              | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `INTERNAL_API_ROLE_PREFIX`            | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `INTERNAL_API_SHARED_SECRET`          | optional    | schema default      | -                                                                                                 | -                  |
| `INTERNAL_API_SHARED_SECRET_PREVIOUS` | optional    | schema default      | -                                                                                                 | -                  |
| `INTERNAL_API_SIGNER`                 | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `INTERNAL_API_SIGV4_SERVICE`          | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `LATTICE_PORT`                        | -           | service             | api                                                                                               | dev, staging, prod |
| `LOG_DEBUG_CONTEXTS`                  | optional    | schema default      | -                                                                                                 | -                  |
| `LOG_LEVEL`                           | optional    | schema default      | -                                                                                                 | -                  |
| `LOG_SAMPLE_RATE`                     | optional    | schema default      | -                                                                                                 | -                  |
| `MESSAGING_NAME_PREFIX`               | required    | service-base        | all                                                                                               | dev, staging, prod |
| `MFA_RECOVERY_BASE_HOURS`             | optional    | schema default      | -                                                                                                 | -                  |
| `MIGRATE_SHARD_INSTANCES`             | optional    | service-base        | migrate                                                                                           | dev, staging, prod |
| `NODE_ENV`                            | optional    | service             | api, worker-access-projection, worker-auth-state, worker-billing, worker-password-resets          | dev, staging, prod |
| `NODE_EXTRA_CA_CERTS`                 | -           | service-base        | all                                                                                               | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | -           | service-base        | all                                                                                               | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_HEADERS`          | -           | service-base secret | all                                                                                               | dev, staging, prod |
| `OTEL_METRIC_EXPORT_INTERVAL`         | optional    | schema default      | -                                                                                                 | -                  |
| `OTEL_RESOURCE_ATTRIBUTES`            | -           | service             | api, worker-access-projection, worker-auth-state, worker-billing, worker-password-resets          | dev, staging, prod |
| `OTEL_SDK_DISABLED`                   | optional    | schema default      | -                                                                                                 | -                  |
| `OTEL_SERVICE_NAME`                   | -           | service             | api, worker-access-projection, worker-auth-state, worker-billing, worker-password-resets          | dev, staging, prod |
| `OTEL_TRACES_SAMPLER`                 | -           | service-base        | all                                                                                               | dev, staging, prod |
| `OTEL_TRACES_SAMPLER_ARG`             | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `PROBLEM_TYPE_BASE_URL`               | optional    | schema default      | -                                                                                                 | -                  |
| `QUEUE_URL`                           | -           | service-base        | worker-access-projection, worker-auth-state, worker-billing, worker-password-resets               | dev, staging, prod |
| `REGIONS`                             | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `SAGA_LOG_DB_CATALOG_INSTANCE`        | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `SAGA_LOG_DB_CATALOG_NAME`            | required    | service-base        | all                                                                                               | dev, staging, prod |
| `SAGA_LOG_DB_INSTANCES`               | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `SAGA_LOG_DB_PASSWORD`                | optional    | schema default      | -                                                                                                 | -                  |
| `SAGA_LOG_DB_READER_USER`             | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `SAGA_LOG_DB_USER`                    | required    | service-base        | all                                                                                               | dev, staging, prod |
| `SERVICE_NAME`                        | required    | service-base        | all                                                                                               | dev, staging, prod |
| `SERVICE_REGION`                      | required    | service-base        | all                                                                                               | dev, staging, prod |
| `SERVICE_VERSION`                     | optional    | schema default      | -                                                                                                 | -                  |
| `SESSION_ABSOLUTE_TTL`                | optional    | schema default      | -                                                                                                 | -                  |
| `SESSION_IDLE_TTL`                    | optional    | schema default      | -                                                                                                 | -                  |
| `TENANT_MOVE_MAX_WAIT_MS`             | optional    | schema default      | -                                                                                                 | -                  |
| `TENANT_MOVE_STRATEGY`                | -           | service-base        | all                                                                                               | dev, staging, prod |
| `TENANT_WRITE_GATE`                   | optional    | schema default      | -                                                                                                 | -                  |
| `VALKEY_AUTH`                         | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `VALKEY_CACHE_NAME`                   | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `VALKEY_CLUSTER`                      | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `VALKEY_HOST`                         | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `VALKEY_KEY_PREFIX`                   | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `VALKEY_PORT`                         | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `VALKEY_TLS`                          | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `VALKEY_URL`                          | optional    | schema default      | -                                                                                                 | -                  |
| `VALKEY_USER`                         | optional    | service-base        | all                                                                                               | dev, staging, prod |
| `WEB_ORIGINS`                         | required    | service-base        | all                                                                                               | dev, staging, prod |
| `WEBAUTHN_RP_NAME`                    | required    | service-base        | all                                                                                               | dev, staging, prod |

## notifications

| Variable                              | Requirement | Source              | Components                                                       | Environments       |
| ------------------------------------- | ----------- | ------------------- | ---------------------------------------------------------------- | ------------------ |
| `ALARM_METRICS_ENABLED`               | optional    | service-base        | all                                                              | dev, staging, prod |
| `AUTH_ISSUER`                         | required    | service-base        | all                                                              | dev, staging, prod |
| `AUTH_JWKS_URL`                       | optional    | service-base        | all                                                              | dev, staging, prod |
| `AWS_ACCOUNT_ID`                      | required    | service-base        | all                                                              | dev, staging, prod |
| `AWS_ENDPOINT_URL`                    | optional    | schema default      | -                                                                | -                  |
| `AWS_REGION`                          | required    | service-base        | all                                                              | dev, staging, prod |
| `DB_AUTH`                             | optional    | service-base        | all                                                              | dev, staging, prod |
| `DB_CATALOG_INSTANCE`                 | optional    | service-base        | all                                                              | dev, staging, prod |
| `DB_CATALOG_NAME`                     | required    | service-base        | all                                                              | dev, staging, prod |
| `DB_CONNECT_TIMEOUT_MS`               | optional    | service-base        | all                                                              | dev, staging, prod |
| `DB_INSTANCES`                        | optional    | service-base        | all                                                              | dev, staging, prod |
| `DB_PASSWORD`                         | optional    | schema default      | -                                                                | -                  |
| `DB_POOL_MAX`                         | optional    | service-base        | all                                                              | dev, staging, prod |
| `DB_READER_USER`                      | optional    | service-base        | api, one-off, realtime, worker-realtime-control, worker-triggers | dev, staging, prod |
| `DB_SSL`                              | optional    | service-base        | all                                                              | dev, staging, prod |
| `DB_STATEMENT_TIMEOUT_MS`             | optional    | service-base        | all                                                              | dev, staging, prod |
| `DB_USER`                             | required    | service-base        | all                                                              | dev, staging, prod |
| `DEPLOY_ENVIRONMENT`                  | optional    | service-base        | all                                                              | dev, staging, prod |
| `INTERNAL_API_AUTH`                   | optional    | service-base        | all                                                              | dev, staging, prod |
| `INTERNAL_API_BASE_URLS`              | optional    | service-base        | all                                                              | dev, staging, prod |
| `INTERNAL_API_CALLERS`                | optional    | service-base        | all                                                              | dev, staging, prod |
| `INTERNAL_API_FUNCTIONS`              | optional    | service-base        | all                                                              | dev, staging, prod |
| `INTERNAL_API_ROLE_PREFIX`            | optional    | service-base        | all                                                              | dev, staging, prod |
| `INTERNAL_API_SHARED_SECRET`          | optional    | schema default      | -                                                                | -                  |
| `INTERNAL_API_SHARED_SECRET_PREVIOUS` | optional    | schema default      | -                                                                | -                  |
| `INTERNAL_API_SIGNER`                 | optional    | service-base        | all                                                              | dev, staging, prod |
| `INTERNAL_API_SIGV4_SERVICE`          | optional    | service-base        | all                                                              | dev, staging, prod |
| `LATTICE_PORT`                        | -           | service             | api                                                              | dev, staging, prod |
| `LOG_DEBUG_CONTEXTS`                  | optional    | schema default      | -                                                                | -                  |
| `LOG_LEVEL`                           | optional    | schema default      | -                                                                | -                  |
| `LOG_SAMPLE_RATE`                     | optional    | schema default      | -                                                                | -                  |
| `MESSAGING_NAME_PREFIX`               | required    | service-base        | all                                                              | dev, staging, prod |
| `MIGRATE_SHARD_INSTANCES`             | optional    | service-base        | migrate                                                          | dev, staging, prod |
| `NODE_ENV`                            | optional    | service             | api, realtime, worker-realtime-control, worker-triggers          | dev, staging, prod |
| `NODE_EXTRA_CA_CERTS`                 | -           | service-base        | all                                                              | dev, staging, prod |
| `NOTIFICATIONS_APNS_KEY`              | optional    | schema default      | -                                                                | -                  |
| `NOTIFICATIONS_APNS_KEY_ID`           | optional    | schema default      | -                                                                | -                  |
| `NOTIFICATIONS_APNS_TEAM_ID`          | optional    | schema default      | -                                                                | -                  |
| `NOTIFICATIONS_APNS_TOPIC`            | optional    | schema default      | -                                                                | -                  |
| `NOTIFICATIONS_APNS_URL`              | optional    | schema default      | -                                                                | -                  |
| `NOTIFICATIONS_EMAIL_PEPPER`          | required    | service-base secret | all                                                              | dev, staging, prod |
| `NOTIFICATIONS_EMAIL_SENDER`          | optional    | service-base        | all                                                              | dev, staging, prod |
| `NOTIFICATIONS_ERASURE_GRACE_DAYS`    | optional    | schema default      | -                                                                | -                  |
| `NOTIFICATIONS_FCM_SERVICE_ACCOUNT`   | optional    | schema default      | -                                                                | -                  |
| `NOTIFICATIONS_FROM_ADDRESS`          | required    | service-base        | all                                                              | dev, staging, prod |
| `NOTIFICATIONS_INBOX_RETENTION_DAYS`  | optional    | service-base        | all                                                              | dev, staging, prod |
| `NOTIFICATIONS_PUSH_SENDER`           | optional    | service-base        | all                                                              | dev, staging, prod |
| `NOTIFICATIONS_SMS_SENDER`            | optional    | service-base        | all                                                              | dev, staging, prod |
| `NOTIFICATIONS_WEB_PUSH_SUBJECT`      | optional    | schema default      | -                                                                | -                  |
| `NOTIFICATIONS_WEB_PUSH_VAPID_KEY`    | optional    | schema default      | -                                                                | -                  |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | -           | service-base        | all                                                              | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_HEADERS`          | -           | service-base secret | all                                                              | dev, staging, prod |
| `OTEL_METRIC_EXPORT_INTERVAL`         | optional    | schema default      | -                                                                | -                  |
| `OTEL_RESOURCE_ATTRIBUTES`            | -           | service             | api, realtime, worker-realtime-control, worker-triggers          | dev, staging, prod |
| `OTEL_SDK_DISABLED`                   | optional    | schema default      | -                                                                | -                  |
| `OTEL_SERVICE_NAME`                   | -           | service             | api, realtime, worker-realtime-control, worker-triggers          | dev, staging, prod |
| `OTEL_TRACES_SAMPLER`                 | -           | service-base        | all                                                              | dev, staging, prod |
| `OTEL_TRACES_SAMPLER_ARG`             | optional    | service-base        | all                                                              | dev, staging, prod |
| `PROBLEM_TYPE_BASE_URL`               | optional    | schema default      | -                                                                | -                  |
| `QUEUE_URL`                           | -           | service-base        | worker-realtime-control, worker-triggers                         | dev, staging, prod |
| `REALTIME_AUTH`                       | -           | service-base        | all                                                              | dev, staging, prod |
| `REALTIME_TRANSPORTS`                 | -           | service-base        | all                                                              | dev, staging, prod |
| `REGIONS`                             | optional    | service-base        | all                                                              | dev, staging, prod |
| `SERVICE_NAME`                        | required    | service-base        | all                                                              | dev, staging, prod |
| `SERVICE_REGION`                      | optional    | service-base        | all                                                              | dev, staging, prod |
| `SERVICE_VERSION`                     | optional    | schema default      | -                                                                | -                  |
| `SESSION_IDLE_TTL`                    | optional    | schema default      | -                                                                | -                  |
| `TENANT_MOVE_MAX_WAIT_MS`             | optional    | schema default      | -                                                                | -                  |
| `TENANT_MOVE_STRATEGY`                | -           | service-base        | all                                                              | dev, staging, prod |
| `TENANT_WRITE_GATE`                   | optional    | schema default      | -                                                                | -                  |
| `VALKEY_AUTH`                         | optional    | service-base        | all                                                              | dev, staging, prod |
| `VALKEY_CACHE_NAME`                   | optional    | service-base        | all                                                              | dev, staging, prod |
| `VALKEY_CLUSTER`                      | optional    | service-base        | all                                                              | dev, staging, prod |
| `VALKEY_HOST`                         | optional    | service-base        | all                                                              | dev, staging, prod |
| `VALKEY_KEY_PREFIX`                   | optional    | service-base        | all                                                              | dev, staging, prod |
| `VALKEY_PORT`                         | optional    | service-base        | all                                                              | dev, staging, prod |
| `VALKEY_TLS`                          | optional    | service-base        | all                                                              | dev, staging, prod |
| `VALKEY_URL`                          | optional    | schema default      | -                                                                | -                  |
| `VALKEY_USER`                         | optional    | service-base        | all                                                              | dev, staging, prod |
| `WEB_ORIGINS`                         | optional    | service-base        | all                                                              | dev, staging, prod |

## reports

| Variable                              | Requirement | Source              | Components                                                                | Environments       |
| ------------------------------------- | ----------- | ------------------- | ------------------------------------------------------------------------- | ------------------ |
| `ALARM_METRICS_ENABLED`               | optional    | service-base        | all                                                                       | dev, staging, prod |
| `AUTH_ISSUER`                         | required    | service-base        | all                                                                       | dev, staging, prod |
| `AUTH_JWKS_URL`                       | optional    | service-base        | all                                                                       | dev, staging, prod |
| `AWS_ACCOUNT_ID`                      | required    | service-base        | all                                                                       | dev, staging, prod |
| `AWS_ENDPOINT_URL`                    | optional    | schema default      | -                                                                         | -                  |
| `AWS_REGION`                          | required    | service-base        | all                                                                       | dev, staging, prod |
| `DB_AUTH`                             | optional    | service-base        | all                                                                       | dev, staging, prod |
| `DB_CATALOG_INSTANCE`                 | optional    | service-base        | all                                                                       | dev, staging, prod |
| `DB_CATALOG_NAME`                     | required    | service-base        | all                                                                       | dev, staging, prod |
| `DB_CONNECT_TIMEOUT_MS`               | optional    | service-base        | all                                                                       | dev, staging, prod |
| `DB_INSTANCES`                        | optional    | service-base        | all                                                                       | dev, staging, prod |
| `DB_PASSWORD`                         | optional    | schema default      | -                                                                         | -                  |
| `DB_POOL_MAX`                         | optional    | service-base        | all                                                                       | dev, staging, prod |
| `DB_READER_USER`                      | optional    | service-base        | api, one-off, worker-finance-projections, worker-projections, worker-runs | dev, staging, prod |
| `DB_SSL`                              | optional    | service-base        | all                                                                       | dev, staging, prod |
| `DB_STATEMENT_TIMEOUT_MS`             | optional    | service-base        | all                                                                       | dev, staging, prod |
| `DB_USER`                             | required    | service-base        | all                                                                       | dev, staging, prod |
| `DEPLOY_ENVIRONMENT`                  | optional    | service-base        | all                                                                       | dev, staging, prod |
| `INTERNAL_API_AUTH`                   | optional    | service-base        | all                                                                       | dev, staging, prod |
| `INTERNAL_API_BASE_URLS`              | optional    | service-base        | all                                                                       | dev, staging, prod |
| `INTERNAL_API_CALLERS`                | optional    | service-base        | all                                                                       | dev, staging, prod |
| `INTERNAL_API_FUNCTIONS`              | optional    | service-base        | all                                                                       | dev, staging, prod |
| `INTERNAL_API_ROLE_PREFIX`            | optional    | service-base        | all                                                                       | dev, staging, prod |
| `INTERNAL_API_SHARED_SECRET`          | optional    | schema default      | -                                                                         | -                  |
| `INTERNAL_API_SHARED_SECRET_PREVIOUS` | optional    | schema default      | -                                                                         | -                  |
| `INTERNAL_API_SIGNER`                 | optional    | service-base        | all                                                                       | dev, staging, prod |
| `INTERNAL_API_SIGV4_SERVICE`          | optional    | service-base        | all                                                                       | dev, staging, prod |
| `LATTICE_PORT`                        | -           | service             | api                                                                       | dev, staging, prod |
| `LOG_DEBUG_CONTEXTS`                  | optional    | schema default      | -                                                                         | -                  |
| `LOG_LEVEL`                           | optional    | schema default      | -                                                                         | -                  |
| `LOG_SAMPLE_RATE`                     | optional    | schema default      | -                                                                         | -                  |
| `MESSAGING_NAME_PREFIX`               | required    | service-base        | all                                                                       | dev, staging, prod |
| `MIGRATE_SHARD_INSTANCES`             | optional    | service-base        | migrate                                                                   | dev, staging, prod |
| `NODE_ENV`                            | optional    | service             | api, worker-finance-projections, worker-projections, worker-runs          | dev, staging, prod |
| `NODE_EXTRA_CA_CERTS`                 | -           | service-base        | all                                                                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | -           | service-base        | all                                                                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_HEADERS`          | -           | service-base secret | all                                                                       | dev, staging, prod |
| `OTEL_METRIC_EXPORT_INTERVAL`         | optional    | schema default      | -                                                                         | -                  |
| `OTEL_RESOURCE_ATTRIBUTES`            | -           | service             | api, worker-finance-projections, worker-projections, worker-runs          | dev, staging, prod |
| `OTEL_SDK_DISABLED`                   | optional    | schema default      | -                                                                         | -                  |
| `OTEL_SERVICE_NAME`                   | -           | service             | api, worker-finance-projections, worker-projections, worker-runs          | dev, staging, prod |
| `OTEL_TRACES_SAMPLER`                 | -           | service-base        | all                                                                       | dev, staging, prod |
| `OTEL_TRACES_SAMPLER_ARG`             | optional    | service-base        | all                                                                       | dev, staging, prod |
| `PROBLEM_TYPE_BASE_URL`               | optional    | schema default      | -                                                                         | -                  |
| `QUEUE_URL`                           | -           | service-base        | worker-finance-projections, worker-projections, worker-runs               | dev, staging, prod |
| `REGIONS`                             | optional    | service-base        | all                                                                       | dev, staging, prod |
| `REPORTS_ERASURE_GRACE_DAYS`          | optional    | schema default      | -                                                                         | -                  |
| `REPORTS_MAX_RESULT_BYTES`            | optional    | service-base        | all                                                                       | dev, staging, prod |
| `REPORTS_RESULT_STORE`                | optional    | service-base        | all                                                                       | dev, staging, prod |
| `REPORTS_RESULT_TTL_DAYS`             | optional    | service-base        | all                                                                       | dev, staging, prod |
| `SERVICE_NAME`                        | required    | service-base        | all                                                                       | dev, staging, prod |
| `SERVICE_REGION`                      | optional    | service-base        | all                                                                       | dev, staging, prod |
| `SERVICE_VERSION`                     | optional    | schema default      | -                                                                         | -                  |
| `SESSION_IDLE_TTL`                    | optional    | schema default      | -                                                                         | -                  |
| `TENANT_MOVE_MAX_WAIT_MS`             | optional    | schema default      | -                                                                         | -                  |
| `TENANT_MOVE_STRATEGY`                | -           | service-base        | all                                                                       | dev, staging, prod |
| `TENANT_WRITE_GATE`                   | optional    | schema default      | -                                                                         | -                  |
| `VALKEY_AUTH`                         | optional    | service-base        | all                                                                       | dev, staging, prod |
| `VALKEY_CACHE_NAME`                   | optional    | service-base        | all                                                                       | dev, staging, prod |
| `VALKEY_CLUSTER`                      | optional    | service-base        | all                                                                       | dev, staging, prod |
| `VALKEY_HOST`                         | optional    | service-base        | all                                                                       | dev, staging, prod |
| `VALKEY_KEY_PREFIX`                   | optional    | service-base        | all                                                                       | dev, staging, prod |
| `VALKEY_PORT`                         | optional    | service-base        | all                                                                       | dev, staging, prod |
| `VALKEY_TLS`                          | optional    | service-base        | all                                                                       | dev, staging, prod |
| `VALKEY_URL`                          | optional    | schema default      | -                                                                         | -                  |
| `VALKEY_USER`                         | optional    | service-base        | all                                                                       | dev, staging, prod |
| `WEB_ORIGINS`                         | optional    | service-base        | all                                                                       | dev, staging, prod |

## sagas

| Variable                              | Requirement | Source              | Components                | Environments       |
| ------------------------------------- | ----------- | ------------------- | ------------------------- | ------------------ |
| `ALARM_METRICS_ENABLED`               | optional    | service-base        | all                       | dev, staging, prod |
| `AUTH_ISSUER`                         | required    | service-base        | all                       | dev, staging, prod |
| `AUTH_JWKS_URL`                       | optional    | service-base        | all                       | dev, staging, prod |
| `AWS_ACCOUNT_ID`                      | required    | service-base        | all                       | dev, staging, prod |
| `AWS_ENDPOINT_URL`                    | optional    | schema default      | -                         | -                  |
| `AWS_REGION`                          | required    | service-base        | all                       | dev, staging, prod |
| `DB_AUTH`                             | optional    | service-base        | all                       | dev, staging, prod |
| `DB_CATALOG_INSTANCE`                 | optional    | service-base        | all                       | dev, staging, prod |
| `DB_CATALOG_NAME`                     | required    | service-base        | all                       | dev, staging, prod |
| `DB_CONNECT_TIMEOUT_MS`               | optional    | service-base        | all                       | dev, staging, prod |
| `DB_INSTANCES`                        | optional    | service-base        | all                       | dev, staging, prod |
| `DB_PASSWORD`                         | optional    | schema default      | -                         | -                  |
| `DB_POOL_MAX`                         | optional    | service-base        | all                       | dev, staging, prod |
| `DB_READER_USER`                      | optional    | service-base        | api, one-off, worker-jobs | dev, staging, prod |
| `DB_SSL`                              | optional    | service-base        | all                       | dev, staging, prod |
| `DB_STATEMENT_TIMEOUT_MS`             | optional    | service-base        | all                       | dev, staging, prod |
| `DB_USER`                             | required    | service-base        | all                       | dev, staging, prod |
| `DEPLOY_ENVIRONMENT`                  | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_AUTH`                   | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_BASE_URLS`              | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_CALLERS`                | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_FUNCTIONS`              | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_ROLE_PREFIX`            | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_SHARED_SECRET`          | optional    | schema default      | -                         | -                  |
| `INTERNAL_API_SHARED_SECRET_PREVIOUS` | optional    | schema default      | -                         | -                  |
| `INTERNAL_API_SIGNER`                 | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_SIGV4_SERVICE`          | optional    | service-base        | all                       | dev, staging, prod |
| `LATTICE_PORT`                        | -           | service             | api                       | dev, staging, prod |
| `LOG_DEBUG_CONTEXTS`                  | optional    | schema default      | -                         | -                  |
| `LOG_LEVEL`                           | optional    | schema default      | -                         | -                  |
| `LOG_SAMPLE_RATE`                     | optional    | schema default      | -                         | -                  |
| `MESSAGING_NAME_PREFIX`               | required    | service-base        | all                       | dev, staging, prod |
| `MIGRATE_SHARD_INSTANCES`             | optional    | service-base        | migrate                   | dev, staging, prod |
| `NODE_ENV`                            | optional    | service             | api, worker-jobs          | dev, staging, prod |
| `NODE_EXTRA_CA_CERTS`                 | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_HEADERS`          | -           | service-base secret | all                       | dev, staging, prod |
| `OTEL_METRIC_EXPORT_INTERVAL`         | optional    | schema default      | -                         | -                  |
| `OTEL_RESOURCE_ATTRIBUTES`            | -           | service             | api, worker-jobs          | dev, staging, prod |
| `OTEL_SDK_DISABLED`                   | optional    | schema default      | -                         | -                  |
| `OTEL_SERVICE_NAME`                   | -           | service             | api, worker-jobs          | dev, staging, prod |
| `OTEL_TRACES_SAMPLER`                 | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_TRACES_SAMPLER_ARG`             | optional    | service-base        | all                       | dev, staging, prod |
| `PROBLEM_TYPE_BASE_URL`               | optional    | schema default      | -                         | -                  |
| `REGIONS`                             | optional    | service-base        | all                       | dev, staging, prod |
| `SERVICE_NAME`                        | required    | service-base        | all                       | dev, staging, prod |
| `SERVICE_REGION`                      | optional    | service-base        | all                       | dev, staging, prod |
| `SERVICE_VERSION`                     | optional    | schema default      | -                         | -                  |
| `SESSION_IDLE_TTL`                    | optional    | schema default      | -                         | -                  |
| `TENANT_MOVE_MAX_WAIT_MS`             | optional    | schema default      | -                         | -                  |
| `TENANT_MOVE_STRATEGY`                | -           | service-base        | all                       | dev, staging, prod |
| `TENANT_WRITE_GATE`                   | optional    | schema default      | -                         | -                  |
| `VALKEY_AUTH`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_CACHE_NAME`                   | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_CLUSTER`                      | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_HOST`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_KEY_PREFIX`                   | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_PORT`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_TLS`                          | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_URL`                          | optional    | schema default      | -                         | -                  |
| `VALKEY_USER`                         | optional    | service-base        | all                       | dev, staging, prod |
| `WEB_ORIGINS`                         | optional    | service-base        | all                       | dev, staging, prod |

## tasks

| Variable                              | Requirement | Source              | Components                | Environments       |
| ------------------------------------- | ----------- | ------------------- | ------------------------- | ------------------ |
| `ALARM_METRICS_ENABLED`               | optional    | service-base        | all                       | dev, staging, prod |
| `AUTH_ISSUER`                         | required    | service-base        | all                       | dev, staging, prod |
| `AUTH_JWKS_URL`                       | optional    | service-base        | all                       | dev, staging, prod |
| `AWS_ACCOUNT_ID`                      | required    | service-base        | all                       | dev, staging, prod |
| `AWS_ENDPOINT_URL`                    | optional    | schema default      | -                         | -                  |
| `AWS_REGION`                          | required    | Lambda runtime      | api                       | dev                |
| `AWS_REGION`                          | required    | service-base        | all                       | dev, staging, prod |
| `DB_AUTH`                             | optional    | service-base        | all                       | dev, staging, prod |
| `DB_CATALOG_INSTANCE`                 | optional    | service-base        | all                       | dev, staging, prod |
| `DB_CATALOG_NAME`                     | required    | service-base        | all                       | dev, staging, prod |
| `DB_CONNECT_TIMEOUT_MS`               | optional    | service-base        | all                       | dev, staging, prod |
| `DB_INSTANCES`                        | optional    | service-base        | all                       | dev, staging, prod |
| `DB_PASSWORD`                         | optional    | schema default      | -                         | -                  |
| `DB_POOL_MAX`                         | optional    | service-base        | all                       | dev, staging, prod |
| `DB_READER_USER`                      | optional    | service-base        | api, one-off, worker-jobs | dev, staging, prod |
| `DB_SSL`                              | optional    | service-base        | all                       | dev, staging, prod |
| `DB_STATEMENT_TIMEOUT_MS`             | optional    | service-base        | all                       | dev, staging, prod |
| `DB_USER`                             | required    | service-base        | all                       | dev, staging, prod |
| `DEPLOY_ENVIRONMENT`                  | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_AUTH`                   | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_BASE_URLS`              | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_CALLERS`                | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_FUNCTIONS`              | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_ROLE_PREFIX`            | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_SHARED_SECRET`          | optional    | schema default      | -                         | -                  |
| `INTERNAL_API_SHARED_SECRET_PREVIOUS` | optional    | schema default      | -                         | -                  |
| `INTERNAL_API_SIGNER`                 | optional    | service-base        | all                       | dev, staging, prod |
| `INTERNAL_API_SIGV4_SERVICE`          | optional    | service-base        | all                       | dev, staging, prod |
| `LATTICE_PORT`                        | -           | service             | api                       | staging, prod      |
| `LOG_DEBUG_CONTEXTS`                  | optional    | schema default      | -                         | -                  |
| `LOG_LEVEL`                           | optional    | service             | api                       | dev                |
| `LOG_SAMPLE_RATE`                     | optional    | schema default      | -                         | -                  |
| `MESSAGING_NAME_PREFIX`               | required    | service-base        | all                       | dev, staging, prod |
| `MIGRATE_SHARD_INSTANCES`             | optional    | service-base        | migrate                   | dev, staging, prod |
| `NODE_ENV`                            | optional    | service             | api, worker-jobs          | dev, staging, prod |
| `NODE_EXTRA_CA_CERTS`                 | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_EXPORTER_OTLP_HEADERS`          | -           | service-base secret | all                       | dev, staging, prod |
| `OTEL_METRIC_EXPORT_INTERVAL`         | optional    | schema default      | -                         | -                  |
| `OTEL_RESOURCE_ATTRIBUTES`            | -           | service             | api, worker-jobs          | dev, staging, prod |
| `OTEL_SDK_DISABLED`                   | optional    | schema default      | -                         | -                  |
| `OTEL_SERVICE_NAME`                   | -           | service             | api, worker-jobs          | dev, staging, prod |
| `OTEL_TRACES_SAMPLER`                 | -           | service-base        | all                       | dev, staging, prod |
| `OTEL_TRACES_SAMPLER_ARG`             | optional    | service-base        | all                       | dev, staging, prod |
| `PROBLEM_TYPE_BASE_URL`               | optional    | schema default      | -                         | -                  |
| `REGIONS`                             | optional    | service-base        | all                       | dev, staging, prod |
| `SEARCH_LANGUAGE`                     | -           | service-base        | all                       | dev, staging, prod |
| `SEARCH_MODE`                         | -           | service-base        | all                       | dev, staging, prod |
| `SECRETS_MAP`                         | -           | service-base        | api                       | dev                |
| `SERVICE_NAME`                        | required    | service-base        | all                       | dev, staging, prod |
| `SERVICE_REGION`                      | optional    | service-base        | all                       | dev, staging, prod |
| `SERVICE_VERSION`                     | optional    | schema default      | -                         | -                  |
| `SESSION_IDLE_TTL`                    | optional    | schema default      | -                         | -                  |
| `TASKS_DELETED_RETENTION_DAYS`        | optional    | service-base        | all                       | dev, staging, prod |
| `TASKS_ERASURE_GRACE_DAYS`            | optional    | schema default      | -                         | -                  |
| `TENANT_MOVE_MAX_WAIT_MS`             | optional    | schema default      | -                         | -                  |
| `TENANT_MOVE_STRATEGY`                | -           | service-base        | all                       | dev, staging, prod |
| `TENANT_WRITE_GATE`                   | optional    | schema default      | -                         | -                  |
| `VALKEY_AUTH`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_CACHE_NAME`                   | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_CLUSTER`                      | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_HOST`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_KEY_PREFIX`                   | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_PORT`                         | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_TLS`                          | optional    | service-base        | all                       | dev, staging, prod |
| `VALKEY_URL`                          | optional    | schema default      | -                         | -                  |
| `VALKEY_USER`                         | optional    | service-base        | all                       | dev, staging, prod |
| `WEB_ORIGINS`                         | optional    | service-base        | all                       | dev, staging, prod |
