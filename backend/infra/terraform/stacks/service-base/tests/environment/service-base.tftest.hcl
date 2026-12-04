# Plans one service-base stack with the real values of an environment and mocked providers. tf-validate.mjs runs
# it once per service of each environment with -var-file common.tfvars and -var-file the service's
# base/terraform.tfvars, and puts before it the override_data blocks that EnvironmentMocks
# (backend/infra/scripts/environment-mocks.mjs) builds for that environment: the platform outputs follow its
# platform tfvars, the data outputs its data tfvars, the messaging outputs topology.json and the service outputs
# the components the service's terraform.tfvars runs. A failure here is a contradiction between the service values
# and the other stacks of the same environment.

mock_provider "aws" {
  mock_data "aws_iam_policy_document" {
    defaults = { json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}" }
  }
  mock_data "aws_region" {
    defaults = { region = "us-east-1", name = "us-east-1" }
  }
  mock_data "aws_partition" {
    defaults = { partition = "aws" }
  }
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
}

run "plans_with_the_environment_values" {
  command = plan

  assert {
    condition     = sort([for key in keys(output.one_off_task.environment) : key if startswith(key, "DB_")]) == sort(jsondecode(file("${path.module}/../../database-config.json")).keys.iam)
    error_message = "The one-off task carries exactly the DB_* keys databaseConfigSchema expects with DB_AUTH=iam (database-config.json)."
  }

  assert {
    condition     = output.fargate_environment["DEPLOY_ENVIRONMENT"] == var.environment && !contains(keys(output.fargate_environment), "AWS_ENDPOINT_URL") && !contains(keys(output.lambda_environment), "AWS_ENDPOINT_URL") && !contains(keys(output.one_off_task.environment), "AWS_ENDPOINT_URL")
    error_message = "A deployed service names its environment and never carries AWS_ENDPOINT_URL: only the runtime.json of the emulator sets it (ADR 0046)."
  }

  assert {
    condition     = output.fargate_environment["VALKEY_CLUSTER"] == "true" && output.lambda_environment["VALKEY_CLUSTER"] == "true" && output.fargate_environment["VALKEY_TLS"] == "true"
    error_message = "Every service of the environment reaches the serverless cache through a cluster client with TLS (ADR 0050)."
  }

  assert {
    condition     = output.fargate_environment["DB_SSL"] == "true" && output.fargate_environment["NODE_EXTRA_CA_CERTS"] == "/app/rds-ca-bundle.pem" && output.lambda_environment["NODE_EXTRA_CA_CERTS"] == "/var/task/rds-ca-bundle.pem"
    error_message = "Every service reaches the database over TLS and trusts the RDS CA its image or Lambda package carries."
  }

  assert {
    condition = (
      output.migrate_task.environment["DB_USER"] == "${var.service_name}_owner" &&
      !contains(keys(output.migrate_task.environment), "DB_READER_USER") &&
      alltrue([for instance in values(jsondecode(output.migrate_task.environment["DB_INSTANCES"])) : length(instance.replicas) == 0]) &&
      merge({ for name, value in output.migrate_task.environment : name => value if name != "MIGRATE_SHARD_INSTANCES" }, {
        DB_USER        = output.fargate_environment["DB_USER"]
        DB_READER_USER = output.fargate_environment["DB_READER_USER"]
        DB_INSTANCES   = output.fargate_environment["DB_INSTANCES"]
      }) == output.fargate_environment
    )
    error_message = "The migrate task migrates as the owner role on the primary alone, with the environment every Fargate task of the service gets otherwise (ADR 0041, ADR 0043)."
  }

  assert {
    condition = (
      length(jsondecode(output.migrate_task.environment["MIGRATE_SHARD_INSTANCES"])) > 0 &&
      alltrue([for shard, instance in jsondecode(output.migrate_task.environment["MIGRATE_SHARD_INSTANCES"]) : startswith(shard, "${var.service_name}_shard_") && instance == output.fargate_environment["DB_CATALOG_INSTANCE"]]) &&
      !contains(keys(output.fargate_environment), "MIGRATE_SHARD_INSTANCES")
    )
    error_message = "The migrate task registers every shard of the service on the instance of its catalog, and no other process gets the declaration (ADR 0050)."
  }

  assert {
    condition     = output.one_off_task.environment == output.fargate_environment && output.one_off_task.environment["DB_USER"] == "${var.service_name}_app"
    error_message = "The seed one-off task runs as the app role (ADR 0041)."
  }

  assert {
    condition     = (output.seed_task != null) == (var.service_name == "identity") && (output.signing_keys_task != null) == (var.service_name == "identity")
    error_message = "Only identity gives the pipeline a seed task and a signing-keys task (ADR 0043)."
  }

  assert {
    condition     = alltrue([for version in values(aws_secretsmanager_secret_version.generated) : version.secret_string == null && version.secret_string_wo_version == 1])
    error_message = "No generated secret value reaches the plan or the state: each one is written once through a write-only attribute (ADR 0041)."
  }

  assert {
    condition     = length(aws_secretsmanager_secret.smoke_account) == (var.service_name == "identity" && contains(["dev", "staging"], var.environment) ? 1 : 0) && length(aws_secretsmanager_secret_policy.smoke_account) == length(aws_secretsmanager_secret.smoke_account)
    error_message = "Identity owns the SMOKE_ACCOUNT container, with the policy that lets only the deploy role write it, in dev and staging and never in prod (ADR 0043)."
  }

  assert {
    condition     = var.service_name != "identity" || sort(keys(local.fargate_secrets)) == sort(concat(["IDENTITY_API_KEY_PEPPER", "IDENTITY_DATA_KEY", "IDENTITY_DEVICE_ID_KEY", "IDENTITY_EMAIL_PEPPER", "IDENTITY_SIGNING_KEYS", "IDENTITY_TOKEN_PEPPER"], local.observability == null ? [] : ["OTEL_EXPORTER_OTLP_HEADERS"]))
    error_message = "Identity receives every secret of its configuration from this stack (ADR 0041), and the OpenObserve headers when the platform has OpenObserve (ADR 0046)."
  }

  assert {
    condition     = (local.observability == null) == !contains(keys(local.fargate_secrets), "OTEL_EXPORTER_OTLP_HEADERS") && local.common_environment["ALARM_METRICS_ENABLED"] == "true" && (local.observability == null || local.common_environment["OTEL_TRACES_SAMPLER_ARG"] == local.trace_sample_ratios[var.environment])
    error_message = "Every service exports to OpenObserve with the OTLP headers and the trace ratio of its environment, and writes its alarm counters (ADR 0046)."
  }

  assert {
    condition     = output.fargate_environment["WEB_ORIGINS"] == join(",", var.web_origins)
    error_message = "Every service accepts the web origins of common.tfvars."
  }

  assert {
    condition     = output.fargate_environment["AUTH_JWKS_URL"] == "${output.fargate_environment["AUTH_ISSUER"]}/v1/auth/jwks"
    error_message = "Every service verifies access tokens with the JWKS identity serves under the issuer of its region."
  }

  assert {
    condition = var.service_name != "identity" || (
      output.fargate_environment["WEBAUTHN_ORIGINS"] == join(",", var.web_origins) &&
      output.fargate_environment["WEBAUTHN_RP_ID"] == regex("^https://([^:/]+)", var.web_origins[0])[0] &&
      length(setintersection(keys(var.environment_variables), ["AUTH_JWKS_URL", "WEBAUTHN_ORIGINS", "WEBAUTHN_RP_ID"])) == 0
    )
    error_message = "Identity's WebAuthn hosts follow the web origins of common.tfvars, and its tfvars never repeat them or the JWKS URL."
  }

  assert {
    condition = (
      sort(keys(jsondecode(output.fargate_environment["INTERNAL_API_BASE_URLS"]))) == sort(local.callees) &&
      output.fargate_environment["INTERNAL_API_AUTH"] == "iam" &&
      output.fargate_environment["INTERNAL_API_SIGNER"] == "sigv4" &&
      !contains(keys(local.fargate_secrets), "INTERNAL_API_SHARED_SECRET")
    )
    error_message = "INTERNAL_API_BASE_URLS holds exactly the callees of topology.json, and internal calls use SigV4 and IAM with no shared secret (ADR 0040)."
  }

  assert {
    condition = alltrue([
      for key in keys(local.components) : length(local.callees) == 0 ? !contains(keys(local.policies[key]), "lattice-invoke") : sort(jsondecode(local.policies[key]["lattice-invoke"]).Statement[0].Resource) == sort([for callee in local.callees : "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${replace(callee, "-", "")}/*"])
    ])
    error_message = "Every task and function role allows vpc-lattice-svcs:Invoke on the Lattice service of each callee of topology.json and of nothing else, because Lattice also needs that identity policy (ADR 0040)."
  }

  assert {
    condition     = length([for key in keys(local.components) : key if startswith(key, "worker-")]) > 0
    error_message = "Every service has a worker for the outbox relay, the jobs and saga recovery (ADR 0039)."
  }

  assert {
    condition     = var.service_name != "tasks" || (var.environment == "dev") == (var.api.runtime == "lambda")
    error_message = "tasks runs its API on Lambda in dev and on Fargate elsewhere, so both runtimes stay in acceptance (ADR 0039)."
  }
}
