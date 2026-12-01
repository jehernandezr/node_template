# oidc-github module

GitHub Actions access to the AWS account through OIDC, without long-lived keys. It creates the roles of the deployment pipeline ([ADR 0043](../../../../../docs/adr/0043-deploy-migrations-and-rollback.md)) and the permission boundary they all carry. The `global` stack wires it and owns the ECR repositories and the artifacts bucket the roles reach.

## What it creates

- OIDC provider for `token.actions.githubusercontent.com`, or reuses an existing one with `existing_provider_arn`.
- The roles. Each trusts one subject claim built from `repo`, `context` and `job_workflow_ref`, the claims the repository's OIDC customization puts in `sub` (see [deploy-and-rollback.md](../../../../../docs/runbooks/deploy-and-rollback.md)):
  - `<name_prefix>-github-deploy`: `environment:<github_environment>` and `deploy.yml` on `main`. Terraform state in `state_bucket` (and its KMS key through S3), push to the repositories in `ecr_repository_arns` without creating any, read and write of the artifacts bucket, read of the images and packages of `promotion_source_prefix` that a promotion copies, the deploy policy `<name_prefix>-github-deploy` and the extra policies in `deploy_policy_arns`.
  - `<name_prefix>-github-plan`: `environment:<github_environment>-plan` and `deploy.yml` on `main`. Reads the states (plans run with `-lock=false`) and gets the AWS managed `ReadOnlyAccess`; no write action. It also reads the X-Origin-Verify secrets (`<name_prefix>-*/origin-verify`) and decrypts them through Secrets Manager, because the `edge` plan and the `service` plan of a service with real time read that secret and `ReadOnlyAccess` grants neither `secretsmanager:GetSecretValue` nor `kms:Decrypt`.
  - `<name_prefix>-github-pr-plan`, only with `create_pr_plan_role`: `pull_request` and `plan-pr.yml`. Like the plan role without the origin secret, and denied the state objects of `pr_plan_denied_state_keys`, which hold X-Origin-Verify.
  - `<name_prefix>-github-publish`: `environment:<github_environment>` and `mobile-release.yml` on `main_branch` or a `mobile_release_tags` tag. Writes the artifacts bucket with the signed mobile builds.
  - `<name_prefix>-github-web`: `environment:<github_environment>` and `publish-web.yml` on `main_branch`. Bucket `<name_prefix>-web-<account>` (upload, object tagging to mark stale release files, removal of source maps), KMS permission only through S3, listing of distributions and CloudFront invalidations.
- `<name_prefix>-github-deploy`, the deploy policy, rendered from `policies/deploy-stacks.json.tftpl`: the actions the stacks call on apply and destroy, on resources named under `name_prefix`, or tagged with its `NamePrefix` where the ARN has no name. The actions come from `backend/infra/emulator/deploy-actions.json`, which the simulated deploy records and a reviewed list completes; `deploy-policy.test.mjs` fails when the policy misses one of them or carries a pattern none of them needs, and when a request of an action, built for each resource type the action touches from `backend/infra/emulator/iam-reference.json` with the names and tags of the stacks, is denied: a resource type without tags, such as a KMS alias, must then be named under the prefix. The state, ECR and artifact statements are the inline policy of `policies/deploy-pipeline.json.tftpl`.
- `<name_prefix>-github-boundary`, the permission boundary of every pipeline role and of every role they create, from `policies/boundary.json.tftpl`. It denies changing the trust, the boundary or the policies of any `<name_prefix>-github-*` role and changing the boundary or the deploy policy, so a change to them is applied by an administrator session. It denies creating a role, or giving a role a policy or a boundary, unless the role carries this boundary, attaching a policy other than those of `<name_prefix>-*` and the AWS managed policies the stacks name, removing any role's boundary, and passing a role outside `<name_prefix>-*`. CloudFormation is exempt from these only for the rotation role (`serverlessrepo-<name_prefix>-*`), because the RDS rotation application creates its function role without the boundary; any other role CloudFormation touches meets the same denies. The boundary denies creating or updating a stack, or a Cloud Control resource, directly and admits a change set only from an AWS service and a template of the Serverless Application Repository, which applies only the AWS rotation applications. It also denies creating or empowering IAM users, groups, access keys and login profiles, writing a policy version outside `<name_prefix>-*`, and changing the trust of or assuming a role outside `<name_prefix>-*`, so a role inside the boundary holding broad permissions cannot leave it. The stacks hand the boundary to every role through `local.pipeline_boundary_arn` of `variables_common.tf`.

## Main inputs

| Variable                    | Description                                                                 |
| --------------------------- | --------------------------------------------------------------------------- |
| `name_prefix`               | Prefix of the role and boundary names, for example `node-template-dev`.     |
| `github_repository`         | Repository in the form `owner/name`.                                        |
| `github_environment`        | GitHub environment of the deploy, publish and web roles.                    |
| `workflows`                 | Workflow file each role trusts; the defaults match `.github/workflows`.     |
| `main_branch`               | Branch whose workflows the roles trust (`main`).                            |
| `mobile_release_tags`       | Tag pattern the publish role also trusts (`refs/tags/mobile-v*`).           |
| `promotion_source_prefix`   | `name_prefix` of the environment a promotion copies from (`dev`).           |
| `create_pr_plan_role`       | Creates the pull request plan role. Only `dev` sets it.                     |
| `pr_plan_denied_state_keys` | State objects the pull request plan role cannot read.                       |
| `create_provider`           | `true` creates the OIDC provider; `false` requires `existing_provider_arn`. |
| `existing_provider_arn`     | ARN of the provider that already exists in the account.                     |
| `state_bucket`              | Bucket of the environment's states.                                         |
| `deploy_policy_arns`        | Extra managed policies added to the deploy role, empty by default.          |
| `artifacts_bucket_arn`      | Artifacts bucket: the deploy and publish roles write it.                    |
| `artifacts_kms_key_arn`     | CMK of the artifacts bucket.                                                |
| `ecr_repository_arns`       | Repositories the deploy role pushes to.                                     |

## Outputs

`provider_arn`, `deploy_role_arn`, `plan_role_arn`, `pr_plan_role_arn`, `publish_role_arn`, `web_role_arn` and `boundary_arn`. The `global` stack exposes them in `github_oidc`.

## Notes

- There is one OIDC provider per account. If the account already has one, pass its ARN with `create_provider = false`.
- The trusts expect the customized subject claim. Without that customization GitHub sends `repo:<repo>:environment:<env>`, which no role accepts.
- `deploy_policy_arns` adds policies on top of the deploy policy; the template needs none. An `AccessDenied` on a real apply means an action is missing: add it to the reviewed list of `deploy-actions.json` and to `policies/deploy-stacks.json.tftpl`.
- The module grants no application permissions to any service.
