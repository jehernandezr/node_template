# Terraform infrastructure

AWS infrastructure for the platform, organized in modules, stacks with their own state and per-environment values. The decision is in [ADR 0020](../../../docs/adr/0020-terraform-stacks-and-runtime-per-service.md).

## Structure

```
backend/infra/
├── terraform/
│   ├── modules/             Reusable pieces, without backend or provider (CMKs come from kms-key)
│   ├── stacks/              Roots with their own state
│   │   ├── global/          One per account: GitHub OIDC, ECR, artifacts bucket, hosted zone and CloudFront certificate
│   │   ├── network/         VPC, subnets, NAT, endpoints and flow logs (ADR 0016)
│   │   ├── platform/        Alarms and budget, ECS, OpenObserve, HTTP API, ALB, VPC Lattice, files, SES, the deploy smoke test inbox and the compute logs CMK
│   │   ├── data/            RDS with per-service catalog and shard databases, RDS Proxy, replicas and Valkey
│   │   ├── messaging/       Topics, queues and DLQs from topology.json and the SES events queue
│   │   ├── edge/            CloudFront with WAF and DNS
│   │   ├── service-base/    What one microservice needs before it runs: roles, logs, security groups, one-off tasks
│   │   └── service/         The runtime of one microservice: instantiated once per service, after its service-base
│   ├── environments/        <environment>/common.tfvars and <environment>/<stack>/{backend.tfvars,terraform.tfvars}
│   │   └── <environment>/services/<service>/   Values of each service stack, with base/ for its service-base
│   ├── examples/            A minimal usage of each module, validated in CI
│   ├── topology.json        Topology exported by contracts-export (build-topology.ts)
│   ├── listener-priorities.json  Fixed ALB listener priority of each service
│   ├── .terraform-version   Terraform version used in CI
│   ├── .tflint-version      tflint version used in CI
│   └── .tflint.hcl          tflint rules (includes the AWS ruleset)
├── scripts/                 bootstrap-account.sh, deploy-aws.sh, local.sh, tf-validate.ts, config-coverage-cli.ts, check_vendor.py and fetch-rds-ca-bundle.sh
├── rehearsal/               What rehearses a deploy without AWS: artifact smoke, local smoke, emulator, simulated deploy, staging rehearsal
└── local/                   PostgreSQL init.sql, LocalStack, the OpenTelemetry Collector and the local smoke stack
```

Each stack has:

- `config.tf`: versions, provider and an empty `backend "s3" {}`. The bucket and key come from `backend.tfvars`.
- `variables_common.tf`: `region`, `environment`, `name_prefix`, `domain`, `aws_endpoint_url` and tags. It is identical in every stack; `tf-validate.ts` fails if it differs.
- `remote_state.tf`: reads the previous stacks from `<region>/<stack>/terraform.tfstate`. `global` reads none.
- `tests/`: `terraform test` tests with mocked providers, without AWS.
- `tests/environment/`: one plan with the real values of an environment and mocked providers. `tf-validate.ts` runs it for every stack of every environment, passing `common.tfvars` and the stack's `terraform.tfvars`, so a contradiction between tfvars, a variable validation or a precondition fails in CI before any deploy. For the service stacks it mocks the remote states with `EnvironmentMocks` (`scripts/environment-mocks.ts`), built from the same environment's tfvars and `topology.json`, so a service that needs what its environment's `platform` does not create (a real-time ALB without compute, SES without `ses_domain`) fails too. A run listed in `KnownGaps` (`scripts/known-gaps.ts`) must fail with exactly its listed errors until the cycle named there removes the contradiction.

## Stacks and order

| Order | Stack          | Reads                                      | Environments              |
| ----- | -------------- | ------------------------------------------ | ------------------------- |
| 0     | `global`       |                                            | dev, staging, prod        |
| 1     | `network`      |                                            | dev, staging, prod        |
| 2     | `platform`     | network                                    | local, dev, staging, prod |
| 3     | `data`         | network, platform                          | dev, staging, prod        |
| 4     | `messaging`    | platform                                   | local, dev, staging, prod |
| 5     | `edge`         | platform                                   | dev, staging, prod        |
| 6     | `service-base` | network, platform, data, messaging         | dev, staging, prod        |
| 7     | `service`      | network, platform, messaging, service-base | dev, staging, prod        |

`environments/<environment>/common.tfvars` sets `environment`, `name_prefix`, `domain`, `main_region`, `regions` and `web_origins` once for every stack of the environment ([ADR 0042](../../../docs/adr/0042-region-and-catalog-model.md)). `deploy-aws.sh` and `local.sh` pass it before the stack's `terraform.tfvars`, which never repeats those keys (a script test checks it).

`regions` maps each region code to its AWS region, public API URL and token issuer, and `main_region` (`us` by default) names the main one. F12 deploys one region, `us` on `us-east-1`; change both before the first apply if needed. The `service-base` stack of a region serves the code whose `aws_region` is the stack's `region` and refuses a region that matches none.

Each region has its own states with the same code: the region is part of the key. `global` is the exception: one per account, with state key `global/terraform.tfstate`, applied first and by hand on a new account ([first deploy](../../../docs/runbooks/first-deploy.md)). `deploy-aws.sh plan global` and `apply global` run it; `all` leaves it out.

## Global stack

What is unique per account ([ADR 0042](../../../docs/adr/0042-region-and-catalog-model.md), [ADR 0043](../../../docs/adr/0043-deploy-migrations-and-rollback.md)):

- The GitHub OIDC provider and the roles of `modules/oidc-github`: deploy, read-only plan, in `dev` the read-only PR plan role, publish (mobile builds) and web, all under one permission boundary. `realtime_services` lists the services whose `service` state the PR plan role may not read; a test keeps it equal to the services with a `realtime` block. Because the boundary denies changing a role's trust, a change to these roles is applied from an admin session. `oidc_existing_provider_arn` reuses a provider the account already has.
- One ECR repository `<name_prefix>/<service>` per entry of `services`, which lists the directories under `environments/<env>/services`. Tags are immutable; untagged images expire after 7 days and only the last 50 `sha-*` images are kept.
- The `<name_prefix>-artifacts` bucket for the Lambda packages (`lambda/<service>/<commit>.zip`) and the mobile builds: versioned, encrypted with its CMK, private and TLS-only.
- In `dev`, `promotion_account_ids` (`staging` and `prod` account ids) gives the deploy role `<project>-<env>-github-deploy` of each one a repository policy to pull the images, and a bucket and key policy to read `lambda/*`. Add an account only after its `global` stack exists.
- The public hosted zone: `dev` and `staging` create `<env>.<domain>` and output its name servers for the delegation from the apex zone; `prod` reads the apex zone `<domain>`, which lives in its account.
- The CloudFront certificate in `us-east-1` for `api.<zone>` and `app.<zone>`, validated by DNS in that zone.

The state bucket itself comes before Terraform: `backend/infra/scripts/bootstrap-account.sh <env>` creates the bucket of `environments/<env>/global/backend.tfvars`, versioned, encrypted with KMS and TLS-only, and can run again without changes. Every stack uses S3 native locking (`use_lockfile`).

## Services

A service is two stacks, each with its own state ([ADR 0043](../../../docs/adr/0043-deploy-migrations-and-rollback.md)):

- `service-base` owns what must exist before the service runs: the role, log group and security group of each component (`modules/component-base`) and of the `migrate` and one-off tasks, the service's secrets, the environment they share (the adapter contract, `DB_*`, `VALKEY_*`, `WEB_ORIGINS` and `environment_variables`) and the `rds-db:connect` permission of each component's database role. It outputs them, with `migrate_task`, `one_off_task` and, for identity, `signing_keys_task` (cluster, subnets, security groups, roles, log group, size, environment and secrets), from which the pipeline registers and runs `migrate`, `seed` and, for identity, `signing-keys` with the new image. Each has its own task role: `migrate` connects as `<service>_owner` and nothing else does ([ADR 0041](../../../docs/adr/0041-secrets-and-database-credentials.md)). Values in `environments/<environment>/services/<service>/base/`, state `<region>/services/<service>/base/terraform.tfstate`.
- `service` owns the runtime: task definitions, ECS services, Lambda functions, target groups, listener rules and routes. It reads `service-base` through remote state, so each component runs with the role, log group and security group made for it and with the same environment as the one-off task (`migrate` only changes `DB_USER`). Values in `environments/<environment>/services/<service>/`, state `<region>/services/<service>/terraform.tfstate`.

`deploy-environment.sh` applies `service-base`, runs the migration as a one-off task and then plans and applies `service`; `deploy-aws.sh plan|apply service-base <service>` and `plan|apply service <service>` run each one. `service-base` also builds the internal API variables of [ADR 0040](../../../docs/adr/0040-internal-routing-and-authentication.md): `INTERNAL_API_BASE_URLS` with the VPC Lattice URL (`internal_service_urls` of `platform`) of each callee the service lists in `topology.json`, `INTERNAL_API_CALLERS` with the services that list it, and `INTERNAL_API_AUTH=iam`, `INTERNAL_API_SIGNER=sigv4` and `INTERNAL_API_SIGV4_SERVICE=vpc-lattice-svcs`, so no deployed service needs `INTERNAL_API_SHARED_SECRET`.

To add a service, copy `stacks/service-base/example.tfvars` to `environments/<environment>/services/<service>/base/terraform.tfvars` and `stacks/service/example.tfvars` to `environments/<environment>/services/<service>/terraform.tfvars`, each with a `backend.tfvars` next to it with its key. The folder is the kebab-case name of the service and `service_name`, the state keys and the data stack keys are its snake_case name ([ADR 0048](../../../docs/adr/0048-service-name-forms.md)): `order-history` holds `service_name = "order_history"`. `pnpm nx run generators:service -- --name=<service>` writes the `dev` values this way. Every folder under `services/` is a service the pipeline deploys, in folder order, and must hold the four files: the `service-folders` test rejects a half-created one, and `tf-validate.ts` reports each missing file. Also:

- Add it to `db_services` and `valkey_services` in the `terraform.tfvars` of the `data` stack, and give it a listener priority in `listener-priorities.json`, all under its snake_case name; add its folder name to `services` in the `global` stack for its ECR repository.
- Declare its topics and queues in the topology. The publish, send and consume permissions come from `producers` and `consumer` in `topology.json`; they are not repeated in the `tfvars`.

Parts of a service. `service-base` declares each one with its runtime, queue and permissions; `service` sizes and routes it under the same key, and rejects a key that `service-base` does not define:

- `api`: `runtime = "lambda"` (a function with `lambda.ts` behind API Gateway HTTP) or `"fargate"` (a container with `main.ts` behind the internal ALB, which `platform` always creates, through the VPC link). Both enter through the shared HTTP API, behind CloudFront and its WAF. Each prefix in `route_prefixes` creates `ANY <prefix>` and `ANY <prefix>/{proxy+}`; `/`, a prefix under `/internal` and a wildcard that could reach it are rejected, because the internal API is never public ([ADR 0040](../../../docs/adr/0040-internal-routing-and-authentication.md)). All APIs run on Fargate except `tasks` in `dev`, which runs on Lambda so both runtimes stay in acceptance ([ADR 0039](../../../docs/adr/0039-runtime-matrix-per-service.md)).
- Internal API: an `api` also joins the VPC Lattice service `platform` creates for it (`services` in the `platform` tfvars, one per service folder): a listener rule forwards `/internal/calls/*` to an `IP` target group where ECS registers the Fargate tasks on their Lattice target port (`api.lattice_port`, 3001 by default, which the container reads as `LATTICE_PORT` and which must differ from `container_port`) with the `ecs_infrastructure_role` of `platform`, or a `LAMBDA` target group with event structure version 2.0. The API security group admits the Lattice target port from the `com.amazonaws.<region>.vpc-lattice` managed prefix list only; only that port trusts the `x-amzn-lattice-identity` header (ADR 0040). The Lattice auth policy admits `vpc-lattice-svcs:Invoke` from the roles `<name_prefix>-<caller>-*` of the services whose `callees` in `topology.json` name this one, so a callee can be applied before its callers. LocalStack has no Lattice: the local environment and the smoke compose keep HMAC.
- `realtime`: Socket.IO and SSE, always on Fargate behind the real-time ALB of `platform`, which only CloudFront reaches ([ADR 0045](../../../docs/adr/0045-edge-domains-and-real-time.md)). Its listener rule also requires `X-Origin-Verify`, with the current value of the `platform` secret and, during a rotation, the previous one. It needs `path_patterns`, which follow the same rule (no `/`, `/*`, `*…` or `/in*`); `host_headers` only narrow them, because a rule with a host alone would route `/internal` of that host.
- `workers`: Fargate with `worker.ts`, always at least one task, because the worker runs the outbox relay, the jobs and saga recovery. A worker with `queue` consumes only that queue and scales on its depth; a worker without `queue` consumes nothing and runs one task, for a service whose contract has no queues (`tasks`).
- `consumers`: Lambdas that consume a queue with `lambda.consumer`, with partial batch failures. Each gets the `QUEUE_URL` of its queue, and no worker polls that queue: `service-base` and the `service` stack reject a queue that a worker and a consumer share ([ADR 0039](../../../docs/adr/0039-runtime-matrix-per-service.md)).

Changing the parts of a service. A part's security group keeps its name and description whatever its runtime, so a runtime switch (an API between Lambda and Fargate) only swaps its roles and log group, and the usual order applies: `service-base`, then `service`. Removing a part goes the other way, because its security group cannot be deleted while its tasks or functions still use it: remove it from `services/<service>/terraform.tfvars` and apply `service` (`ENV=<environment> deploy-aws.sh plan service <service>`, then `apply`, with the service's `TF_VAR_image` and `TF_VAR_lambda_package`), then remove it from `base/terraform.tfvars` and apply `service-base`. `service-base` reads the components the applied `service` stack runs (its `components` output) and fails its plan while it would drop one of them. The read fails closed: the `service` state must name this service (its `service_name` output), and once `service-base` has found that state it records it (its `service_applied` output), so a later plan that no longer finds the state at `<region>/services/<service_name>/terraform.tfstate` fails instead of reading an empty list. Moving a consumer from a worker to a Lambda ([ADR 0039](../../../docs/adr/0039-runtime-matrix-per-service.md)) is a removal followed by an addition: stop the worker, swap the part in `service-base`, then run the consumer; the queue keeps the messages in between.

Listener priorities come from `listener-priorities.json`: one fixed entry per service, the same in every environment, used for its API rule on the internal ALB and its realtime rule on the real-time ALB. A new service takes a value above every existing one, so adding it moves no existing rule (AWS rejects two rules with the same priority on a listener). The service stack test rejects duplicates and `environment-values.test.ts` requires an entry for every service folder.

Target groups are named with a prefix of up to 6 characters and a suffix that AWS makes unique, and are created before the old one is destroyed, so the API and realtime of one service never collide on the 32-character limit.

Permissions per part (least privilege, set in `service-base`): the API, the workers and the consumers publish and send according to `producers` in the topology; realtime only if `realtime.publish = true`; the `migrate` and one-off tasks reach the database and Valkey and publish nothing. Each worker consumes only its queue and each consumer only its own (granted with its event source mapping by the `service-lambda` module); the API and realtime do not consume. `files_access` and `ses_send` are requested per part (`api.files_access`, `workers.<x>.ses_send`...). `database_access` applies to the whole service, as does `task_policies`. Valkey is not optional: every service gets its Valkey user, and `service-base` refuses a service that is missing from `valkey_services` of the data stack, because a deployed service does not start without Valkey ([ADR 0044](../../../docs/adr/0044-valkey-failure-policy.md)).

Environment variables: `service-base` builds them; they are the contract with the `@platform/*` configuration schemas, and `backend/.env.example` uses the same names. `stacks/service-base/tests/service-base.tftest.hcl` pins the exact list, so a change on one side breaks the test. Its `DB_*` keys must equal the IAM keys of `databaseConfigSchema`, which `nx run contracts-export:export` writes to `database-config.json`. `config-coverage-cli.ts` plans both service stacks of every service and environment and fails when a component starts without a variable its configuration schema requires; the required ones come from `config-requirements.json`, which `nx run contracts-export:export` writes from each service's schema and the sections every deployed service validates. It also keeps [`docs/runbooks/configuration.md`](../../../docs/runbooks/configuration.md) in step: each variable, its source and the environments where it is set. After changing a tfvars file or a schema, run `node backend/infra/scripts/config-coverage-cli.ts --write`.

| Variable                                                                        | When                     | Content                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SERVICE_NAME`, `DEPLOY_ENVIRONMENT`, `MESSAGING_NAME_PREFIX`, `AWS_ACCOUNT_ID` | always                   | Service, environment, topic and queue prefix, and account (to build ARNs without STS).                                                                                                                                                                    |
| `AWS_REGION`                                                                    | Fargate                  | Region. In Lambda the runtime sets it.                                                                                                                                                                                                                    |
| `REGIONS`, `SERVICE_REGION`, `AUTH_ISSUER`                                      | always                   | JSON of `regions` from `common.tfvars` (`code`, `apiBaseUrl`, `issuer`), the code of the stack's region and that region's issuer.                                                                                                                         |
| `IDENTITY_REGION`, `IDENTITY_ISSUER`                                            | identity                 | The code and the issuer of the stack's region, equal to `SERVICE_REGION` and `AUTH_ISSUER`.                                                                                                                                                               |
| `TENANT_MOVE_STRATEGY`                                                          | `database_access`        | `batch`. `TENANT_MOVE_TARGETS` stays unset (a validation rejects it), so each shard's group follows the naming convention of ADR 0032.                                                                                                                    |
| `DB_AUTH`, `DB_USER`, `DB_READER_USER`, `DB_SSL`                                | `database_access`        | `iam`: the pool signs an IAM token per connection. `<service>_app` writes through RDS Proxy (the `migrate` task uses `<service>_owner`) and `<service>_reader` reads the replicas, over TLS. No database secret reaches the service.                      |
| `DB_INSTANCES`, `DB_CATALOG_INSTANCE`, `DB_CATALOG_NAME`                        | `database_access`        | JSON with the `main` instance (RDS Proxy as the primary, the replicas), `main`, and `<service>_catalog`. The shards are listed in the catalog.                                                                                                            |
| `DB_POOL_MAX`, `DB_STATEMENT_TIMEOUT_MS`, `DB_CONNECT_TIMEOUT_MS`               | `database_access`        | `database_pool_max`, `database_statement_timeout_ms` and `database_connect_timeout_ms`. Transactions pin their proxy connection, so pools are sized for pinned connections. A shard that does not answer fails its connection within the connect timeout. |
| `VALKEY_HOST`, `VALKEY_PORT`, `VALKEY_CLUSTER`, `VALKEY_TLS`, `VALKEY_USER`     | always                   | Serverless endpoint, the cluster client (`true`), TLS (`true`) and the service's IAM user.                                                                                                                                                                |
| `VALKEY_AUTH`, `VALKEY_CACHE_NAME`                                              | always                   | `iam-serverless`: the client signs an IAM token (SigV4, 15 minutes) for the `VALKEY_CACHE_NAME` cache.                                                                                                                                                    |
| `VALKEY_KEY_PREFIX`                                                             | always                   | Service name. The adapters write `<prefix>:...` in keys and channels, the only thing the ACL allows.                                                                                                                                                      |
| `FILES_BUCKET`                                                                  | `files_access` of a part | Files bucket.                                                                                                                                                                                                                                             |
| `QUEUE_URL`                                                                     | workers                  | URL of its queue. The worker polls only that contract queue; without it, every queue of the contract.                                                                                                                                                     |
| `WEB_ORIGINS`                                                                   | always                   | `web_origins` of `common.tfvars`, comma-separated: the origins of the web app that CORS and the `Origin` policy accept. Each one is an origin with `https` and no path outside `local`, and the services validate it again at startup.                    |
| `SECRETS_MAP`                                                                   | Lambda with secrets      | JSON from variable name to secret ARN, the same as the Fargate `secrets`. `LambdaBootstrap` reads them before validating the configuration, once per execution environment.                                                                               |

`environment_variables` adds custom variables, without being able to replace the ones in the table.

Secrets ([ADR 0041](../../../docs/adr/0041-secrets-and-database-credentials.md)): `service-base` creates each variable of `generated_secrets` as a Secrets Manager secret of the service, encrypted with the service's own CMK, from an `ephemeral "random_password"` written once through `secret_string_wo`, so no value reaches the plan or the state. X-Origin-Verify is the exception: a CloudFront origin header takes no ephemeral value, so it reaches the `edge` state and the `service` state of a service with real time (see [Data](#data)), and the preview artifact keeps only the changed addresses and actions of each plan. Identity also gets an empty `IDENTITY_SIGNING_KEYS` container, which its `signing-keys` task fills before the first `service` apply (`signing_keys_task` carries only the region and the container ARN, because ECS does not start a task whose secret has no value). Fargate components get every secret through `valueFrom` and functions through `SECRETS_MAP`. `secrets` stays for a secret created outside the stack and cannot repeat a name the stack creates. Rotations follow [secret-rotation.md](../../../docs/runbooks/secret-rotation.md) and [identity-key-rotation.md](../../../docs/runbooks/identity-key-rotation.md). The pipeline passes the artifacts with `TF_VAR_image` and `TF_VAR_lambda_package`. Lambdas use the runtime of the major version in `.nvmrc` (`nodejs24.x`); `service-lambda` rejects any other in the plan.

## Data

- One RDS PostgreSQL 17 instance per region. For each service in `db_services`, the bootstrap (a Lambda in the VPC) creates three roles ([ADR 0041](../../../docs/adr/0041-secrets-and-database-credentials.md)): `<service>_owner`, which owns its catalog `<service>_catalog` and one database per shard (`<service>_shard_<n>`) and runs the migrations; `<service>_app`, with `SELECT`, `INSERT`, `UPDATE` and `DELETE` on what the owner creates and no DDL, so RLS always applies; and `<service>_reader`, with `SELECT` and `rds_iam`. Every database has the `vector` extension, same as `backend/infra/local/postgres/init.sql` ([ADR 0042](../../../docs/adr/0042-region-and-catalog-model.md)). A service's catalog holds its shard directory, shard map, catalog idempotency keys and its own catalog tables; identity's also holds the global indexes and `tenant_moves`, and every catalog holds `saga_directory`. No service reads another service's catalog. Removing a database from the list does not delete it. Every service has the same number of shards: without `TENANT_MOVE_TARGETS`, group `shard_<n>` is `<service>_shard_<n>` in every service ([ADR 0032](../../../docs/adr/0032-tenant-moves-and-regions.md)), and a `db_services` validation enforces it.
- The owner and app passwords are rotated secrets that only RDS Proxy, the rotation and the bootstrap read. Clients reach RDS Proxy with IAM authentication (`iam_auth = "REQUIRED"`), so a rotation never breaks a running service. Reads go directly to the replicas with IAM tokens: outside Aurora, RDS Proxy only supports the writer instance. The replicas have their own security group. `db_connect_arns` gives each role its `rds-db:connect` resources, which `service-base` grants: the app and reader roles to the components and the one-off task, the owner role only to the `migrate` task, which therefore gets the RDS Proxy primary without replicas or a reader role.
- Transactions pin their proxy connection (`set_config` and the fence advisory locks). The `<prefix>-rds-proxy-pinned-connections-high` alarm watches `DatabaseConnectionsCurrentlySessionPinned` (`db_alarm_pinned_connections`).
- The app role owns no table, so partition upkeep goes through the `SECURITY DEFINER` platform functions (`platform_ensure_partitions`, `platform_detach_partitions_before`, `platform_drop_partition`), which run as the owner.
- The bootstrap Lambda loads its dependencies from `vendor/` (Lambda only puts `/var/task` on `sys.path`). The versions are in `requirements.txt`, which OSV-Scanner and Renovate also read. CI runs `backend/infra/scripts/check_vendor.py`, which fails if `vendor/` does not have exactly those versions; a Renovate bump needs `vendor/` regenerated with the command in the header of `requirements.txt`.
- The bootstrap connects as the master user and creates roles with passwords, so it verifies the RDS certificate (chain and name) with `rds-ca-bundle.pem`, the public AWS bundle next to the handler. `backend/infra/scripts/fetch-rds-ca-bundle.sh` downloads it; it is committed to git and renewed when AWS publishes new CAs. Without it, the bootstrap refuses to connect and the `data` apply fails at the invocation.
- Rotation uses the official AWS function with `kmsKeyArn`, to decrypt the secrets encrypted with the CMK.
- PostgreSQL, bootstrap and rotation logs with retention (`log_retention_days`) and CMK.
- Valkey 8 serverless (the Bloom `BF.*` commands arrive in 8.1): one IAM user per service with ACL `on ~<service>:* &<service>:* +@all -@dangerous`. The adapters require the `VALKEY_KEY_PREFIX` prefix and write `<service>:...` in keys and channels. `valkey_acl_overrides` allows a different, reviewed ACL.
- Services only go out over HTTPS. The clients security group (`clients_security_group_id`) opens the exact egress to RDS Proxy, the replicas, Valkey and OpenObserve, and it is the only source those destinations accept.

## Messaging topology

The `messaging` stack reads `topology.json`, which `backend/tools/contracts-export` exports and CI verifies (`contracts-export:check`). Its contract:

- `topics`: `name`, `fifo` and, optionally, `owner` and `producers`.
- `queues`: `name`, `fifo`, `visibilityTimeoutSeconds`, `maxAttempts`, `dlq` (`name`, `maxReceiveCount`, `retentionSeconds`), `subscriptions` (`topic`, `filterTypes`) and, optionally, `consumer` and `producers`.
- `routes`: `type`, `kind` (`event` or `command`), `target` and `targetKind` (`topic` or `queue`).

Subscription filters read the `type` field of the CloudEvents body; an empty list means no filter. Terraform validates that every subscription and every route points to something declared, that `retentionSeconds` does not exceed 14 days and that the final names do not exceed 80 characters.

## Public entry

- `platform` creates the HTTP API with an authorizer that requires `X-Origin-Verify`. The value is generated without going through the `platform` state and is stored in Secrets Manager; `edge` reads it and sends it from CloudFront, so it ends up in the `edge` state (a CloudFront origin header does not accept ephemeral values). That is why the state buckets are encrypted and access-restricted.
- Rotation without downtime: bump `origin_verify_secret_version` of the `http-api` module, apply `platform`, then the `service` stacks with `realtime`, wait at least 5 minutes and apply `edge`. The previous value moves to `AWSPREVIOUS`; the authorizer and the real-time listener rules accept both, and the authorizer reloads the secret every 5 minutes, so no warm container keeps an old value. Do not rotate again before applying `edge`. A `service` stack with `realtime` reads the secret for its listener rule, so its state holds the value too, as the `edge` state does.
- `edge` creates CloudFront with WAF for the web (`app.<env>.<domain>`) and the API (`api.<env>.<domain>`), with the certificate and the hosted zone it reads from the `global` state; outside `local` its plan fails when that certificate is missing ([ADR 0045](../../../docs/adr/0045-edge-domains-and-real-time.md)). `web_aliases`, `api_aliases`, `cloudfront_certificate_arn` and `route53_zone_id` only override those values. Toward API Gateway and the real-time ALB it does not forward the client's `Host` (policy `AllViewerExceptHostHeader`), but it does forward the `CloudFront-Viewer-*` headers: `CloudFront-Viewer-Address`, the only client IP the services read (`X-Forwarded-For` is never trusted), and the geolocation.
- Real time ([ADR 0045](../../../docs/adr/0045-edge-domains-and-real-time.md)): the API distribution sends `/v1/notifications/stream` and `/socket.io/*` to the real-time ALB, with the same WAF and `X-Origin-Verify`, no cache and a 60 s origin read timeout; the SSE heartbeat (`REALTIME_HEARTBEAT`, 20 s) stays below it. `platform` owns the ALB, its regional ACM certificate validated by DNS and its origin record `realtime-<code>.<env>.<domain>` (`realtime-<code>.<domain>` in prod) in the environment zone of `global`. The ALB security group admits HTTPS only from the `com.amazonaws.global.cloudfront.origin-facing` managed prefix list.
- Inside the VPC ([ADR 0045](../../../docs/adr/0045-edge-domains-and-real-time.md)): in `staging` and `prod` (`internal_alb_tls`), `platform` issues regional certificates for `api-internal-<code>.<zone>` and `observability-<code>.<zone>`, the internal API ALB and the OpenObserve ALB listen on HTTPS, API Gateway verifies the API name through the VPC link, and the services export to OpenObserve at its name. `dev` keeps plain HTTP on both, and the plan of `staging` or `prod` fails with `internal_alb_tls = false`.
- Access logs: `edge` creates `<name_prefix>-edge-logs-<account>`, where both distributions write their standard access logs (`web/` and `api/`, without cookies). The bucket allows ACLs, as CloudFront standard logs require, keeps SSE-S3 and expires the logs after `access_logs_retention_days` (90).
- Deploy smoke test inbox: outside `prod`, `platform` receives mail for `smoke-inbox.<ses_domain>` (`modules/smoke-inbox`): an SES domain identity with its verification and MX records in the environment zone, an active receipt rule set whose rule publishes each email, raw and in UTF-8, to an encrypted SNS topic, and an SQS queue subscribed to it. The outputs `smoke_inbox_queue_url` and `smoke_email_domain` are what `deploy-environment.sh` passes to `deploy-smoke`. SES allows one active receipt rule set per account and region, and the inbox takes it.

## Alarms and costs

`platform` creates the alarms topic with `alarm_email` (or uses `alarm_topic_arn`) and a budget with `monthly_budget`. In staging and prod the destination is mandatory and `alarm_email` rejects example values (`REEMPLAZAR`, `example.com`). No mailbox is committed: the deploy passes it as `TF_VAR_alarm_email`.

## Commands

Requirements: Terraform from `.terraform-version` (or `>= 1.11`), AWS credentials (OIDC in CI) and one state bucket per account, `node-template-<environment>-tfstate`, created by `bootstrap-account.sh`.

```bash
ENV=dev backend/infra/scripts/deploy-aws.sh plan data               # saves the plan of a stack
ENV=dev backend/infra/scripts/deploy-aws.sh apply data              # applies that plan, without planning again
ENV=dev backend/infra/scripts/deploy-aws.sh plan service-base identity  # what one service needs first
ENV=dev backend/infra/scripts/deploy-aws.sh plan service identity       # its runtime, after service-base
ENV=dev backend/infra/scripts/deploy-aws.sh destroy                 # in reverse order
```

`plan` takes the state lock (waits up to `LOCK_TIMEOUT`, 5 minutes) and saves the plan in `backend/infra/terraform/.plans/<environment>/`; `apply` applies exactly that file, so the pipeline applies what was reviewed. If the state changed after the plan, Terraform rejects it and you have to plan again. Since a stack reads the outputs of the previous ones, with `all` it is best to plan and apply stack by stack in order.

Local environment (Docker and LocalStack):

```bash
backend/infra/scripts/local.sh up          # containers
backend/infra/scripts/local.sh tf apply    # platform and messaging against LocalStack
backend/infra/scripts/local.sh reset       # deletes containers and volumes
```

On startup, LocalStack creates on its own the topics, queues, DLQs and subscriptions from `topology.json` with the `local` prefix (`MESSAGING_NAME_PREFIX`), without Terraform. The local Terraform uses the `node-template-local` prefix to avoid clashing with them.

Validation without AWS, same as CI:

```bash
terraform -chdir=backend/infra/terraform fmt -check -recursive
node backend/infra/scripts/tf-validate.ts
node backend/infra/scripts/config-coverage-cli.ts
tflint --init --config "$PWD/backend/infra/terraform/.tflint.hcl"
tflint --chdir backend/infra/terraform --recursive --config "$PWD/backend/infra/terraform/.tflint.hcl"
python3 -B -I -m unittest discover -s backend/infra/terraform/modules/rds-postgres/lambda/db_bootstrap
python3 -B -I -m unittest discover -s backend/infra/terraform/modules/http-api/authorizer
python3 -B -I backend/infra/scripts/check_vendor.py backend/infra/terraform/modules/rds-postgres/lambda/db_bootstrap
```

## Deployment pipeline

`deploy.yml` deploys, promotes and rolls back; `plan-pr.yml` plans pull requests; [deploy-and-rollback.md](../../../docs/runbooks/deploy-and-rollback.md) is the runbook and [ADR 0043](../../../docs/adr/0043-deploy-migrations-and-rollback.md) the decision. Every job reaches AWS through OIDC, with no long-lived key, and nothing runs inside the VPC: the migrations run as one-off ECS tasks.

- Roles (`modules/oidc-github`, created by `global`): the deploy role, trusted by the `<env>` GitHub environment and `deploy.yml` on `main`, builds, promotes, plans and applies; the read-only plan role, trusted by `<env>-plan`, plans the preview without the state lock; in `dev`, the read-only PR plan role, trusted by `plan-pr.yml` on pull requests, may not read the `edge` state or the `service` state of a service in `realtime_services`. A permission boundary on every role denies changing its trust or the boundary.
- `deploy-environment.sh <env> <preview|deploy|rollback-preview|rollback>` orders the run: it checks the artifacts against the manifest (`verify-artifacts.sh`), then plans and applies `global` (only when it changes), `network`, `platform`, `data`, `messaging`, `edge` and, per folder under `environments/<env>/services`, `service-base`, the one-off tasks it outputs (`signing_keys_task`, `migrate_task`, `seed_task`, run by `run-one-off-task.sh`) and `service`, followed by the ECS stability and target health checks and, at the end, the seed and, outside `prod`, `deploy-smoke` with the test inbox of `platform` (`smoke_inbox_queue_url` and `smoke_email_domain`) as its mailbox. The service list is the folder names; each service's runtime and one-off settings come from its `service-base` outputs, so the scripts read no tfvars.
- `deploy-aws.sh plan` saves `<label>.tfplan` and `<label>.changes.json` in `PLAN_DIR` (the runner's temporary folder) and `apply` applies that saved plan, after checking with `PREVIEW_DIR` that it destroys or replaces nothing its preview did not list. Every job that plans deletes the folder in an `always()` step.
- Artifacts are built once per commit in `dev` (`publish-service.sh`): the image tagged `sha-<commit>` and the package `lambda/<service>/<commit>.zip` with its SHA-256 as `sha256` metadata. `artifact-manifest-cli.ts` merges their digests and hashes into the manifest; `promote-service.sh` copies them into `staging` and `prod` by digest; `artifact-manifest.sh` reads the manifest of a deployed commit back for a rollback. The `service` stack receives `TF_VAR_image` pinned by digest and `TF_VAR_lambda_package` pinned by object version.
- `TF_VAR_alarm_email` comes from the GitHub environment variable `ALARM_EMAIL`; no mailbox is committed in the tfvars.

Artifacts. `scripts/service.Dockerfile` builds one `linux/arm64` image per service from the bundles in `backend/dist/<service>` and the production `node_modules` of `pnpm deploy --prod`, on a Node base image pinned by digest; the image runs `node http.mjs`, and a worker without `command` runs `node worker.mjs`. Its `lambda` stage is the Lambda package of the same service, which `publish-service.sh` zips. `publish-service.sh` and the smoke both pass `--platform linux/arm64`, and `deploy.yml` builds on the native `ubuntu-24.04-arm` runner. The CI job `artifact-smoke` builds every image and package on an ARM runner and proves they start; to run it locally, bundle the services and run:

```bash
pnpm nx run-many -t build --projects='tag:type:app'
node backend/infra/rehearsal/artifact-smoke-cli.ts --services=tasks
```

It starts its own network, PostgreSQL and Valkey (the images of `backend/docker-compose.yml`), runs `node migrate.mjs all` in each image, waits for `/health/ready` from `node http.mjs`, loads `lambda.handler` from the package, and then removes the containers, the network and the images it built. Shared settings come from `backend/infra/local/artifact-smoke.env`; secrets are generated per run.

Local smoke. The CI job `local-smoke` runs the deploy smoke tests (`backend/e2e/deploy-smoke`, ADR 0043) against the five images, with no AWS:

```bash
pnpm nx run deploy-smoke:local
```

`backend/infra/rehearsal/local-smoke-cli.ts` builds the images, starts `backend/infra/local/smoke.compose.yml` (PostgreSQL, Valkey, LocalStack with the SNS and SQS topology, the API and the worker of each service with HMAC internal calls, and an nginx gateway on `127.0.0.1:18480` that routes the path prefixes of the `service` tfvars), migrates each service, and then twice runs the seeds of identity and billing and the suite, which signs up a new account and reads its emails from the Mailpit of the stack (identity mails through notifications, which sends over SMTP; Mailpit answers on `127.0.0.1:18425`). The second round proves that the seeds are idempotent and that a run does not depend on the one before. It removes its compose project, volumes included, and the images it built. Against a deployed environment the suite runs with `SMOKE_BASE_URL`, `SMOKE_MAILBOX=ses-sqs`, `SMOKE_INBOX_QUEUE_URL`, `SMOKE_EMAIL_DOMAIN` and `AWS_REGION` set: `pnpm nx run deploy-smoke:run`. The scripts that rehearse a deploy without AWS (artifact smoke, local smoke, emulator, simulated deploy and staging rehearsal) live in `backend/infra/rehearsal`; nothing in `backend/infra/scripts` or the deploy workflows imports them.

Mobile app. The pipeline only builds the `.aab` and uploads it to the artifacts bucket under the commit. Store upload and release signing require the account holder's credentials and are not automated.

Testing the scripts without touching AWS. With `DRY_RUN=1` the scripts print every write (`terraform apply`, `aws ecs run-task`, `crane copy`, uploads, the suite) with the `+ ` prefix instead of running it, while the reads still run. The tests in `scripts/__tests__` run them that way against stubbed `terraform`, `aws`, `crane`, `docker` and `pnpm` (`__tests__/utils/command-stubs.ts`), which answer the reads from fixed rules. The tests and `EnvironmentMocks` that check tfvars values read them through Terraform (`TfvarsValues` in `scripts/tfvars-values.ts` runs `terraform console` with the file as its `-var-file`), so they need the `terraform` of `.terraform-version` on the `PATH` or in `TERRAFORM_BIN`:

```bash
node --test backend/infra/scripts/__tests__/*.test.ts
```

The scripts are TypeScript that Node runs by stripping the types, so they use only erasable syntax and import each other with the `.ts` extension; `pnpm nx run backend-tooling:typecheck` checks them against `backend/infra/tsconfig.json`.

## Decisions

- Internet egress: `egress` (`none`, `single_nat` in dev, `per_az_nat` in staging and prod) adds NAT only for the private application subnets. The data subnets have no route to the Internet. See [ADR 0016](../../../docs/adr/0016-network-egress.md).
- Terraform removes the default egress rule from security groups: every egress is explicit.
- Some descriptions force a new resource in AWS when they change: `aws_security_group` (modules `alb`, `http-api`, `network`, `service-fargate`, `service-lambda`, `observability`, `rds-postgres`, `valkey`) and the parameter groups of `rds-postgres` and `valkey`. They may change freely until the first apply; after it they stay fixed, because changing one replaces the security group or parameter group.
- Trivy exceptions (`trivy:ignore`) sit next to the resource with their reason: HTTPS egress of the services through NAT, the internet-facing real-time ALB (open only to the CloudFront prefix list), the HTTP listener of the internal ALB behind the VPC link and of the internal OpenObserve ALB inside the VPC, both only in `dev` and SSE-S3 encryption of the ALB and CloudFront access logs. Each HTTP listener exists only on an ALB without a certificate; with one, the HTTPS listener is a resource of its own and the HTTP one only redirects.
- `db_deletion_protection` is on and the final snapshot is created unless `db_skip_final_snapshot = true`. Only `dev` and `local` may turn deletion protection off: `staging` and `prod` reject it, as they reject `force_destroy_buckets` and `force_destroy_artifacts`.
- TLS to the data stores: the parameter group sets `rds.force_ssl=1` on the instance and its replicas, RDS Proxy requires TLS, and the serverless cache encrypts every connection. The services trust the RDS CA through `NODE_EXTRA_CA_CERTS`, which `service-base` points at the bundle the image and the Lambda package carry.
- KMS keys: they all come from the `kms-key` module, with the same base policy. The logs of all services (Fargate and Lambda) share one CMK per environment from the `platform` stack; the roles already limit which log group each component writes to. RDS, messaging, Valkey, files and secrets keep their own CMK.
