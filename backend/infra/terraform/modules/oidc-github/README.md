# oidc-github module

GitHub Actions access to the AWS account through OIDC, without long-lived keys. It creates the roles of the deployment pipeline ([ADR 0043](../../../../../docs/adr/0043-deploy-migrations-and-rollback.md)) and the permission boundary they all carry. The `global` stack wires it and owns the ECR repositories and the artifacts bucket the roles reach.

## What it creates

- OIDC provider for `token.actions.githubusercontent.com`, or reuses an existing one with `existing_provider_arn`.
- The roles. Each trusts one subject claim built from `repo`, `context` and `job_workflow_ref`, the claims the repository's OIDC customization puts in `sub` (see [deploy-and-rollback.md](../../../../../docs/runbooks/deploy-and-rollback.md)):
  - `<name_prefix>-github-deploy`: `environment:<github_environment>` and `deploy.yml` on `main`. Terraform state in `state_bucket` (and its KMS key through S3), push to the repositories in `ecr_repository_arns` without creating any, read and write of the artifacts bucket, and the policies in `deploy_policy_arns`.
  - `<name_prefix>-github-plan`: `environment:<github_environment>-plan` and `deploy.yml` on `main`. Reads the states (plans run with `-lock=false`) and gets the AWS managed `ReadOnlyAccess`; no write action. It also reads the X-Origin-Verify secrets (`<name_prefix>-*/origin-verify`) and decrypts them through Secrets Manager, because the `edge` plan and the `service` plan of a service with real time read that secret and `ReadOnlyAccess` grants neither `secretsmanager:GetSecretValue` nor `kms:Decrypt`.
  - `<name_prefix>-github-pr-plan`, only with `create_pr_plan_role`: `pull_request` and `plan-pr.yml`. Like the plan role without the origin secret, and denied the state objects of `pr_plan_denied_state_keys`, which hold X-Origin-Verify.
  - `<name_prefix>-github-publish`: `environment:<github_environment>` and `mobile-release.yml`. Writes the artifacts bucket with the signed mobile builds.
  - `<name_prefix>-github-web`: `environment:<github_environment>` and `publish-web.yml`. Bucket `<name_prefix>-web-<account>` (upload, object tagging to mark stale release files, removal of source maps), KMS permission only through S3, listing of distributions and CloudFront invalidations.
- `<name_prefix>-github-boundary`, the permission boundary of every role: it denies changing the trust or the boundary of any `<name_prefix>-github-*` role, adding, attaching, removing or detaching a policy of the two plan roles, and changing the boundary policy itself. A change to these roles is applied by an administrator session, not by the pipeline. The boundary does not stop a deploy role whose `deploy_policy_arns` grant IAM writes from creating another role with any trust and no boundary: grant IAM writes there only with a condition that requires `iam:PermissionsBoundary` on `iam:CreateRole`, or not at all.

## Main inputs

| Variable                    | Description                                                                 |
| --------------------------- | --------------------------------------------------------------------------- |
| `name_prefix`               | Prefix of the role and boundary names, for example `node-template-dev`.     |
| `github_repository`         | Repository in the form `owner/name`.                                        |
| `github_environment`        | GitHub environment of the deploy, publish and web roles.                    |
| `workflows`                 | Workflow file each role trusts; the defaults match `.github/workflows`.     |
| `main_branch`               | Branch whose `deploy.yml` the deploy and plan roles trust (`main`).         |
| `create_pr_plan_role`       | Creates the pull request plan role. Only `dev` sets it.                     |
| `pr_plan_denied_state_keys` | State objects the pull request plan role cannot read.                       |
| `create_provider`           | `true` creates the OIDC provider; `false` requires `existing_provider_arn`. |
| `existing_provider_arn`     | ARN of the provider that already exists in the account.                     |
| `state_bucket`              | Bucket of the environment's states.                                         |
| `deploy_policy_arns`        | Managed policies added to the deploy role.                                  |
| `artifacts_bucket_arn`      | Artifacts bucket: the deploy and publish roles write it.                    |
| `artifacts_kms_key_arn`     | CMK of the artifacts bucket.                                                |
| `ecr_repository_arns`       | Repositories the deploy role pushes to.                                     |

## Outputs

`provider_arn`, `deploy_role_arn`, `plan_role_arn`, `pr_plan_role_arn`, `publish_role_arn`, `web_role_arn` and `boundary_arn`. The `global` stack exposes them in `github_oidc`.

## Notes

- There is one OIDC provider per account. If the account already has one, pass its ARN with `create_provider = false`.
- The trusts expect the customized subject claim. Without that customization GitHub sends `repo:<repo>:environment:<env>`, which no role accepts.
- `deploy_policy_arns` is chosen by whoever deploys. The template assumes no scope: without those policies, the deploy role only reaches the state, the repositories and the artifacts. In `staging` and `prod` they must also allow reading the `dev` repositories and Lambda packages that a promotion copies.
- The module grants no application permissions to any service.
