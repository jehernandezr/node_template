# First deploy of an account

Use this once per AWS account (`dev`, `staging`, `prod`), before the pipeline can deploy to it. It creates the Terraform state bucket and applies the account's `global` stack: the GitHub OIDC provider and roles, one ECR repository per service, the artifacts bucket, the environment's hosted zone and the CloudFront certificate ([ADR 0042](../adr/0042-region-and-catalog-model.md), [ADR 0043](../adr/0043-deploy-migrations-and-rollback.md)). The steps create IAM roles, so a person with the account's admin session runs them.

The template is not deployed to AWS in F12: this runbook is for the optional real deploy of the backlog, and every F12 cycle keeps it current. To rehearse the whole deploy without an account, use the simulated deploy of [AWS emulator](emulator.md). The emulator proves the logic and replaces none of these steps ([ADR 0050](../adr/0050-real-deploy-readiness-after-the-simulated-deploy.md)).

Do `dev` first, then `staging` and `prod`. `staging` and `prod` can only promote artifacts from `dev` after their own `global` stack exists and `dev` lists them (step 6).

## Before you start

- The correction cycles C1 to C5 of the [F12 plan](../plan/f12-infra-and-deployment.md#correction-cycles-2026-11-29-verdict) are merged (prerequisite P10). The migrate task of each service registers its shards in `shard_instances` from `MIGRATE_SHARD_INSTANCES`, which `service-base` builds from `db_services` of the `data` stack: no row is written by hand.
- The account exists and you have an IAM Identity Center admin profile for it on this machine (`<env>-admin`). No access key is stored.
- Terraform from `backend/infra/terraform/.terraform-version`, the AWS CLI v2 and Node from `.nvmrc`.
- The apex domain is registered and its public hosted zone exists in the `prod` account.
- In `backend/infra/terraform/environments/<env>/common.tfvars`, which every stack reads, `domain` is the apex domain, not `example.com`. `bootstrap-account.sh` stops while it is a placeholder.
- In `backend/infra/terraform/environments/<env>/global/terraform.tfvars`:
  - `github_repository` is the repository that deploys, `owner/name`.
  - `services` lists the directories under `environments/<env>/services` (a test checks this).
  - No deploy policy is made by hand: `global` creates `<name_prefix>-github-deploy` from the action lists of `backend/infra/emulator/deploy-actions.json`, limited to `name_prefix`, and the boundary that every role the deploy creates must carry. `deploy_policy_arns` stays empty unless the account needs an extra policy.
  - If the account already has a GitHub OIDC provider, `oidc_existing_provider_arn` holds its ARN; otherwise the stack creates it.
- The state bucket name in `environments/<env>/global/backend.tfvars` is free in S3. Bucket names are global, so change `name_prefix` in `common.tfvars` and the bucket names of every stack of the environment if it is taken.

## Steps

1. Open the admin session and check the account:

   ```bash
   aws sso login --profile <env>-admin
   export AWS_PROFILE=<env>-admin
   aws sts get-caller-identity
   ```

2. Preview the bootstrap, then run it. It creates the state bucket of `environments/<env>/global/backend.tfvars`, versioned, encrypted with KMS, private and TLS-only; Terraform locks the state with S3 native locking. Running it again changes nothing:

   ```bash
   DRY_RUN=1 backend/infra/scripts/bootstrap-account.sh <env>
   backend/infra/scripts/bootstrap-account.sh <env>
   ```

3. Plan the `global` stack, read the plan and apply exactly that plan:

   ```bash
   ENV=<env> backend/infra/scripts/deploy-aws.sh plan global
   ENV=<env> backend/infra/scripts/deploy-aws.sh apply global
   ```

   In `dev` and `staging`, the apply creates the zone early and then waits, up to 75 minutes, for the certificate validation, which needs step 4. Do step 4 from another terminal while it waits. If it times out, finish step 4 and run plan and apply again.

4. Delegate the zone (`dev` and `staging` only). Read the name servers of `<env>.<domain>` and add an `NS` record for that name, with those four name servers, to the apex zone in the `prod` account:

   ```bash
   zone_id="$(aws route53 list-hosted-zones-by-name --dns-name <env>.<domain> \
     --query 'HostedZones[0].Id' --output text)"
   aws route53 get-hosted-zone --id "$zone_id" --query 'DelegationSet.NameServers'
   ```

   After the apply, `terraform -chdir=backend/infra/terraform/stacks/global output -json hosted_zone` prints the same name servers. `prod` uses the apex zone itself and has nothing to delegate.

5. Set the GitHub variables of the environment named like the account (`dev`, `staging` or `prod`) and of its plan environment (`<env>-plan`) from the stack outputs, as [deploy-and-rollback.md](deploy-and-rollback.md) lists them:

   ```bash
   terraform -chdir=backend/infra/terraform/stacks/global output -json github_oidc
   terraform -chdir=backend/infra/terraform/stacks/global output -raw artifacts_bucket
   ```

   | Variable               | Environment           | Value                            |
   | ---------------------- | --------------------- | -------------------------------- |
   | `AWS_DEPLOY_ROLE_ARN`  | `<env>`               | `github_oidc.deploy_role_arn`    |
   | `AWS_PLAN_ROLE_ARN`    | `<env>-plan`          | `github_oidc.plan_role_arn`      |
   | `AWS_PUBLISH_ROLE_ARN` | `<env>`               | `github_oidc.publish_role_arn`   |
   | `AWS_WEB_ROLE_ARN`     | `<env>`               | `github_oidc.web_role_arn`       |
   | `AWS_REGION`           | `<env>`, `<env>-plan` | `region` of the global tfvars    |
   | `NAME_PREFIX`          | `<env>`               | `name_prefix` of `common.tfvars` |
   | `ARTIFACTS_BUCKET`     | `<env>`               | `artifacts_bucket`               |
   | `ALARM_EMAIL`          | `<env>`, `<env>-plan` | The mailbox of the alarm topic   |

   In `dev`, also set `AWS_PR_PLAN_ROLE_ARN` (`github_oidc.pr_plan_role_arn`) and `AWS_REGION` as repository variables, because pull request plans run outside any GitHub environment. The roles trust the subject claim that the repository's OIDC customization builds from `repo`, `context` and `job_workflow_ref` ([deploy-and-rollback.md](deploy-and-rollback.md), "Before the first deploy"). Give `staging` and `prod` required reviewers, and none to the `-plan` environments. Until `AWS_DEPLOY_ROLE_ARN` is set, `deploy.yml` skips every job; until `AWS_PR_PLAN_ROLE_ARN` is set, `plan-pr.yml` skips its plan.

6. After the `global` stack of `staging` or `prod` exists, let it promote from `dev`: add its account id to `promotion_account_ids` in `environments/dev/global/terraform.tfvars`, then plan and apply `dev`'s `global` stack from a `dev` admin session as in step 3. The `dev` repositories and the artifacts bucket then let that environment's deploy role pull images and read the Lambda packages under `lambda/`. An entry added before its role exists makes the apply fail, because AWS rejects a policy whose principal does not exist.

## Where each step is proven

The simulated deploy and its staging rehearsal ([emulator.md](emulator.md)) run steps 2 and 3 on emulated accounts. They change nothing in these steps ([ADR 0050](../adr/0050-real-deploy-readiness-after-the-simulated-deploy.md)).

| Step                                 | Rehearsed on the emulator                                                                            | Checked only in a real account                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1. Admin session                     | No                                                                                                   | Yes                                                                           |
| 2. State bucket                      | A stand-in: the state bucket of `dev`, `staging` and `prod`, created without `bootstrap-account.sh`  | `bootstrap-account.sh` itself (dry-run tests only), KMS and the bucket policy |
| 3. Plan and apply `global`           | Yes, in `dev` and `staging`; `prod` is only previewed, with its apex zone created as prerequisite P3 | The certificate validation and the IAM roles against real IAM                 |
| 4. Delegate the zone                 | No                                                                                                   | Yes                                                                           |
| 5. GitHub variables and environments | No                                                                                                   | Yes                                                                           |
| 6. `promotion_account_ids` of `dev`  | No: the emulator does not enforce IAM, so the promotion copies across accounts without the grant     | Yes: the promotion of the first `staging` deploy                              |

## Done when

- `aws s3api get-bucket-versioning --bucket <state bucket>` answers `Enabled`, and `deploy-aws.sh plan global` shows no changes.
- In `dev` and `staging`, `dig NS <env>.<domain>` returns the zone's name servers.
- `aws acm describe-certificate --region us-east-1 --certificate-arn "$(terraform -chdir=backend/infra/terraform/stacks/global output -raw cloudfront_certificate_arn)"` shows `ISSUED`. The `edge` stack reads this certificate and the hosted zone from the `global` state; no value is copied by hand.
- The GitHub environment has the variables of step 5.

## What only a real account checks

The simulated deploy and its staging rehearsal run the order, the one-off tasks as containers, the promotion by digest, the rollback and roll forward, the restore drill and the `prod` preview on the emulator. They cannot check the items below. Check each on the first `dev` deploy, and record a failure as an issue before promoting to `staging`.

| Check                                                                   | How                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The deploy policy and its boundary allow every action of every stack    | The first `global` apply and the first `dev` deploy end without `AccessDenied`. Add a denied action to `reviewed` in `deploy-actions.json` and to the deploy policy; `deploy-policy.test.mjs` fails until both have it |
| The OIDC trusts                                                         | `deploy.yml` assumes the deploy role only from `main` in the `<env>` environment; a run from another branch is refused                                                                                                 |
| Approvals                                                               | A `staging` deploy waits for its reviewer after the preview                                                                                                                                                            |
| VPC Lattice with SigV4                                                  | `deploy-smoke` passes, so identity reached notifications through Lattice; a call from a role outside the auth policy gets 403                                                                                          |
| The Lattice identity header on the public path                          | A public request to `/internal/operations/<id>` with `x-amzn-lattice-identity` gets 404 or 401, and the Fargate APIs are healthy in their Lattice target group on `LATTICE_PORT`                                       |
| IAM authentication and the ACL of the serverless cache, in cluster mode | No service reports Valkey as `degraded` on `HealthRoute.Ready`; a key outside its prefix fails with `NOPERM`; a revocation and a directory change reach every process over pub/sub                                     |
| The RDS CA chain                                                        | A service connects to RDS Proxy and to a replica with `DB_SSL=true` and the bundle `NODE_EXTRA_CA_CERTS` names; `psql "sslmode=disable"` is refused by both. The emulator proves the same with its own CA only         |
| `CloudFront-Viewer-Address`                                             | A request that sends its own value sees it overwritten in the access log                                                                                                                                               |
| WAF and X-Origin-Verify                                                 | A request straight to the HTTP API or to the real-time ALB, without the header, is refused                                                                                                                             |
| Alarms and telemetry                                                    | Each alarm of the catalog has data, the Valkey memory alarm has its `clusterId` dimension, and a span reaches OpenObserve                                                                                              |
| Point-in-time restore                                                   | The restore drill of [restore-drill.md](restore-drill.md) in `staging`                                                                                                                                                 |
| Cross-account promotion                                                 | The first `staging` deploy copies the images and packages of `dev` with the grants of `promotion_account_ids` and `crane` against ECR                                                                                  |
| ECS tasks, services and their stability                                 | The one-off tasks end with exit code 0 on Fargate, and `aws ecs wait services-stable` and the target health pass                                                                                                       |
| SES                                                                     | Mail to the smoke account reaches the mailbox simulator; production access is granted in `staging`                                                                                                                     |
| The boundary on the roles the stacks create                             | The `bootstrap` and `proxy` roles of `rds-postgres` and the `authorizer` role of `http-api` are created; `aws iam get-role` shows `PermissionsBoundary` on each                                                        |
| A cluster subscriber across the IAM disconnect                          | After the 12-hour disconnect of the serverless cache, a revocation and a directory change still reach every process over pub/sub                                                                                       |
| State encryption                                                        | `aws s3api head-object` on a state object shows `aws:kms` and the key of the state bucket                                                                                                                              |
| The internal certificates                                               | In `staging`, API Gateway reaches the internal API ALB and the services reach OpenObserve over HTTPS, and a plain HTTP request to either listener is refused                                                           |
| The first `edge` apply                                                  | After the NS delegation of P3, `edge` reads the certificate and the zone from `global`, and `app.<env>.<domain>` answers through CloudFront                                                                            |
