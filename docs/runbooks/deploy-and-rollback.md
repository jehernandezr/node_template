# Deploy and rollback

Use this to deploy `dev`, promote a commit to `staging` or `prod`, roll an environment back, or read why a deploy stopped. `deploy.yml` runs the steps of [ADR 0043](../adr/0043-deploy-migrations-and-rollback.md); `backend/infra/scripts/deploy-environment.sh` is the one place that orders them. Without an AWS account, the simulated deploy of [AWS emulator](emulator.md) runs the same order, a rollback by digest and a restore on the emulator stack.

## Before the first deploy

- The account has its state bucket and `global` stack ([first-deploy.md](first-deploy.md)).
- The repository's OIDC subject claim includes the workflow, because every pipeline role trusts `repo`, `context` and `job_workflow_ref`. Set it once, as a repository admin:

  ```bash
  gh api -X PUT repos/<owner>/<repo>/actions/oidc/customization/sub \
    -F use_default=false -f 'include_claim_keys[]=repo' -f 'include_claim_keys[]=context' \
    -f 'include_claim_keys[]=job_workflow_ref'
  ```

- The trusts ([ADR 0043](../adr/0043-deploy-migrations-and-rollback.md)): the deploy and plan roles accept `deploy.yml` on `main`, the PR plan role `plan-pr.yml` on any pull request ref, the publish role `mobile-release.yml` on `main` or a `mobile-v*` tag, and the web role `publish-web.yml` on `main`.
- The boundary keeps the deploy role from changing the pipeline roles, the deploy policy and the boundary. A `global` plan that changes them fails in the deploy job with `AccessDenied`: apply that `global` plan from an admin session, as in [first-deploy.md](first-deploy.md), step 3, and run the deploy again.
- GitHub environments: `dev`, `staging` and `prod`, with required reviewers on `staging` and `prod`; and `dev-plan`, `staging-plan` and `prod-plan`, without reviewers. The variables of each are in [first-deploy.md](first-deploy.md), step 5.
- Repository variables: `AWS_PR_PLAN_ROLE_ARN` and `AWS_REGION` for `plan-pr.yml`; `PROMOTION_SOURCE_REGISTRY` (`<dev account>.dkr.ecr.<region>.amazonaws.com`), `PROMOTION_SOURCE_ECR_PREFIX` (the `dev` `name_prefix`) and `PROMOTION_SOURCE_ARTIFACTS_BUCKET` (the `dev` artifacts bucket) for promotions; `PROD_APPLY=true` only once applying `prod` is decided. Until then a `prod` run produces the preview and stops.
- `main` requires `ci-ok` and the `Security` workflow jobs `gitleaks`, `dependency-review`, `osv-scanner`, `iac-scan` and `codeql` (prerequisite P5 of the F12 plan); `ci-workflow.test.mjs` fails when a job of `security.yml` is missing from this list.

## What a run does

1. **Context.** A successful `CI` run of a push to `main` deploys that commit to `dev` and builds it. A manual run takes `environment` and either `commit`, which must carry a successful `deploy/<previous environment>` commit status (`dev` before `staging`, `staging` before `prod`), or `rollback_to`, which must carry `deploy/<environment>`.
2. **Build** (`dev` only). With the `dev` deploy role, every folder under `environments/dev/services` is built once on the ARM64 runner: the image is pushed as `sha-<commit>` and the Lambda package goes to `lambda/<service>/<commit>.zip` with its SHA-256. The digests and hashes form the artifact manifest, kept 90 days as `artifact-manifest-<commit>`.
3. **Preview**, in `<env>-plan` with the read-only plan role. Every stack is planned against the current state without the lock; the job summary lists each changed address, and the `preview-<env>-<commit>` artifact keeps them with the manifest. A rollback previews only the `service` stacks of the rollback commit, with the manifest read from that environment's registry and bucket. On a first deploy, a stack that reads a stack without state yet cannot be planned: it is listed under **Not planned** at the top of the summary, and the deploy creates it without a reviewed plan, stopping on any destroy and before the stack if it has a state by then. A plan can also fail because it reads a change this deploy applies first, such as a service the generator just added to `db_services` and `valkey_services` of `data`, a queue added to `messaging` with its consumer, or a new Lattice callee. When an earlier shared stack, or the service's own `service-base`, has changes in the same preview, the failing stack is listed under **Not planned** as `<stack>: waits for <stack>`. Review the change of the stack it waits for: the deploy plans the waiting stack right after that apply and applies it only if its plan destroys or replaces nothing. If it would, the run stops with `The plan destroys or replaces addresses its preview did not list`; run the workflow again, so the new preview plans that stack against the applied state and shows the destroy. Any other failed plan fails the preview: fix it and run the deploy again.
4. **Deploy**, in `<env>`. Reviewers of `staging` and `prod` approve here, after reading the preview. A promotion first copies each image by digest with `crane copy` and each package after checking its SHA-256. Then `deploy-environment.sh`:
   - checks that the account holds exactly the manifest's digests and hashes, and stops before any plan otherwise;
   - plans and applies `global` (only when its plan changes something), `network`, `platform`, `data`, `messaging` and `edge`, each from its own saved plan, right after the stack before it;
   - for each service, in folder order: applies `service-base`; runs `signing-keys` while identity's key container is empty; runs `migrate` as a one-off ECS task with the migrate task role, which alone connects as `<service>_owner`; applies `service` (the apply waits for the ECS services to be stable); then waits for `services-stable` and requires every target of its target groups healthy;
   - outside `prod`, writes fresh values to the `SMOKE_ACCOUNT` secret, runs identity's `seed` task, and runs `deploy-smoke` against `api_base_url` of `edge`.
5. The job records `deploy/<env>` as a successful status on the commit. Plan files live in the runner's temporary folder and an `always()` step deletes them.

An apply stops when its plan destroys or replaces an address that the preview of the same stack did not list. Downstream plans may still differ from their preview in updates, because the preview read the outputs before the deploy.

## Steps

- **Deploy `dev`**: merge to `main`. Nothing else.
- **Promote**: run `Deploy` with `environment=staging` (or `prod`) and `commit=<full SHA>`. Read the preview in the run summary, then approve the `staging` (or `prod`) deployment.
- **Roll back**: run `Deploy` with the environment and `rollback_to=<full SHA>` of a commit deployed there before. Only the `service` stacks are planned and applied, with that commit's code, values and digests; `global` to `edge`, `service-base`, `migrate` and `seed` are skipped, and the suite uses the smoke account the secret already holds. Migrations are never rolled back: every release only expands the schema.
- **Pull requests**: `plan-pr.yml` plans against `dev` the shared stacks and `service-base` stacks a pull request changes, with the read-only PR plan role, and posts them as a comment. It never plans `edge`, and a stack whose state that role may not read is listed as not planned. Pull requests from forks are skipped.

## When a run stops

| Message                                                                          | What it means and what to do                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `has no successful deploy/<env> status`                                          | The commit was not deployed to the previous environment (or, for a rollback, to this one). Promote it in order.                                                                                                                                                                  |
| `The artifact manifest of <commit> is no longer kept`                            | The manifest artifact expired. Push the commit again through `main`, or roll forward with a newer commit.                                                                                                                                                                        |
| `Digest mismatch` or `Package mismatch`                                          | The account holds other bytes under that tag or key than the manifest. Nothing was planned. Find who pushed them; tags are immutable, so this means a copy from another commit or a manual upload.                                                                               |
| `The plan destroys or replaces addresses its preview did not list`               | The state changed between the preview and the deploy, or a stack that waited for another one would destroy or replace something once that one is applied. Nothing of that stack was applied. Run the workflow again, so the preview shows the destroy, and approve it knowingly. |
| `failed although every stack it reads has a state and no change in this preview` | A plan fails on its own, not because of a stack the deploy applies first. Nothing was deployed. Read the plan error in the preview log, fix it and run the deploy again.                                                                                                         |
| `The task ended with exit code <n>`                                              | A one-off task failed. Its log group is in the `migrate_task` or `one_off_task` output of `service-base`. A failed migration leaves the shards it finished migrated; fix forward and run again.                                                                                  |
| `targets that are not healthy`                                                   | The new tasks do not pass `HealthRoute.Ready`. The ECS circuit breaker rolls the service back; see [service-operations.md](service-operations.md).                                                                                                                               |

## Done when

- The run's last step recorded `deploy/<env>` on the commit and `deploy-smoke` passed (outside `prod`).
- `aws ecs describe-services` shows each service with one deployment, at the new task definition.
