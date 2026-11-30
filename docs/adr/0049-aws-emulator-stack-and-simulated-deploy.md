# 0049. AWS emulator stack and simulated deploy

- Status: Accepted
- Date: 2026-11-29
- Related: [ADR 0020](0020-terraform-stacks-and-runtime-per-service.md), [ADR 0043](0043-deploy-migrations-and-rollback.md), [ADR 0046](0046-providers-and-telemetry-per-environment.md)

## Context

F12 planned its last two cycles as real deploys to `dev` and `staging`. The template will not be deployed to an AWS account: the user wants the deploy, the rollback and the restore proven without one, and an emulator that tests and demos can reuse on any Docker or Podman host, from a Raspberry Pi with rootless Podman to a small EC2 with Docker. The local smoke stack (`backend/infra/local/smoke.compose.yml`) runs the five images against LocalStack, but it never applies Terraform and it is a throwaway project per run.

## Decision

**One emulator stack.** `backend/infra/emulator/emulator.compose.yml` is a compose project named `nt-emulator`, with its own network and named volumes, a memory limit and a health check per container, and every port published on `127.0.0.1` only. It runs:

- LocalStack Community 4.14.0, pinned by digest, for the data plane the services use and the AWS services a deploy writes to and reads back: SQS, SNS, S3, KMS, Secrets Manager, CloudWatch and its logs, EventBridge, Route 53, SES, SSM and STS. This version needs no auth token.
- Moto server 5.2.5 for API-level emulation of the rest: EC2 and VPC, IAM, ACM, Lambda, RDS, ECS, ECR, ELBv2, EFS, ElastiCache, API Gateway v2, CloudFront, WAFv2, VPC Lattice, Application Auto Scaling, Budgets and SES v2.
- PostgreSQL with pgvector and Valkey, the data plane that replaces RDS and the serverless cache.

`backend/infra/emulator/endpoints.json` names the emulator of each AWS service. Everything else follows from it: the Terraform provider override, the AWS SDK variables of the services (one `AWS_ENDPOINT_URL_<SERVICE>` per service, and no `AWS_ENDPOINT_URL`, which the AWS adapter would give to every client) and those of a process on the host. `emulator-cli.mjs` (`pnpm nx run emulator:up|down|status|reset|env`) is the single entry; it picks Docker or Podman (`CONTAINER_ENGINE` to force one), drops the memory limits on a rootless Podman without the memory cgroup controller, which refuses them, and keeps its state (the generated database password and the deploy work tree) under the user cache folder, never in a memory-backed `/tmp`. It starts, stops and resets only its own project, mounts no engine socket and starts no container outside its network.

**Services split by what checks what.** Moto checks references inside itself: a load balancer needs its subnets in Moto EC2, a Lambda function needs its role in Moto IAM, and a listener needs its certificate in Moto ACM. So EC2, IAM, ACM and Lambda live in Moto, against the first idea of LocalStack for IAM and Lambda; LocalStack Lambda would also need the engine socket to start functions. LocalStack keeps what the services call at run time and what does not cross that line.

**Terraform against the emulator, unchanged.** `EmulatorTerraform` copies `backend/infra/terraform` into the work tree and adds, to each stack, an override file with every `aws` provider of the stack (the default one and each alias) pointed at the emulators with test credentials and no AWS validation, the S3 backend and the remote states on LocalStack. Where an emulator lacks an API, an override under `backend/infra/emulator/terraform`, at the same relative path, removes the resource or sets the local that disables it, and fixes the outputs that read it. The repository tree is never changed and no stack has an emulator branch. `backend/infra/emulator/coverage.json` lists every resource type of the stacks and modules as `emulated` (applied in an emulator that also serves it at run time), `api` (applied and read back at API level only) or `skipped` (with its reason and the override that removes it), and a script test fails on a type in no category.

**Simulated deploy.** `simulated-deploy-cli.mjs` (`pnpm nx run emulator:simulated-deploy`) deploys the `dev` values in the order of ADR 0043 with the pipeline's own `deploy-aws.sh`: every shared stack, then per service its `service-base`, the signing-keys task while the key container is empty, the migrate task and its `service` stack, pinned to the image digest. The one-off tasks and the long-running processes are containers of the service image on the emulator network, configured from the `service-base` outputs, with the secrets they reference read from the emulator as ECS reads `valueFrom`. `backend/infra/emulator/runtime.json` lists, with a reason each, the few variables that change so they reach the emulator data plane: the database without IAM tokens or TLS, Valkey without IAM or TLS, HMAC internal calls instead of VPC Lattice, and no telemetry. After the seed, a second plan of every stack must change nothing, and the `deploy-smoke` suite runs through a gateway that routes like the edge. Then a rollback rehearsal (a newer image of every service, then the previous digest again through the `service` stacks, and the suite) and a restore drill (every service database dumped, dropped and restored with the services stopped, and the suite). It ends with the destroy of every stack. It never reaches AWS: every command runs without the caller's AWS variables, with `/dev/null` as the AWS config and credentials files and test credentials. It removes its containers, the images it built by tag and, unless `--keep`, the emulator project with its volumes, also on failure.

**Where it runs.** On the Pi with rootless Podman, and on a small EC2 with Docker that only this project uses: the images are built on the Pi and loaded on the EC2, the driver runs on the Pi with `DOCKER_HOST=ssh://...`, and an SSH tunnel publishes the emulator ports. [The emulator runbook](../runbooks/emulator.md) has both.

## Consequences

### Positive

- The deploy order, the one-off tasks, the digest pin of the `service` stacks, the no-op second plan, the rollback and a restore are proven on every run, with no AWS account.
- Tests and demos reuse one stack, with the same endpoints, on any Docker or Podman host.
- A new resource type cannot be added without saying how the emulator covers it.

### Costs

- Most of the control plane is API level only: no ECS task, Lambda function, load balancer, CloudFront distribution or Lattice service runs. The `tasks` API, on Lambda in `dev`, runs as a container from the same image; the Lambda handler stays covered by the package check of `artifact-smoke`.
- What an emulator lacks is skipped, not proven: the serverless cache, the CloudFront distributions and their WAF, the SES v2 configuration sets, three VPC Lattice APIs, the EFS backup policy, the database bootstrap function and the secret rotation. IAM policies, KMS key policies, TLS, IAM database and cache authentication and the real network are not exercised.
- Emulator upgrades can change what is covered: a new LocalStack or Moto version is pinned by digest and the coverage list is reviewed with it.

## Alternatives considered

- LocalStack Pro: it emulates more, but needs a paid auth token on every host.
- Moto only: LocalStack serves SQS, SNS and S3 to the services closer to AWS, with the filter policies and redrive the bus relies on.
- An `emulator` environment with its own tfvars: it would drift from `dev`, and the deploy would no longer test the values that would be deployed.
- A real `dev` deploy: the user chose not to deploy to AWS; it stays an optional backlog item.
