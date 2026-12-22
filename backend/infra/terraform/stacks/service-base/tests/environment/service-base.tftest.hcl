# Plans one service-base stack with the real values of an environment and mocked providers. tf-validate.ts runs
# it once per service of each environment with -var-file common.tfvars and -var-file the service's
# base/terraform.tfvars, and puts before it the override_data blocks that EnvironmentMocks
# (backend/infra/scripts/environment-mocks.ts) builds for that environment: the platform outputs follow its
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
    error_message = "A deployed service names its environment and never carries AWS_ENDPOINT_URL: only the runtime.json of the emulator sets it."
  }

  assert {
    condition     = output.fargate_environment["VALKEY_CLUSTER"] == "true" && output.lambda_environment["VALKEY_CLUSTER"] == "true" && output.fargate_environment["VALKEY_TLS"] == "true"
    error_message = "Every service of the environment reaches the serverless cache through a cluster client with TLS."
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
      merge({ for name, value in output.migrate_task.environment : name => value if name != "MIGRATE_SHARD_INSTANCES" && !startswith(name, "KEYS_") }, {
        DB_USER        = output.fargate_environment["DB_USER"]
        DB_READER_USER = output.fargate_environment["DB_READER_USER"]
        DB_INSTANCES   = output.fargate_environment["DB_INSTANCES"]
      }) == output.fargate_environment
    )
    error_message = "The migrate task migrates as the owner role on the primary alone, with the environment every Fargate task of the service gets otherwise, plus the key ARNs."
  }

  assert {
    condition = (
      length(jsondecode(output.migrate_task.environment["MIGRATE_SHARD_INSTANCES"])) > 0 &&
      alltrue([for shard, instance in jsondecode(output.migrate_task.environment["MIGRATE_SHARD_INSTANCES"]) : startswith(shard, "${var.service_name}_shard_") && instance == output.fargate_environment["DB_CATALOG_INSTANCE"]]) &&
      !contains(keys(output.fargate_environment), "MIGRATE_SHARD_INSTANCES")
    )
    error_message = "The migrate task registers every shard of the service on the instance of its catalog, and no other process gets the declaration."
  }

  assert {
    condition     = { for name, value in output.one_off_task.environment : name => value if !startswith(name, "KEYS_") } == output.fargate_environment && output.one_off_task.environment["DB_USER"] == "${var.service_name}_app"
    error_message = "The one-off task runs as the app role, with the Fargate environment plus the key ARNs."
  }

  assert {
    condition     = jsonencode(sort(keys(output.one_off_tasks))) == jsonencode(sort(keys(var.one_off_tasks))) && alltrue([for name, t in output.one_off_tasks : t.phase == var.one_off_tasks[name].phase && jsonencode(sort(keys(t.fills))) == jsonencode(sort(var.one_off_tasks[name].fills))])
    error_message = "Every task of one_off_tasks reaches the pipeline with its phase and the secrets it fills."
  }

  assert {
    condition     = alltrue([for version in values(aws_secretsmanager_secret_version.generated) : version.secret_string == null && version.secret_string_wo_version == 1])
    error_message = "No generated secret value reaches the plan or the state: each one is written once through a write-only attribute."
  }

  assert {
    condition     = var.service_name != "identity" || sort(keys(local.fargate_secrets)) == sort(concat(["IDENTITY_API_KEY_PEPPER", "IDENTITY_DATA_KEY", "IDENTITY_DEVICE_ID_KEY", "IDENTITY_EMAIL_PEPPER", "IDENTITY_SIGNING_KEYS", "IDENTITY_TOKEN_PEPPER"], local.observability == null ? [] : ["OTEL_EXPORTER_OTLP_HEADERS"]))
    error_message = "Identity receives every secret of its configuration from this stack, and the OpenObserve headers when the platform has OpenObserve."
  }

  assert {
    condition     = (local.observability == null) == !contains(keys(local.fargate_secrets), "OTEL_EXPORTER_OTLP_HEADERS") && local.common_environment["ALARM_METRICS_ENABLED"] == "true" && (local.observability == null || local.common_environment["OTEL_TRACES_SAMPLER_ARG"] == local.trace_sample_ratios[var.environment])
    error_message = "Every service exports to OpenObserve with the OTLP headers and the trace ratio of its environment, and writes its alarm counters."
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
    condition     = !contains(keys(var.environment_variables), "AUTH_JWKS_URL")
    error_message = "The tfvars of a service never repeat the JWKS URL."
  }

  assert {
    condition = (
      sort(concat(keys(jsondecode(output.fargate_environment["INTERNAL_API_BASE_URLS"])), keys(jsondecode(output.fargate_environment["INTERNAL_API_FUNCTIONS"])))) == sort(local.callees) &&
      alltrue([for callee, name in jsondecode(output.fargate_environment["INTERNAL_API_FUNCTIONS"]) : endswith(name, "-${callee}-api")]) &&
      output.fargate_environment["INTERNAL_API_AUTH"] == "iam" &&
      output.fargate_environment["INTERNAL_API_SIGNER"] == "sigv4" &&
      !contains(keys(local.fargate_secrets), "INTERNAL_API_SHARED_SECRET")
    )
    error_message = "Each callee of topology.json is in INTERNAL_API_BASE_URLS or, when its API runs on Lambda, in INTERNAL_API_FUNCTIONS with the name of its API function; internal calls use SigV4 and IAM with no shared secret."
  }

  assert {
    condition = alltrue([
      for key in keys(local.components) : length(local.lattice_callees) == 0 ? !contains(keys(local.policies[key]), "lattice-invoke") : sort(jsondecode(local.policies[key]["lattice-invoke"]).Statement[0].Resource) == sort([for callee in local.lattice_callees : "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${replace(callee, "-", "")}/*"])
    ])
    error_message = "Every task and function role allows vpc-lattice-svcs:Invoke on the Lattice service of each callee it calls through Lattice and of nothing else, because Lattice also needs that identity policy."
  }

  assert {
    condition = alltrue([
      for key in keys(local.components) : length(local.function_callees) == 0 ? !contains(keys(local.policies[key]), "function-invoke") : sort(jsondecode(local.policies[key]["function-invoke"]).Statement[0].Resource) == sort([for callee in local.function_callees : "arn:aws:lambda:us-east-1:123456789012:function:${jsondecode(output.fargate_environment["INTERNAL_API_FUNCTIONS"])[callee]}"])
    ])
    error_message = "Every task and function role may invoke the API function of each callee whose API runs on Lambda and no other function."
  }

  assert {
    condition     = length([for key in keys(local.components) : key if startswith(key, "worker-")]) > 0
    error_message = "Every service has a worker for the outbox relay, the jobs and saga recovery."
  }

  assert {
    condition     = var.service_name != "tasks" || (var.environment == "dev") == (var.api.runtime == "lambda")
    error_message = "tasks runs its API on Lambda in dev and on Fargate elsewhere, so both runtimes stay in acceptance."
  }
}
