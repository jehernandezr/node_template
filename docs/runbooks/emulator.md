# AWS emulator

The `nt-emulator` stack runs LocalStack Community, Moto server, PostgreSQL, Valkey and, in its full profile, a streaming replica, a Valkey cluster, Lambda containers and OpenObserve, under one compose project, for tests, demos and the simulated deploy ([ADR 0049](../adr/0049-aws-emulator-stack-and-simulated-deploy.md)). It works the same with Docker and with Podman, and it never calls an AWS account. It proves the deploy logic and replaces nothing on the real path: [first-deploy.md](first-deploy.md) lists what only a real account checks, and the [F12 plan](../plan/f12-infra-and-deployment.md#f12-21-staging-rehearsal-on-the-emulator-promotion-rollback-restore-drill-and-prod-preview-adr-0050) has the cycle that brings the staging rehearsal to it.

## Before

- Docker with Compose v2, or Podman with `podman compose` (Podman 5 runs `podman-compose`). `CONTAINER_ENGINE=docker` or `podman` forces one; otherwise Docker is used when its CLI answers.
- Node 24 and `pnpm install` at the root. The full profile needs `openssl` to sign its certificates, and the simulated deploy also needs Terraform (the version in `backend/infra/terraform/.terraform-version`) and `python3` (any version: it only zips the Lambda packages) on the machine that runs it. The database bootstrap runs in the `public.ecr.aws/lambda/python:3.13` image of its Lambda runtime, so the host Python does not matter.
- Free ports on `127.0.0.1`: 4566 (LocalStack), 5050 (Moto), 15432 (PostgreSQL), 16379 (Valkey), and for the full profile 15433 (the replica) and 15080 (OpenObserve); the simulated deploy adds 18580 (its gateway). `backend/infra/emulator/emulator.env` changes the first six, `--gateway-port` the last.
- The state folder is `~/.cache/nt-emulator` (`EMULATOR_STATE_DIR` moves it). Keep it on disk: on a host where `/tmp` is a memory-backed tmpfs, never point it there.
- The full profile mounts the engine socket into LocalStack so it can start Lambda containers: the socket of `DOCKER_HOST` when it is a `unix://` path, else the one Podman reports, else `/var/run/docker.sock`. Use it only on a host where that is acceptable.

The stack touches only its own project: the compose project, network, volumes and containers are named `nt-emulator`, and its commands stop and remove only what it started. Other projects on the host keep running.

## Profiles

| Profile           | Runs                                                                                                                                                                                    | For                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `light` (default) | LocalStack, Moto, one PostgreSQL with the databases of `backend/infra/local/postgres/init.sql`, a standalone Valkey                                                                     | Tests and demos                                                         |
| `full`            | The light services, the primary with logical WAL and the RDS role stand-ins, a streaming replica, a three-node Valkey cluster, Lambda containers started by LocalStack, and OpenObserve | The simulated deploy, and anything that needs replicas, moves or Lambda |

A command without `--profile` uses the profile last started.

### TLS in the full profile

The primary, the replica and the Valkey cluster serve TLS only, as RDS Proxy (`rds.force_ssl=1`), the replicas and the serverless cache do ([ADR 0050](../adr/0050-real-deploy-readiness-after-the-simulated-deploy.md)). On its first start the full profile creates a CA and one server certificate for `postgres`, `postgres-replica`, `valkey-cluster-1` to `3`, `localhost` and `127.0.0.1` in `~/.cache/nt-emulator/tls`, and mounts them read-only at `/emulator/tls` in those containers. PostgreSQL rejects every TCP connection without TLS in `pg_hba.conf`, the replica clones the primary over TLS and keeps that file, and the cluster nodes listen on their TLS port only, between nodes too. The local socket inside each container stays open to the emulator tooling.

A process reaches them with `DB_SSL=true` and `VALKEY_TLS=true`, and trusts the CA through `NODE_EXTRA_CA_CERTS`, the variable that carries the RDS bundle in AWS: `/emulator/tls/ca.pem` in a container of the simulated deploy and in the Lambda containers LocalStack starts (`LAMBDA_DOCKER_FLAGS`), and the host path that `emulator:env` prints. `psql` from the host uses `sslmode=verify-full sslrootcert=$HOME/.cache/nt-emulator/tls/ca.pem`. Each start creates the material again when the server key is missing, when the CA or the server certificate expires within a week, or when the server certificate does not name exactly these hosts. A volume created before the profile served TLS keeps its old `pg_hba.conf`: run `emulator:reset` once. `emulator:reset` also creates a new CA.

## Tests and demos

1. Start it: `pnpm nx run emulator:up` (light) or `pnpm nx run emulator:up --profile=full`. It returns once every emulator of the profile answers.
2. Point a process on the host at it: `pnpm nx run emulator:env` prints the AWS SDK variables (one `AWS_ENDPOINT_URL_<SERVICE>` per service and test credentials; no `AWS_ENDPOINT_URL`, because the AWS adapter would send every client to that one endpoint), `DB_*` for PostgreSQL (with the replica in the full profile), `VALKEY_URL`, and in the full profile `DB_SSL=true`, `NODE_EXTRA_CA_CERTS` at the emulator CA and the OTLP endpoint and headers of OpenObserve. For a shell: `set -a; eval "$(node backend/infra/scripts/emulator-cli.mjs env)"; set +a`.
3. A container joins the `nt-emulator` network and uses `http://localstack:4566`, `http://moto:5000`, `postgres:5432`, `postgres-replica:5432`, `valkey:6379`, `valkey-cluster-1:6379` (a cluster client discovers the other nodes) and `http://openobserve:5080`.
4. `pnpm nx run emulator:status` reports each emulator; `emulator:down` stops the stack and keeps its data; `emulator:reset` removes its volumes and state and starts it empty.

Which AWS service answers where is in `backend/infra/emulator/endpoints.json`. The Testcontainers suites and `pnpm nx run deploy-smoke:local` do not use this stack: they start their own containers.

To exercise sharding on the full profile: the primary has `wal_level=logical`, so a tenant move by logical replication runs as on RDS, and the replica serves the reads of the reader role. The services of the simulated deploy run on the three-node Valkey cluster with `VALKEY_CLUSTER=true`, as they would on the serverless cache; the standalone Valkey serves tests and demos.

## Simulated deploy

`pnpm nx run emulator:simulated-deploy` builds the five bundles, then runs `backend/infra/scripts/simulated-deploy-cli.mjs`, which:

1. starts the full profile and copies `backend/infra/terraform` into `~/.cache/nt-emulator/deploy/terraform` with the emulator overrides, and in that copy moves the `billing-identity` queue of billing from its worker to a Lambda consumer (`lambdaConsumer` in `backend/infra/emulator/runtime.json`), since `dev` declares none;
2. builds the image of each service and a newer image of each (a label on top);
3. applies, with `deploy-aws.sh` and the `dev` values (plus one read replica), `global`, `network`, `platform` and `data`; runs the `db_bootstrap` handler against the primary in the Lambda Python image on the emulator network, over TLS verified with the emulator CA, and waits until the replica holds every database; then `messaging`, `edge` and, for each service, its `service-base`, its signing-keys task, its migrate task (which migrates the catalog, registers the shards of `MIGRATE_SHARD_INSTANCES` and migrates them, with no row written by hand) and its `service` stack pinned to the image digest and to the Lambda package taken from that image; then requires that every type `coverage.json` marks `emulated` is in the state of an applied stack;
4. starts OpenObserve with the root login of the deployed secret, each API and worker as a container with the emulator CA mounted where `NODE_EXTRA_CA_CERTS` points (so they reach PostgreSQL and Valkey over TLS, as `service-base` sets it). Billing, whose `billing-identity` queue goes to the Lambda consumer, runs each Fargate worker as its own container with its `QUEUE_URL`, so no container polls that queue; every other service runs one worker container that polls all its queues, so the deploy does not prove per-component worker isolation for them ([ADR 0049](../adr/0049-aws-emulator-stack-and-simulated-deploy.md), costs). It also serves the public routes of the `tasks` API from a LocalStack Lambda behind a function URL (its internal calls stay on its container, since VPC Lattice is not emulated), the Lattice probe `tasks-lattice` (one more `tasks` API container that keeps the deployed `INTERNAL_API_AUTH=iam` and listens on the Lattice target port 3001, see `latticeProbe` in `backend/infra/emulator/runtime.json`), and the gateway; writes the smoke account and runs the seed;
5. plans every stack again and fails when a plan changes anything;
6. runs `deploy-smoke` through the gateway; requires that the Lambda consumer handled the membership changes the seed and the suite sent to its queue (rows in `billing_members`, which only that handler writes), with the queue and its dead-letter queue empty; then sends an internal call with a forged `x-amzn-lattice-identity` through the gateway (404), the function URL of each Lambda API, the container port of each API and the container port of the Lattice probe (401), sends the same call to the Lattice target port of the probe, which must reach a handler; requires that the primary and the replica refuse `sslmode=disable` and accept `sslmode=verify-full` with the emulator CA, and that every cluster node refuses a plain `PING` and answers one over TLS; and requires a traces stream in OpenObserve;
7. rehearses a rollback: applies the newer image, then the previous digest, restarts the services and runs the suite;
8. runs a restore drill: dumps every service database, stops the services, drops each database, runs the bootstrap again, restores it, restarts and runs the suite;
9. destroys every stack in reverse order, and removes its containers, the images it built and the emulator project with its volumes.

Every `deploy-aws.sh` run of the deploy writes the Terraform provider log at debug level, and the deploy keeps the AWS call (`rpc.method`) of each request per stack and phase. A run that applied and destroyed every stack rewrites `recorded` in `backend/infra/emulator/deploy-actions.json`; a failed run leaves them in `~/.cache/nt-emulator/deploy/actions/recorded.json`. Commit the rewritten file: `deploy-policy.test.mjs` then fails until the deploy policy of `modules/oidc-github/policies` allows every new action, and a new AWS service until `AwsActionNames` in `aws-actions.mjs` maps it. A new action also needs its resource types: `node backend/infra/scripts/iam-reference-cli.mjs` rewrites `backend/infra/emulator/iam-reference.json` from the AWS service authorization reference (format it with Prettier). The test then builds one request per resource type with the names and `NamePrefix` tag of the stacks, so an action on a resource type without tags fails until the deploy policy names it under the prefix; `requests` in `deploy-actions.json` gives the ARN, condition keys or skipped resource types of an action the stacks do not name under the prefix, each with its reason.

It ends with `The simulated deploy passed` and exit code 0. `--keep` leaves the emulator project and its volumes for inspection (then `pnpm nx run emulator:reset` or `emulator:down`); `--no-build` uses the `nt-emulator/<service>:release` images already loaded, also under the `localhost/` prefix that `docker load` gives an image saved by Podman: the deploy tags them with the name it uses and removes only that tag.

### On the Raspberry Pi (rootless Podman)

1. Use the Podman socket of the user: `export DOCKER_HOST=unix:///run/user/$(id -u)/podman/podman.sock CONTAINER_ENGINE=podman`. LocalStack mounts the same socket for its Lambda containers.
2. Rootless Podman usually lacks the memory cgroup controller (`podman info --format '{{.Host.CgroupControllers}}'` shows no `memory`); the CLI then runs the containers without memory limits, because Podman refuses to start them with one.
3. Run `pnpm nx run emulator:simulated-deploy`. Other compose projects on the Pi keep running; never run `podman system prune` there, and remove images only by the tags the deploy built.

### On a small EC2 (Docker)

The EC2 (2 GB of memory and 4 GB of swap are enough for the full profile with its limits) runs the whole deploy with the repository checked out. The images are built on the Pi and loaded there, so the EC2 builds nothing heavy.

1. On the EC2, once: install Docker with the Compose plugin, Node 24 with pnpm, `python3` (the one of the distribution is enough), `unzip` and `git`, and Terraform from the HashiCorp release of `backend/infra/terraform/.terraform-version` for the instance architecture (`arm64` on a `t4g`): `v=$(cat backend/infra/terraform/.terraform-version) && curl -fsSLo /tmp/terraform.zip https://releases.hashicorp.com/terraform/$v/terraform_${v}_linux_arm64.zip && sudo unzip -o /tmp/terraform.zip terraform -d /usr/local/bin && terraform version`; add the user to the `docker` group; add the swap file if the instance has none (`sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile`).
2. On the Pi, build and copy the images, one at a time:

   ```bash
   pnpm nx run-many -t build --projects=identity,tasks,notifications,reports,billing
   for service in billing identity notifications reports tasks; do
     podman build -f backend/infra/scripts/service.Dockerfile --build-arg SERVICE=$service -t nt-emulator/$service:release .
     podman save nt-emulator/$service:release | ssh -i ~/.ssh/<key> ec2-user@<host> docker load
     podman rmi nt-emulator/$service:release
   done
   ```

3. On the EC2, check out the same commit and install: `git clone <repository> node_template && cd node_template && git checkout <commit> && pnpm install --frozen-lockfile`.
4. Run it there: `CONTAINER_ENGINE=docker node backend/infra/scripts/simulated-deploy-cli.mjs --no-build`. In one command from the Pi: `ssh -i ~/.ssh/<key> ec2-user@<host> 'cd node_template && CONTAINER_ENGINE=docker node backend/infra/scripts/simulated-deploy-cli.mjs --no-build'`.
5. The EC2 is dedicated to this project, so `docker system prune -af --volumes` there cleans whatever a failed run left. Stop the instance afterwards.

## When it fails

- When a run fails, the last log lines of every service container are in `~/.cache/nt-emulator/deploy/logs` before the containers go. With telemetry on, the services also send their spans to OpenObserve: with `--keep`, sign in at `http://127.0.0.1:15080` with the login of the `<name_prefix>-openobserve-root` secret and read the server spans, whose status codes show an internal call that failed.
- `<service> /health/ready was not ready`: the error carries the last log lines of that container. Rerun with `--keep` and read `docker logs nt-emulator-<service>` or `podman logs nt-emulator-<service>`. For the Lambda API, read the log group of the function with `awslocal logs` inside the LocalStack container, or the logs of its `nt-emulator-localstack-lambda-*` container.
- `the streaming replica was not ready`: read `podman logs` of the replica; a replica volume left from another primary needs `emulator:reset`.
- `a forged Lattice identity through <entry> answered <status>`: a public entry let an internal call with a forged caller identity reach a handler, or the gateway routes `/internal`. On the Lattice probe, which authenticates by the caller identity, a handler answer means the HTTP entry no longer drops `x-amzn-lattice-identity` outside the Lattice target port; check the header handling of ADR 0040. On the other APIs, which run with HMAC on the emulator, it means the HMAC check let an unsigned call through. Because those APIs, the `tasks` function URL among them, run with HMAC, their 401 does not prove that a Lambda entry drops the header: the specs of `ApiGatewayRequestMapper` and `lambda-bootstrap` in `backend/libs/platform/service` and `identity-lambda.int-spec.ts` guard the API Gateway and function URL paths, and the Lattice probe guards only the Fargate container path.
- `the Lattice target port of tasks-lattice answered <status> to a caller identity`: the probe refuses the identity even where Lattice would hand it over, so its 401 on the container port proves nothing. Check `LATTICE_PORT`, `INTERNAL_API_ROLE_PREFIX` and `INTERNAL_API_CALLERS` in `~/.cache/nt-emulator/deploy/env/tasks-lattice.env` while the run is kept.
- `the TLS probe failed: <store> accepted a connection without TLS`: the data store serves plain text, so the services would not prove TLS either. A PostgreSQL volume created before the full profile served TLS keeps its old `pg_hba.conf`: run `pnpm nx run emulator:reset`. `<store> refused a connection with TLS and the emulator CA` or `did not answer a PING over TLS`: the certificate does not name the host or the CA in `~/.cache/nt-emulator/tls` is not the one that signed it; `emulator:reset` creates both again.
- A service fails to connect with `self-signed certificate in certificate chain` or `unable to verify the first certificate`: `NODE_EXTRA_CA_CERTS` does not point at the emulator CA in that container; check the env file under `~/.cache/nt-emulator/deploy/env` and the `-v ...ca.pem:/emulator/tls/ca.pem:ro` mount.
- `a traces stream in OpenObserve was not ready`: the services export no spans or OpenObserve refuses their headers; check `OTEL_*` in the env files under `~/.cache/nt-emulator/deploy/env` while the run is kept.
- `coverage.json marks <type> emulated, but no applied stack holds one`: the list claims the emulator serves a type at run time that no stack of `dev` applies. Apply it in the deploy (as `lambdaConsumer` does for the event source mapping) or move it to `api` or `skipped` with its reason.
- `the Lambda consumer of billing-identity was not ready` or `dead-lettered <n> messages`: the function of the consumer did not handle the membership changes. With `--keep`, read its `nt-emulator-localstack-lambda-*` container, `awslocal lambda list-event-source-mappings` and the messages of `<prefix>-billing-identity-dlq` inside the LocalStack container; the dead-letter attribute of a message names the failure.
- `--no-build needs the release images`: load `nt-emulator/<service>:release` for each service named, as the EC2 steps do, or run without `--no-build`.
- A second plan changes an attribute the emulator does not read back as written: add it, with the reason, to `backend/infra/emulator/drift.json`, which turns into generated `ignore_changes` overrides. Never add an attribute that AWS would change too.
- A destroy fails because the emulator does not implement the delete of a type: mark the type `"destroy": false` in `drift.json` with the reason; the simulated deploy then forgets it from the state before the destroy. After a destroy you stopped, remove the `.tflock` object the stack left in the state bucket before you retry.
- A Terraform error names an API that an emulator lacks: add an override under `backend/infra/emulator/terraform` at the path of the stack or module that declares the resource, mark the type `skipped` in `backend/infra/emulator/coverage.json` with the reason and the override, and rerun. `node --test backend/infra/scripts/__tests__/emulator.test.mjs` fails until every type of the stacks has a category.
