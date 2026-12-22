# Tests for the service-base stack with mocked providers: they touch neither AWS nor the backend.
# Run: terraform init -backend=false && terraform test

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
  mock_resource "aws_secretsmanager_secret" {
    defaults = { arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/identity/secret-AbCdEf" }
  }
}

variables {
  region       = "us-east-1"
  domain       = "example.test"
  regions      = { us = { aws_region = "us-east-1", api_base_url = "https://api.example.test", issuer = "https://api.example.test" } }
  web_origins  = ["https://app.example.test"]
  environment  = "dev"
  name_prefix  = "nt-dev"
  state_bucket = "nt-dev-tfstate"
  service_name = "identity"
  task_secrets = { IDENTITY_SIGNING_KEYS = "ES256 private JWKs" }
}

override_data {
  target = data.terraform_remote_state.network
  values = {
    outputs = {
      vpc_id             = "vpc-0123456789abcdef0"
      private_subnet_ids = ["subnet-0123456789abcdef0", "subnet-0123456789abcdef1"]
    }
  }
}

override_data {
  target = data.terraform_remote_state.platform
  values = {
    outputs = {
      alarm_topic_arn = "arn:aws:sns:us-east-1:123456789012:nt-dev-alarms"
      ecs_cluster     = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev", name = "nt-dev", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
      observability   = null
      http_api = {
        id                       = "abc123"
        execution_arn            = "arn:aws:execute-api:us-east-1:123456789012:abc123"
        endpoint_host            = "abc123.execute-api.us-east-1.amazonaws.com"
        authorizer_id            = "auth01"
        origin_verify_secret_arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev-api/origin-verify-AbCdEf"
        origin_verify_kms_arn    = "arn:aws:kms:us-east-1:123456789012:key/api"
        vpc_link_id              = "vl-0123"
      }
      api_alb      = { listener_arn = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-dev-api/1/2", security_group_id = "sg-0api", arn_suffix = "app/nt-dev-api/1" }
      realtime_alb = { listener_arn = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-dev-rt/1/3", security_group_id = "sg-0rt", dns_name = "rt.example.com", zone_id = "Z1" }
      files_bucket = null
      ses          = null

      compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
      internal_service_urls = {
        agreements    = "https://nt-dev-agreements-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
        billing       = "https://nt-dev-billing-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
        identity      = "https://nt-dev-identity-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
        notifications = "https://nt-dev-notifications-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
        reports       = "https://nt-dev-reports-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
        tasks         = "https://nt-dev-tasks-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
        sagas         = "https://nt-dev-sagas-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
        files         = "https://nt-dev-files-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
        webhooks      = "https://nt-dev-webhooks-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
      }
      internal_services = {
        for service in ["agreements", "billing", "identity", "notifications", "reports", "tasks", "sagas", "files", "webhooks"] : service => {
          id          = "svc-0${service}"
          arn         = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${service}"
          listener_id = "listener-0${service}"
        }
      }
    }
  }
}

override_data {
  target = data.terraform_remote_state.data
  values = {
    outputs = {
      clients_security_group_id = "sg-0clients"
      db = {
        proxy_endpoint   = "nt-dev-proxy.proxy-x.us-east-1.rds.amazonaws.com"
        reader_endpoints = ["nt-dev-postgres-replica-1.x.us-east-1.rds.amazonaws.com"]
        port             = 5432
        kms_key_arn      = "arn:aws:kms:us-east-1:123456789012:key/rds"
      }
      db_roles          = { identity = { owner = "identity_owner", app = "identity_app", reader = "identity_reader" } }
      service_databases = { identity = { shards = ["identity_shard_0", "identity_shard_1"], catalog = "identity_catalog" } }
      db_connect_arns = {
        identity = {
          app    = ["arn:aws:rds-db:us-east-1:123456789012:dbuser:prx-0123456789abcdef0/identity_app"]
          owner  = ["arn:aws:rds-db:us-east-1:123456789012:dbuser:prx-0123456789abcdef0/identity_owner"]
          reader = ["arn:aws:rds-db:us-east-1:123456789012:dbuser:db-REPLICA1/identity_reader"]
        }
      }
      valkey = {
        endpoint   = "nt-dev-valkey.serverless.use1.cache.amazonaws.com"
        cache_name = "nt-dev-valkey"
        port       = 6379
        user_names = { identity = "nt-dev-identity", tasks = "nt-dev-tasks" }
        connect_resource_arns = {
          identity = ["arn:aws:elasticache:us-east-1:123456789012:serverlesscache:nt-dev-valkey"]
          tasks    = ["arn:aws:elasticache:us-east-1:123456789012:serverlesscache:nt-dev-valkey"]
        }
      }
    }
  }
}

override_data {
  target = data.terraform_remote_state.messaging
  values = {
    outputs = {
      name_prefix = "nt-dev"
      kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/messaging"
      topic_arns  = { "identity-events" = "arn:aws:sns:us-east-1:123456789012:nt-dev-identity-events" }
      queue_arns = {
        "identity-commands" = "arn:aws:sqs:us-east-1:123456789012:nt-dev-identity-commands"
        "identity-reports"  = "arn:aws:sqs:us-east-1:123456789012:nt-dev-identity-reports"
      }
      queue_urls = {
        "identity-commands" = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands"
        "identity-reports"  = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-reports"
      }
      queue_names = {
        "identity-commands" = "nt-dev-identity-commands"
        "identity-reports"  = "nt-dev-identity-reports"
      }
      service_access = {
        identity = { publish_topics = ["identity-events"], send_queues = [], consume_queues = ["identity-commands", "identity-reports"] }
      }
    }
  }
}

# The service stack has not been applied yet: it runs nothing.
override_data {
  target = data.terraform_remote_state.service
  values = {
    outputs = { components = [], service_name = null }
  }
}

# The first apply of this stack.
override_data {
  target = data.terraform_remote_state.service_base
  values = {
    outputs = { service_applied = false }
  }
}

run "lambda_api_with_consumer" {
  command = plan

  variables {
    api = { runtime = "lambda" }
    consumers = {
      commands = { queue = "identity-commands" }
    }
  }

  assert {
    condition     = module.component["api"].runtime == "lambda" && module.component["consumer-commands"].runtime == "lambda" && module.component["one-off"].runtime == "fargate"
    error_message = "The Lambda API and the consumers get function roles; the one-off task always runs on Fargate."
  }

  assert {
    condition = (
      local.lambda_environment["DB_AUTH"] == "iam" &&
      local.lambda_environment["DB_USER"] == "identity_app" &&
      local.lambda_environment["DB_READER_USER"] == "identity_reader" &&
      local.lambda_environment["DB_SSL"] == "true" &&
      local.lambda_environment["NODE_EXTRA_CA_CERTS"] == "/var/task/rds-ca-bundle.pem" &&
      local.lambda_environment["DB_CATALOG_NAME"] == "identity_catalog" &&
      local.lambda_environment["DB_CATALOG_INSTANCE"] == "main"
    )
    error_message = "The service signs IAM tokens as its app role, reads the replicas as its reader role over TLS with the RDS CA the Lambda package carries, and finds its own catalog."
  }

  assert {
    condition = jsondecode(local.lambda_environment["DB_INSTANCES"]) == {
      main = {
        primary  = { host = "nt-dev-proxy.proxy-x.us-east-1.rds.amazonaws.com", port = 5432 }
        replicas = [{ host = "nt-dev-postgres-replica-1.x.us-east-1.rds.amazonaws.com", port = 5432 }]
      }
    }
    error_message = "DB_INSTANCES has RDS Proxy as the primary and the replicas, in the shape databaseConfigSchema reads."
  }

  # Guard: the DB_* keys are exactly the keys databaseConfigSchema expects with DB_AUTH=iam, which the contract
  # export writes to database-config.json (nx run contracts-export:export).
  assert {
    condition     = sort([for key in keys(local.lambda_environment) : key if startswith(key, "DB_")]) == sort(jsondecode(file("${path.module}/../../database-config.json")).keys.iam)
    error_message = "The DB_* variables differ from the keys of databaseConfigSchema in database-config.json."
  }

  assert {
    condition     = strcontains(local.policies["api"]["database-connect"], "dbuser:prx-0123456789abcdef0/identity_app") && strcontains(local.policies["api"]["database-connect"], "/identity_reader") && !strcontains(local.policies["api"]["database-connect"], "identity_owner")
    error_message = "The runtime connects as the app role through the proxy and as the reader on the replicas, never as the owner."
  }

  assert {
    condition     = sort(keys(local.fargate_secrets)) == sort(["IDENTITY_SIGNING_KEYS"]) && !contains(keys(local.lambda_environment), "DB_SECRET_ARN")
    error_message = "No component reads a database secret: the pool signs IAM tokens."
  }

  # Contract with the adapters' configuration schemas: changing a name here
  # requires changing it in backend/libs and backend/.env.example too.
  assert {
    condition     = sort(keys(merge(local.lambda_environment, local.component_environment["api"]))) == sort(concat(["ALARM_METRICS_ENABLED", "AUTH_ISSUER", "AUTH_JWKS_URL", "AWS_ACCOUNT_ID", "DB_AUTH", "DB_CATALOG_INSTANCE", "DB_CATALOG_NAME", "DB_CONNECT_TIMEOUT_MS", "DB_INSTANCES", "DB_POOL_MAX", "DB_READER_USER", "DB_SSL", "DB_STATEMENT_TIMEOUT_MS", "DB_USER", "DEPLOY_ENVIRONMENT", "INTERNAL_API_AUTH", "INTERNAL_API_BASE_URLS", "INTERNAL_API_CALLERS", "INTERNAL_API_FUNCTIONS", "INTERNAL_API_ROLE_PREFIX", "INTERNAL_API_SIGNER", "INTERNAL_API_SIGV4_SERVICE", "MESSAGING_NAME_PREFIX", "NODE_EXTRA_CA_CERTS", "OTEL_SDK_DISABLED", "REGIONS", "SECRETS_MAP", "SERVICE_NAME", "SERVICE_REGION", "TENANT_MOVE_STRATEGY", "VALKEY_AUTH", "VALKEY_CACHE_NAME", "VALKEY_CLUSTER", "VALKEY_HOST", "VALKEY_KEY_PREFIX", "VALKEY_PORT", "VALKEY_TLS", "VALKEY_USER", "WEB_ORIGINS"], []))
    error_message = "The Lambda API receives exactly the variables of the adapter contract."
  }

  assert {
    condition     = sort(keys(merge(local.lambda_environment, local.component_environment["consumer-commands"]))) == sort(concat(["ALARM_METRICS_ENABLED", "AUTH_ISSUER", "AUTH_JWKS_URL", "AWS_ACCOUNT_ID", "DB_AUTH", "DB_CATALOG_INSTANCE", "DB_CATALOG_NAME", "DB_CONNECT_TIMEOUT_MS", "DB_INSTANCES", "DB_POOL_MAX", "DB_READER_USER", "DB_SSL", "DB_STATEMENT_TIMEOUT_MS", "DB_USER", "DEPLOY_ENVIRONMENT", "INTERNAL_API_AUTH", "INTERNAL_API_BASE_URLS", "INTERNAL_API_CALLERS", "INTERNAL_API_FUNCTIONS", "INTERNAL_API_ROLE_PREFIX", "INTERNAL_API_SIGNER", "INTERNAL_API_SIGV4_SERVICE", "MESSAGING_NAME_PREFIX", "NODE_EXTRA_CA_CERTS", "OTEL_SDK_DISABLED", "REGIONS", "SECRETS_MAP", "SERVICE_NAME", "SERVICE_REGION", "TENANT_MOVE_STRATEGY", "VALKEY_AUTH", "VALKEY_CACHE_NAME", "VALKEY_CLUSTER", "VALKEY_HOST", "VALKEY_KEY_PREFIX", "VALKEY_PORT", "VALKEY_TLS", "VALKEY_USER", "WEB_ORIGINS"], ["QUEUE_URL"]))
    error_message = "A Lambda consumer receives the same variables as the Lambda API, and the URL of its queue."
  }

  assert {
    condition     = local.component_environment["consumer-commands"]["QUEUE_URL"] == "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands" && output.components["consumer-commands"].queue == "identity-commands"
    error_message = "A Lambda consumer gets the QUEUE_URL of its queue, which lambda.consumer handles, and the service stack reads its queue for its event source mapping."
  }

  assert {
    condition = (
      local.lambda_environment["AWS_ACCOUNT_ID"] == "123456789012" &&
      local.lambda_environment["VALKEY_AUTH"] == "iam-serverless" &&
      local.lambda_environment["VALKEY_TLS"] == "true" &&
      local.lambda_environment["VALKEY_CLUSTER"] == "true" &&
      local.lambda_environment["VALKEY_CACHE_NAME"] == "nt-dev-valkey" &&
      local.lambda_environment["VALKEY_USER"] == "nt-dev-identity" &&
      local.lambda_environment["VALKEY_KEY_PREFIX"] == "identity"
    )
    error_message = "Valkey is used through a cluster client with TLS, an IAM token for the serverless cache and the service prefix, which is the one in its ACL."
  }

  assert {
    condition     = strcontains(local.policies["api"]["messaging"], "nt-dev-identity-events") && !strcontains(local.policies["api"]["messaging"], "sqs:ReceiveMessage")
    error_message = "The API publishes according to producers and does not consume queues."
  }

  assert {
    condition     = !strcontains(local.policies["consumer-commands"]["messaging"], "sqs:ReceiveMessage")
    error_message = "The Lambda consumer gets its queue permission with its event source mapping, not from the service policy."
  }

  assert {
    condition     = module.component["api"].kms_key_arn == "arn:aws:kms:us-east-1:123456789012:key/compute-logs" && output.kms_key_arn == module.component["api"].kms_key_arn
    error_message = "The components use the environment logs CMK instead of creating their own."
  }
}

run "fargate_api_with_realtime_and_workers" {
  command = plan

  variables {
    api      = { runtime = "fargate" }
    realtime = {}
    workers = {
      commands = { queue = "identity-commands" }
      reports  = { queue = "identity-reports" }
    }
  }

  assert {
    condition     = sort(keys(local.fargate_secrets)) == sort(["IDENTITY_SIGNING_KEYS"]) && length(local.fargate_execution_reads) == 1
    error_message = "Fargate receives no database credentials: the pool signs IAM tokens with the task role. Identity's only secret here is its signing keys."
  }

  assert {
    condition     = local.fargate_environment["NODE_EXTRA_CA_CERTS"] == "/app/rds-ca-bundle.pem" && local.fargate_environment["DB_SSL"] == "true"
    error_message = "A Fargate task reaches the database over TLS and trusts the RDS CA the image carries in its working folder."
  }

  assert {
    condition     = sort(keys(merge(local.fargate_environment, local.component_environment["api"]))) == sort(concat(["ALARM_METRICS_ENABLED", "AUTH_ISSUER", "AUTH_JWKS_URL", "AWS_ACCOUNT_ID", "DB_AUTH", "DB_CATALOG_INSTANCE", "DB_CATALOG_NAME", "DB_CONNECT_TIMEOUT_MS", "DB_INSTANCES", "DB_POOL_MAX", "DB_READER_USER", "DB_SSL", "DB_STATEMENT_TIMEOUT_MS", "DB_USER", "DEPLOY_ENVIRONMENT", "INTERNAL_API_AUTH", "INTERNAL_API_BASE_URLS", "INTERNAL_API_CALLERS", "INTERNAL_API_FUNCTIONS", "INTERNAL_API_ROLE_PREFIX", "INTERNAL_API_SIGNER", "INTERNAL_API_SIGV4_SERVICE", "MESSAGING_NAME_PREFIX", "NODE_EXTRA_CA_CERTS", "OTEL_SDK_DISABLED", "REGIONS", "SERVICE_NAME", "SERVICE_REGION", "TENANT_MOVE_STRATEGY", "VALKEY_AUTH", "VALKEY_CACHE_NAME", "VALKEY_CLUSTER", "VALKEY_HOST", "VALKEY_KEY_PREFIX", "VALKEY_PORT", "VALKEY_TLS", "VALKEY_USER", "WEB_ORIGINS"], ["AWS_REGION"]))
    error_message = "The Fargate API receives exactly the variables of the adapter contract."
  }

  assert {
    condition     = sort(keys(merge(local.fargate_environment, local.component_environment["worker-commands"]))) == sort(concat(["ALARM_METRICS_ENABLED", "AUTH_ISSUER", "AUTH_JWKS_URL", "AWS_ACCOUNT_ID", "DB_AUTH", "DB_CATALOG_INSTANCE", "DB_CATALOG_NAME", "DB_CONNECT_TIMEOUT_MS", "DB_INSTANCES", "DB_POOL_MAX", "DB_READER_USER", "DB_SSL", "DB_STATEMENT_TIMEOUT_MS", "DB_USER", "DEPLOY_ENVIRONMENT", "INTERNAL_API_AUTH", "INTERNAL_API_BASE_URLS", "INTERNAL_API_CALLERS", "INTERNAL_API_FUNCTIONS", "INTERNAL_API_ROLE_PREFIX", "INTERNAL_API_SIGNER", "INTERNAL_API_SIGV4_SERVICE", "MESSAGING_NAME_PREFIX", "NODE_EXTRA_CA_CERTS", "OTEL_SDK_DISABLED", "REGIONS", "SERVICE_NAME", "SERVICE_REGION", "TENANT_MOVE_STRATEGY", "VALKEY_AUTH", "VALKEY_CACHE_NAME", "VALKEY_CLUSTER", "VALKEY_HOST", "VALKEY_KEY_PREFIX", "VALKEY_PORT", "VALKEY_TLS", "VALKEY_USER", "WEB_ORIGINS"], ["AWS_REGION", "QUEUE_URL"]))
    error_message = "A worker receives the Fargate variables and the URL of its queue."
  }

  assert {
    condition     = local.component_environment["worker-commands"]["QUEUE_URL"] == "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands"
    error_message = "Each worker gets the URL of its own queue."
  }

  assert {
    condition     = local.fargate_environment["AWS_REGION"] == "us-east-1"
    error_message = "Fargate receives the region."
  }

  assert {
    condition     = !contains(keys(local.policies["realtime"]), "messaging") && !contains(keys(local.policies["api"]), "files")
    error_message = "Realtime neither publishes nor consumes by default, and nobody gets files without asking for them."
  }

  assert {
    condition = (
      strcontains(local.policies["worker-commands"]["messaging"], "nt-dev-identity-commands") &&
      !strcontains(local.policies["worker-commands"]["messaging"], "nt-dev-identity-reports")
    )
    error_message = "Each worker consumes only its own queue."
  }

  assert {
    condition     = output.components["worker-commands"].queue == "identity-commands" && output.components["realtime"].name == "identity-rt" && output.components["worker-reports"].name == "identity-reports"
    error_message = "The service stack reads each component's name and queue from here."
  }
}

run "long_jobs_get_their_task_and_the_launchers_may_start_it" {
  command = plan

  variables {
    api       = { runtime = "fargate" }
    workers   = { commands = { queue = "identity-commands" } }
    long_jobs = { memory = 8192 }
  }

  assert {
    condition     = output.components["long-job"].name == "identity-long-job" && output.long_job_task.family == "nt-dev-identity-long-job" && output.long_job_task.memory == 8192 && output.long_job_task.container == "long-job"
    error_message = "The long job task is a component of its own, and the service stack registers its family with the size asked for."
  }

  assert {
    condition     = sort(local.long_job_launchers) == sort(["api", "worker-commands"])
    error_message = "Every Fargate process that claims long jobs launches their task; the task itself, one-off and migrate do not."
  }

  assert {
    condition = alltrue([for key in ["api", "worker-commands"] : (
      local.component_environment[key]["LONG_JOBS_TASK_DEFINITION"] == "nt-dev-identity-long-job" &&
      local.component_environment[key]["LONG_JOBS_SUBNETS"] != "" &&
      contains(keys(local.component_environment[key]), "LONG_JOBS_SECURITY_GROUPS") &&
      contains(keys(local.component_environment[key]), "LONG_JOBS_CLUSTER") &&
      contains(keys(local.policies[key]), "long-jobs")
    )])
    error_message = "A launcher gets the four LONG_JOBS_* variables and the grant to start the long job task."
  }

  assert {
    condition     = !contains(keys(local.component_environment["long-job"]), "LONG_JOBS_TASK_DEFINITION") && !contains(keys(local.policies["long-job"]), "long-jobs") && !contains(keys(local.policies["migrate"]), "long-jobs")
    error_message = "The long job task and migrate start no long job task."
  }
}

run "without_long_jobs_nobody_launches_a_task" {
  command = plan

  variables {
    workers = { commands = { queue = "identity-commands" } }
  }

  assert {
    condition     = output.long_job_task == null && !contains(keys(output.components), "long-job") && !contains(keys(local.component_environment["worker-commands"]), "LONG_JOBS_CLUSTER") && !contains(keys(local.policies["worker-commands"]), "long-jobs")
    error_message = "Without long_jobs there is no task, no variable and no grant."
  }
}

run "files_only_where_asked" {
  command = plan

  variables {
    api     = { runtime = "fargate", files_access = true }
    workers = { commands = { queue = "identity-commands" } }
  }

  override_data {
    target = data.terraform_remote_state.platform
    values = {
      outputs = {
        alarm_topic_arn = "arn:aws:sns:us-east-1:123456789012:nt-dev-alarms"
        ecs_cluster     = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev", name = "nt-dev", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
        observability   = null
        http_api = {
          id                       = "abc123"
          execution_arn            = "arn:aws:execute-api:us-east-1:123456789012:abc123"
          endpoint_host            = "abc123.execute-api.us-east-1.amazonaws.com"
          authorizer_id            = "auth01"
          origin_verify_secret_arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev-api/origin-verify-AbCdEf"
          origin_verify_kms_arn    = "arn:aws:kms:us-east-1:123456789012:key/api"
          vpc_link_id              = "vl-0123"
        }
        api_alb      = { listener_arn = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-dev-api/1/2", security_group_id = "sg-0api", arn_suffix = "app/nt-dev-api/1" }
        realtime_alb = null
        files_bucket = { name = "nt-dev-files-123456789012", read_write_policy_json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}" }
        ses          = null

        compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        internal_service_urls    = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => "https://nt-dev-${callee}.example.test" }
        internal_services        = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => { id = "svc-0${callee}", arn = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${callee}", listener_id = "listener-0${callee}" } }
      }
    }
  }

  assert {
    condition     = contains(keys(local.policies["api"]), "files") && !contains(keys(local.policies["worker-commands"]), "files")
    error_message = "Only the component that asks for files receives the bucket policy."
  }

  assert {
    condition     = local.component_environment["api"]["FILES_BUCKET"] == "nt-dev-files-123456789012" && !contains(keys(local.component_environment["worker-commands"]), "FILES_BUCKET")
    error_message = "Only the component with files receives FILES_BUCKET."
  }

  assert {
    condition     = !contains(keys(local.component_environment["api"]), "FILES_REGION_BUCKETS") && !contains(keys(local.policies["api"]), "files-other-regions")
    error_message = "With one region there is no other bucket to reach."
  }
}

run "files_reach_the_buckets_of_the_other_regions" {
  command = plan

  variables {
    regions = {
      us = { aws_region = "us-east-1", api_base_url = "https://api.example.test", issuer = "https://api.example.test" }
      co = { aws_region = "sa-east-1", api_base_url = "https://co.api.example.test", issuer = "https://co.api.example.test" }
    }
    api     = { runtime = "fargate", files_access = true }
    workers = { commands = { queue = "identity-commands" } }
  }

  override_data {
    target = data.terraform_remote_state.platform
    values = {
      outputs = {
        alarm_topic_arn = "arn:aws:sns:us-east-1:123456789012:nt-dev-alarms"
        ecs_cluster     = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev", name = "nt-dev", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
        observability   = null
        http_api = {
          id                       = "abc123"
          execution_arn            = "arn:aws:execute-api:us-east-1:123456789012:abc123"
          endpoint_host            = "abc123.execute-api.us-east-1.amazonaws.com"
          authorizer_id            = "auth01"
          origin_verify_secret_arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev-api/origin-verify-AbCdEf"
          origin_verify_kms_arn    = "arn:aws:kms:us-east-1:123456789012:key/api"
          vpc_link_id              = "vl-0123"
        }
        api_alb      = { listener_arn = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-dev-api/1/2", security_group_id = "sg-0api", arn_suffix = "app/nt-dev-api/1" }
        realtime_alb = null
        files_bucket = { name = "nt-dev-files-123456789012", read_write_policy_json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}" }
        ses          = null

        compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        internal_service_urls    = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => "https://nt-dev-${callee}.example.test" }
        internal_services        = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => { id = "svc-0${callee}", arn = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${callee}", listener_id = "listener-0${callee}" } }
      }
    }
  }

  assert {
    condition     = jsondecode(local.component_environment["api"]["FILES_REGION_BUCKETS"]) == { co = "nt-dev-files-sa-east-1-123456789012" } && !contains(keys(local.component_environment["worker-commands"]), "FILES_REGION_BUCKETS")
    error_message = "The component with files receives the bucket of every other region, named as the files-bucket module names it."
  }

  assert {
    condition     = contains(keys(local.policies["api"]), "files-other-regions") && !contains(keys(local.policies["worker-commands"]), "files-other-regions")
    error_message = "Only the component with files may write to the buckets of the other regions."
  }

  assert {
    condition     = jsondecode(local.policies["api"]["files-other-regions"]).Statement[2].Resource == ["arn:aws:kms:sa-east-1:123456789012:key/*"]
    error_message = "The keys of the other regions are reached only in those regions, through the files alias."
  }
}

run "sms_only_where_asked_and_never_to_a_topic" {
  command = plan

  variables {
    api     = { runtime = "fargate", sms_send = true }
    workers = { commands = { queue = "identity-commands" } }
  }

  assert {
    condition     = contains(keys(local.policies["api"]), "sms-send") && !contains(keys(local.policies["worker-commands"]), "sms-send") && !contains(keys(local.policies["migrate"]), "sms-send")
    error_message = "Only the component that asks for SMS may send them."
  }

  assert {
    condition     = jsondecode(local.policies["api"]["sms-send"]).Statement[0].NotResource == ["arn:aws:sns:*:*:*"] && jsondecode(local.policies["api"]["sms-send"]).Statement[0].Action == ["sns:Publish"]
    error_message = "The SMS policy publishes to phone numbers only, never to a topic."
  }
}

run "the_connect_timeout_reaches_every_component" {
  command = plan

  variables {
    api                         = { runtime = "lambda" }
    database_connect_timeout_ms = 2500
  }

  assert {
    condition     = local.lambda_environment["DB_CONNECT_TIMEOUT_MS"] == "2500" && local.fargate_environment["DB_CONNECT_TIMEOUT_MS"] == "2500" && local.migrate_environment["DB_CONNECT_TIMEOUT_MS"] == "2500"
    error_message = "Every component and one-off task gives up a connection after database_connect_timeout_ms."
  }
}

run "a_connect_timeout_below_a_millisecond_is_rejected" {
  command = plan

  variables {
    api                         = { runtime = "lambda" }
    database_connect_timeout_ms = 0
  }

  expect_failures = [var.database_connect_timeout_ms]
}

run "files_need_bucket" {
  command = plan

  variables {
    api = { runtime = "lambda", files_access = true }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_worker_without_queue_runs_the_loops_of_a_service_that_consumes_none" {
  command = plan

  variables {
    service_name    = "tasks"
    database_access = false
    api             = { runtime = "lambda" }
    workers         = { jobs = {} }
  }

  assert {
    condition     = !contains(keys(local.component_environment["worker-jobs"]), "QUEUE_URL") && !strcontains(try(local.policies["worker-jobs"]["messaging"], ""), "sqs:ReceiveMessage")
    error_message = "A worker without queue gets no QUEUE_URL and consumes nothing."
  }
}

run "a_service_without_its_valkey_user_is_rejected" {
  command = plan

  variables {
    service_name    = "billing"
    database_access = false
    api             = { runtime = "lambda" }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_worker_without_queue_is_rejected_where_the_service_consumes_queues" {
  command = plan

  variables {
    workers = { jobs = {} }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_queue_in_consumers_cannot_be_polled_by_a_worker_too" {
  command = plan

  variables {
    workers   = { commands = { queue = "identity-commands" } }
    consumers = { lambda_commands = { queue = "identity-commands" } }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_worker_cannot_take_the_name_of_another_component" {
  command = plan

  variables {
    api     = { runtime = "fargate" }
    workers = { api = { queue = "identity-commands" } }
  }

  expect_failures = [terraform_data.service_check]
}

run "the_api_runtime_is_lambda_or_fargate" {
  command = plan

  variables {
    api = { runtime = "ec2" }
  }

  expect_failures = [var.api]
}

run "a_component_the_service_stack_still_runs_cannot_be_removed" {
  command = plan

  variables {
    api       = { runtime = "lambda" }
    consumers = { commands = { queue = "identity-commands" } }
  }

  override_data {
    target = data.aws_s3_objects.service_states
    values = { keys = ["us-east-1/services/identity/terraform.tfstate"] }
  }

  override_data {
    target = data.terraform_remote_state.service
    values = {
      outputs = { components = ["api", "consumer-commands", "worker-reports"], service_name = "identity" }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_component_the_service_stack_runs_stays_while_it_is_declared" {
  command = plan

  variables {
    api       = { runtime = "fargate" }
    consumers = { commands = { queue = "identity-commands" } }
  }

  override_data {
    target = data.aws_s3_objects.service_states
    values = { keys = ["us-east-1/services/identity/terraform.tfstate"] }
  }

  override_data {
    target = data.terraform_remote_state.service
    values = {
      outputs = { components = ["api", "consumer-commands"], service_name = "identity" }
    }
  }

  assert {
    condition     = length(local.running_dropped) == 0 && module.component["api"].runtime == "fargate"
    error_message = "Switching the runtime of a running component keeps it: only its roles change, and its security group stays."
  }
}

run "the_first_apply_does_not_need_the_service_state" {
  command = plan

  variables {
    api = { runtime = "lambda" }
  }

  assert {
    condition     = !output.service_applied
    error_message = "Before the service stack is applied, service-base records that it has not been."
  }
}

run "a_state_not_yet_in_the_bucket_is_not_read" {
  command = plan

  variables {
    api = { runtime = "lambda" }
  }

  assert {
    condition     = length(data.terraform_remote_state.service) == 0 && length(data.terraform_remote_state.service_base) == 0
    error_message = "Before the first applies, neither state is read: terraform_remote_state fails on a state that does not exist."
  }
}

run "a_found_service_state_is_recorded_as_applied" {
  command = plan

  variables {
    api = { runtime = "lambda" }
  }

  override_data {
    target = data.aws_s3_objects.service_states
    values = { keys = ["us-east-1/services/identity/terraform.tfstate", "us-east-1/services/identity/base/terraform.tfstate"] }
  }

  override_data {
    target = data.terraform_remote_state.service
    values = {
      outputs = { components = ["api"], service_name = "identity" }
    }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = { service_applied = true, service_name = "identity", fargate_environment = { SERVICE_NAME = "identity" } }
    }
  }

  assert {
    condition     = output.service_applied
    error_message = "Once the service state is found, service-base records it, so a later plan cannot lose it unnoticed."
  }
}

run "the_service_state_of_another_service_is_rejected" {
  command = plan

  variables {
    api = { runtime = "lambda" }
  }

  override_data {
    target = data.aws_s3_objects.service_states
    values = { keys = ["us-east-1/services/identity/terraform.tfstate"] }
  }

  override_data {
    target = data.terraform_remote_state.service
    values = {
      outputs = { components = ["api"], service_name = "tasks" }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_service_state_that_is_no_longer_found_is_rejected" {
  command = plan

  variables {
    api = { runtime = "lambda" }
  }

  override_data {
    target = data.aws_s3_objects.service_states
    values = { keys = ["us-east-1/services/identity/base/terraform.tfstate"] }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = { service_applied = true, service_name = "identity", components = ["api"] }
    }
  }

  expect_failures = [terraform_data.service_check]
}

# Applied with the mocked provider, so the role, log group and security group identifiers are known.
run "one_off_task_has_what_the_pipeline_needs_to_run_it" {
  command = apply

  variables {
    api           = { runtime = "fargate" }
    workers       = { commands = { queue = "identity-commands" } }
    one_off_tasks = { signing-keys = { phase = "before_migrate", fills = ["IDENTITY_SIGNING_KEYS"] }, seed = { phase = "after_services" } }
  }

  assert {
    condition = (
      output.one_off_task.cluster_arn == "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev" &&
      output.one_off_task.subnet_ids == ["subnet-0123456789abcdef0", "subnet-0123456789abcdef1"] &&
      output.one_off_task.security_group_ids == [module.component["one-off"].security_group_id, "sg-0clients"]
    )
    error_message = "The one-off task runs on the environment cluster, in the private subnets, with its own security group and the data clients one."
  }

  assert {
    condition = (
      output.one_off_task.task_role_arn == module.component["one-off"].role_arn &&
      output.one_off_task.execution_role_arn == module.component["one-off"].execution_role_arn &&
      output.one_off_task.log_group_name == "/ecs/nt-dev/identity-one-off"
    )
    error_message = "The one-off task has its own task and execution roles and log group."
  }

  assert {
    condition     = output.one_off_task.environment["DB_AUTH"] == "iam" && sort(keys(output.one_off_task.secrets)) == sort(["IDENTITY_SIGNING_KEYS"]) && output.one_off_task.secrets == output.migrate_task.secrets
    error_message = "The one-off task signs an IAM token and gets no database secret; it gets the secrets of task_secrets, like every task of the service."
  }

  assert {
    condition     = output.one_off_task.environment == output.fargate_environment && output.one_off_task.environment["DB_USER"] == "identity_app"
    error_message = "The seed one-off task runs as the app role, with the environment of every Fargate task of the service stack."
  }

  assert {
    condition     = output.one_off_tasks["seed"] == merge(output.one_off_task, { phase = "after_services", fills = {} })
    error_message = "A task that fills nothing runs as the one-off task, with its phase."
  }

  assert {
    condition     = !strcontains(local.policies["one-off"]["database-connect"], "identity_owner") && strcontains(local.policies["one-off"]["database-connect"], "dbuser:prx-0123456789abcdef0/identity_app")
    error_message = "The one-off task never connects as the owner role."
  }

  assert {
    condition     = !contains(keys(local.policies["one-off"]), "messaging") && !contains(keys(local.policies["migrate"]), "messaging")
    error_message = "The one-off and migrate tasks publish and consume nothing."
  }
}

# Applied with the mocked provider, so the role, log group and security group identifiers are known.
run "migrate_task_has_its_own_role_and_connects_as_the_owner" {
  command = apply

  variables {
    api     = { runtime = "fargate" }
    workers = { commands = { queue = "identity-commands" } }
  }

  assert {
    condition = (
      output.migrate_task.task_role_arn == module.component["migrate"].role_arn &&
      output.migrate_task.task_role_arn != output.one_off_task.task_role_arn &&
      output.migrate_task.execution_role_arn == module.component["migrate"].execution_role_arn &&
      output.migrate_task.log_group_name == "/ecs/nt-dev/identity-migrate" &&
      output.migrate_task.security_group_ids == [module.component["migrate"].security_group_id, "sg-0clients"] &&
      output.migrate_task.cluster_arn == output.one_off_task.cluster_arn &&
      output.migrate_task.subnet_ids == output.one_off_task.subnet_ids
    )
    error_message = "The migrate task runs where the one-off task runs, with its own task and execution roles, log group and security group."
  }

  assert {
    condition = (
      output.migrate_task.environment["DB_USER"] == "identity_owner" &&
      merge({ for name, value in output.migrate_task.environment : name => value if name != "MIGRATE_SHARD_INSTANCES" }, {
        DB_USER        = "identity_app"
        DB_READER_USER = "identity_reader"
        DB_INSTANCES   = output.fargate_environment["DB_INSTANCES"]
      }) == output.fargate_environment
    )
    error_message = "Apart from the owner role, the primary-only instances and the shard declaration, the migrate task gets the environment of every Fargate task of the service stack."
  }

  assert {
    condition = (
      jsondecode(output.migrate_task.environment["MIGRATE_SHARD_INSTANCES"]) == {
        identity_shard_0 = "main"
        identity_shard_1 = "main"
      } &&
      !contains(keys(output.fargate_environment), "MIGRATE_SHARD_INSTANCES") &&
      !contains(keys(output.lambda_environment), "MIGRATE_SHARD_INSTANCES")
    )
    error_message = "Only the migrate task gets the shards of db_services, each on the instance of DB_CATALOG_INSTANCE, to register them in the catalog directory."
  }

  assert {
    condition = (
      !contains(keys(output.migrate_task.environment), "DB_READER_USER") &&
      jsondecode(output.migrate_task.environment["DB_INSTANCES"]) == {
        main = {
          primary  = { host = "nt-dev-proxy.proxy-x.us-east-1.rds.amazonaws.com", port = 5432 }
          replicas = []
        }
      }
    )
    error_message = "The migrate task reaches only the primary through RDS Proxy: its owner role has no connect right on the replicas, so it neither reads them nor opens a pool to them."
  }

  assert {
    condition = (
      strcontains(local.policies["migrate"]["database-connect"], "dbuser:prx-0123456789abcdef0/identity_owner") &&
      !strcontains(local.policies["migrate"]["database-connect"], "identity_app") &&
      !strcontains(local.policies["migrate"]["database-connect"], "identity_reader")
    )
    error_message = "The migrate task connects as the owner role only."
  }

  assert {
    condition     = length([for key, p in local.policies : key if strcontains(try(p["database-connect"], ""), "identity_owner")]) == 1
    error_message = "Only the migrate task connects as the owner role."
  }
}

run "one_off_task_carries_the_region_of_the_stack_and_no_move_targets" {
  command = apply

  variables {
    region = "eu-west-1"
    regions = {
      us = { aws_region = "us-east-1", api_base_url = "https://api.example.test", issuer = "https://api.example.test" }
      eu = { aws_region = "eu-west-1", api_base_url = "https://eu.api.example.test", issuer = "https://eu.api.example.test" }
    }
    api = { runtime = "fargate" }
  }

  assert {
    condition = jsondecode(output.one_off_task.environment["REGIONS"]) == [
      { code = "eu", apiBaseUrl = "https://eu.api.example.test", issuer = "https://eu.api.example.test" },
      { code = "us", apiBaseUrl = "https://api.example.test", issuer = "https://api.example.test" },
    ]
    error_message = "REGIONS lists every region of common.tfvars with the code, apiBaseUrl and issuer the code reads."
  }

  assert {
    condition     = output.one_off_task.environment["SERVICE_REGION"] == "eu"
    error_message = "SERVICE_REGION is the code of the stack region."
  }

  assert {
    condition     = output.one_off_task.environment["AUTH_ISSUER"] == "https://eu.api.example.test"
    error_message = "AUTH_ISSUER is the issuer of the stack region, as the regions schema requires."
  }

  assert {
    condition     = output.one_off_task.environment["AUTH_JWKS_URL"] == "https://eu.api.example.test/v1/auth/jwks"
    error_message = "Identity fetches its JWKS under the issuer of the stack region, so a new domain in common.tfvars moves it too."
  }

  assert {
    condition     = output.one_off_task.environment["TENANT_MOVE_STRATEGY"] == "batch"
    error_message = "Tenant moves copy in batches."
  }

  assert {
    condition     = !contains(keys(output.one_off_task.environment), "TENANT_MOVE_TARGETS") && !contains(keys(output.lambda_environment), "TENANT_MOVE_TARGETS")
    error_message = "TENANT_MOVE_TARGETS stays unset, so each shard's group follows the naming convention."
  }
}

run "every_service_receives_its_region_and_issuer" {
  command = plan

  variables {
    task_secrets    = {}
    service_name    = "tasks"
    database_access = false
    api             = { runtime = "lambda" }
  }

  assert {
    condition     = local.lambda_environment["SERVICE_REGION"] == "us" && local.lambda_environment["AUTH_ISSUER"] == "https://api.example.test" && local.lambda_environment["AUTH_JWKS_URL"] == "https://api.example.test/v1/auth/jwks"
    error_message = "Every service gets SERVICE_REGION, AUTH_ISSUER and the AUTH_JWKS_URL of that issuer."
  }

  assert {
    condition     = length(aws_secretsmanager_secret.task) == 0 && output.one_off_tasks == {} && !contains(keys(local.policies["one-off"]), "task-secrets")
    error_message = "A service without one_off_tasks or task_secrets gets no task, no empty secret and no policy to fill one."
  }

  assert {
    condition     = length(module.secrets_kms) == 0 && !contains(keys(local.lambda_environment), "SECRETS_MAP")
    error_message = "A service without secrets gets no secrets key and no SECRETS_MAP."
  }
}

run "a_stack_region_outside_regions_is_rejected" {
  command = plan

  variables {
    region = "eu-west-1"
    api    = { runtime = "lambda" }
  }

  expect_failures = [terraform_data.service_check]
}

run "tenant_move_targets_cannot_be_set" {
  command = plan

  variables {
    environment_variables = { TENANT_MOVE_TARGETS = "{}" }
  }

  expect_failures = [var.environment_variables]
}

run "trusted_proxy_hops_are_rejected" {
  command = plan

  variables {
    environment_variables = { TRUST_PROXY_HOPS = "2" }
  }

  expect_failures = [var.environment_variables]
}

run "the_jwks_url_cannot_be_repeated_in_the_service_values" {
  command = plan

  variables {
    environment_variables = { AUTH_JWKS_URL = "https://api.example.test/v1/auth/jwks" }
  }

  expect_failures = [var.environment_variables]
}

# The KMS key gets its ARN when it is created: the runs below give the secrets key a known ARN during the plan, to
# check the policies that name it. Each secret takes the ARN of the mock_resource defaults.

run "generated_secrets_never_reach_the_plan" {
  command = plan

  variables {
    api               = { runtime = "lambda" }
    generated_secrets = ["IDENTITY_EMAIL_PEPPER", "IDENTITY_DATA_KEY"]
  }

  override_resource {
    target          = aws_secretsmanager_secret.generated
    override_during = plan
    values          = { arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/identity/generated-AbCdEf" }
  }

  override_module {
    target          = module.secrets_kms
    override_during = plan
    outputs         = { arn = "arn:aws:kms:us-east-1:123456789012:key/identity-secrets" }
  }

  assert {
    condition     = alltrue([for version in values(aws_secretsmanager_secret_version.generated) : version.secret_string == null && version.secret_string_wo == null && version.secret_string_wo_version == 1])
    error_message = "A generated value reaches Secrets Manager through a write-only attribute, never through the plan or the state."
  }

  assert {
    condition     = sort(keys(local.fargate_secrets)) == sort(["IDENTITY_DATA_KEY", "IDENTITY_EMAIL_PEPPER", "IDENTITY_SIGNING_KEYS"])
    error_message = "Every component of identity receives its generated secrets and its signing keys."
  }

  assert {
    condition     = sort(keys(jsondecode(local.lambda_environment["SECRETS_MAP"]))) == sort(keys(local.fargate_secrets)) && alltrue([for name, arn in jsondecode(local.lambda_environment["SECRETS_MAP"]) : arn == local.fargate_secrets[name] && contains(local.lambda_secrets, arn)])
    error_message = "A function receives SECRETS_MAP with the same names and ARNs as the Fargate secrets, and component-base grants its role reading them (GetSecretValue on each ARN, BatchGetSecretValue on every resource)."
  }

  assert {
    condition     = aws_secretsmanager_secret.generated["IDENTITY_DATA_KEY"].name == "nt-dev/identity/identity-data-key" && aws_secretsmanager_secret.generated["IDENTITY_DATA_KEY"].kms_key_id == "arn:aws:kms:us-east-1:123456789012:key/identity-secrets"
    error_message = "Each secret is named after the service and its variable and is encrypted with the secrets key of the service."
  }
}

run "a_task_fills_the_empty_secrets_it_names" {
  command = plan

  variables {
    api           = { runtime = "fargate" }
    one_off_tasks = { signing-keys = { phase = "before_migrate", fills = ["IDENTITY_SIGNING_KEYS"] }, seed = { phase = "after_services" } }
  }

  override_module {
    target          = module.secrets_kms
    override_during = plan
    outputs         = { arn = "arn:aws:kms:us-east-1:123456789012:key/identity-secrets" }
  }

  assert {
    condition     = jsonencode(output.one_off_tasks["signing-keys"].environment) == jsonencode({ AWS_REGION = "us-east-1", IDENTITY_SIGNING_KEYS_SECRET_ARN = aws_secretsmanager_secret.task["IDENTITY_SIGNING_KEYS"].arn }) && length(output.one_off_tasks["signing-keys"].secrets) == 0
    error_message = "A task that fills secrets gets only the region and the ARN of each secret it fills, and no secret: ECS would not start it while one is empty."
  }

  assert {
    condition     = output.one_off_tasks["signing-keys"].task_role_arn == output.one_off_task.task_role_arn && output.one_off_tasks["signing-keys"].log_group_name == output.one_off_task.log_group_name && output.one_off_tasks["signing-keys"].phase == "before_migrate" && output.one_off_tasks["signing-keys"].fills == { IDENTITY_SIGNING_KEYS = aws_secretsmanager_secret.task["IDENTITY_SIGNING_KEYS"].arn }
    error_message = "A task that fills secrets runs on the one-off roles and log group, and names the secrets the pipeline checks before running it."
  }

  assert {
    condition = jsondecode(local.policies["one-off"]["task-secrets"]).Statement == [
      {
        Sid      = "FillTaskSecrets"
        Effect   = "Allow"
        Action   = ["secretsmanager:DescribeSecret", "secretsmanager:PutSecretValue"]
        Resource = [aws_secretsmanager_secret.task["IDENTITY_SIGNING_KEYS"].arn]
      },
      {
        Sid      = "EncryptTaskSecrets"
        Effect   = "Allow"
        Action   = ["kms:GenerateDataKey", "kms:Decrypt"]
        Resource = "arn:aws:kms:us-east-1:123456789012:key/identity-secrets"
      },
    ]
    error_message = "The one-off role may describe each empty secret and write its first value, never read it."
  }

  assert {
    condition     = !contains(keys(local.policies["api"]), "task-secrets") && !contains(keys(local.policies["migrate"]), "task-secrets")
    error_message = "Only the one-off role writes the task secrets."
  }

  assert {
    condition     = aws_secretsmanager_secret.task["IDENTITY_SIGNING_KEYS"].name == "nt-dev/identity/identity-signing-keys" && aws_secretsmanager_secret.task["IDENTITY_SIGNING_KEYS"].kms_key_id == "arn:aws:kms:us-east-1:123456789012:key/identity-secrets"
    error_message = "A task secret is named after the service and its variable and is encrypted with the secrets key of the service."
  }
}

run "a_one_off_task_named_migrate_is_rejected" {
  command = plan

  variables {
    one_off_tasks = { migrate = { phase = "after_services" } }
  }

  expect_failures = [var.one_off_tasks]
}

run "a_one_off_task_with_an_unknown_phase_is_rejected" {
  command = plan

  variables {
    one_off_tasks = { seed = { phase = "before_services" } }
  }

  expect_failures = [var.one_off_tasks]
}

run "a_one_off_task_fills_only_task_secrets_and_only_before_migrate" {
  command = plan

  variables {
    one_off_tasks = { seed = { phase = "after_services", fills = ["IDENTITY_SIGNING_KEYS"] }, keys = { phase = "before_migrate", fills = ["OTHER"] } }
  }

  expect_failures = [var.one_off_tasks]
}

run "a_task_secret_cannot_also_be_generated" {
  command = plan

  variables {
    generated_secrets = ["IDENTITY_DATA_KEY"]
    task_secrets      = { IDENTITY_DATA_KEY = "filled by a task" }
  }

  expect_failures = [var.task_secrets]
}

run "web_origins_reach_every_component" {
  command = plan

  variables {
    web_origins = ["https://app.example.test", "https://admin.app.example.test"]
    api         = { runtime = "lambda" }
  }

  assert {
    condition     = local.lambda_environment["WEB_ORIGINS"] == "https://app.example.test,https://admin.app.example.test" && local.fargate_environment["WEB_ORIGINS"] == local.lambda_environment["WEB_ORIGINS"]
    error_message = "Every component receives the web origins of common.tfvars as WEB_ORIGINS."
  }

}

run "web_origins_are_origins" {
  command = plan

  variables {
    web_origins = ["https://app.example.test/"]
  }

  expect_failures = [var.web_origins]
}

run "a_web_origin_with_a_query_is_rejected" {
  command = plan

  variables {
    web_origins = ["https://app.example.test?x"]
  }

  expect_failures = [var.web_origins]
}

run "a_web_origin_with_an_uppercase_host_is_rejected" {
  command = plan

  variables {
    web_origins = ["https://App.Example.test"]
  }

  expect_failures = [var.web_origins]
}

run "a_web_origin_with_credentials_is_rejected" {
  command = plan

  variables {
    web_origins = ["https://user@app.example.test"]
  }

  expect_failures = [var.web_origins]
}

run "a_web_origin_with_its_default_port_is_rejected" {
  command = plan

  variables {
    web_origins = ["https://app.example.test:443"]
  }

  expect_failures = [var.web_origins]
}

run "a_web_origin_with_a_port_above_65535_is_rejected" {
  command = plan

  variables {
    web_origins = ["https://app.example.test:99999"]
  }

  expect_failures = [var.web_origins]
}

run "a_web_origin_with_another_port_is_accepted" {
  command = plan

  variables {
    web_origins = ["https://app.example.test:8443"]
  }

  assert {
    condition     = local.fargate_environment["WEB_ORIGINS"] == "https://app.example.test:8443"
    error_message = "An origin with a non-default port is the origin the browser sends."
  }
}

run "a_deployed_environment_needs_a_web_origin" {
  command = plan

  variables {
    web_origins = []
  }

  expect_failures = [var.web_origins]
}

run "an_external_secret_cannot_take_the_name_of_a_stack_secret" {
  command = plan

  variables {
    secrets = { IDENTITY_SIGNING_KEYS = "arn:aws:secretsmanager:us-east-1:123456789012:secret:keys-AbCdEf" }
  }

  expect_failures = [terraform_data.service_check]
}

run "internal_api_base_urls_hold_exactly_the_callees" {
  command = plan

  variables {
    api = { runtime = "fargate" }
  }

  assert {
    condition = jsondecode(local.fargate_environment["INTERNAL_API_BASE_URLS"]) == {
      for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => "https://nt-dev-${callee}-0a1b.7d67968.vpc-lattice-svcs.us-east-1.on.aws"
    }
    error_message = "INTERNAL_API_BASE_URLS holds the Lattice URL of each callee of topology.json and of nothing else, not even the service itself."
  }

  assert {
    condition     = output.one_off_task.environment["INTERNAL_API_BASE_URLS"] == local.fargate_environment["INTERNAL_API_BASE_URLS"] && output.migrate_task.environment["INTERNAL_API_BASE_URLS"] == local.fargate_environment["INTERNAL_API_BASE_URLS"]
    error_message = "The one-off tasks call the same services with the same URLs."
  }

  assert {
    condition = (
      local.lambda_environment["INTERNAL_API_AUTH"] == "iam" &&
      local.lambda_environment["INTERNAL_API_SIGNER"] == "sigv4" &&
      local.lambda_environment["INTERNAL_API_SIGV4_SERVICE"] == "vpc-lattice-svcs" &&
      local.lambda_environment["INTERNAL_API_ROLE_PREFIX"] == "nt-dev" &&
      local.lambda_environment["INTERNAL_API_CALLERS"] == "agreements,backoffice-api,billing,files,notifications,reports,sagas,tasks,webhooks"
    )
    error_message = "Internal calls are signed with SigV4 for Lattice and authenticated by the caller role, among the services whose callees name this one."
  }
}

run "every_role_may_invoke_exactly_the_lattice_services_of_its_callees" {
  command = plan

  variables {
    api       = { runtime = "fargate" }
    consumers = { commands = { queue = "identity-commands" } }
  }

  assert {
    condition = alltrue([
      for key in ["api", "consumer-commands", "one-off", "migrate"] : jsondecode(local.policies[key]["lattice-invoke"]).Statement == [{
        Sid      = "InvokeCallees"
        Effect   = "Allow"
        Action   = "vpc-lattice-svcs:Invoke"
        Resource = [for callee in ["agreements", "billing", "files", "notifications", "reports", "sagas", "tasks", "webhooks"] : "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${callee}/*"]
      }]
    ])
    error_message = "Lattice authorizes a call only when the caller role also allows vpc-lattice-svcs:Invoke: every task and function role, one-off and migrate included, allows it on the Lattice service of each callee of topology.json and of nothing else."
  }
}

run "a_service_calls_only_its_callees" {
  command = plan

  variables {
    service_name = "tasks"
    api          = { runtime = "lambda" }
  }

  override_data {
    target = data.terraform_remote_state.data
    values = {
      outputs = {
        clients_security_group_id = "sg-0clients"
        db                        = { proxy_endpoint = "p", reader_endpoints = [], port = 5432, kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/rds" }
        db_roles                  = { tasks = { owner = "tasks_owner", app = "tasks_app", reader = "tasks_reader" } }
        service_databases         = { tasks = { shards = ["tasks_shard_0"], catalog = "tasks_catalog" } }
        db_connect_arns           = { tasks = { app = [], owner = [], reader = [] } }
        valkey = {
          endpoint              = "v"
          cache_name            = "nt-dev-valkey"
          port                  = 6379
          user_names            = { tasks = "nt-dev-tasks" }
          connect_resource_arns = { tasks = ["arn:aws:elasticache:us-east-1:123456789012:serverlesscache:nt-dev-valkey"] }
        }
      }
    }
  }

  assert {
    condition     = keys(jsondecode(local.lambda_environment["INTERNAL_API_BASE_URLS"])) == ["billing", "identity"] && local.lambda_environment["INTERNAL_API_CALLERS"] == "backoffice-api,identity,reports,sagas"
    error_message = "tasks gets the URLs of identity and billing only, and admits backoffice-api, identity and reports, which call it."
  }
}

run "a_callee_whose_api_runs_on_lambda_is_invoked_directly" {
  command = plan

  variables {
    api       = { runtime = "fargate" }
    consumers = { commands = { queue = "identity-commands" } }
  }

  override_data {
    target = data.terraform_remote_state.platform
    values = {
      outputs = {
        ecs_cluster              = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev", name = "nt-dev", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
        compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        internal_service_urls    = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => "https://nt-dev-${callee}.example.test" }
        internal_services        = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => { id = "svc-0${callee}", arn = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${callee}", listener_id = "listener-0${callee}" } }
        internal_api_functions   = { tasks = { name = "nt-dev-tasks-api", arn = "arn:aws:lambda:us-east-1:123456789012:function:nt-dev-tasks-api" } }
      }
    }
  }

  assert {
    condition     = jsondecode(local.fargate_environment["INTERNAL_API_FUNCTIONS"]) == { tasks = "nt-dev-tasks-api" } && keys(jsondecode(local.fargate_environment["INTERNAL_API_BASE_URLS"])) == ["agreements", "billing", "files", "notifications", "reports", "sagas", "webhooks"]
    error_message = "A callee whose API runs on Lambda gets its function name in INTERNAL_API_FUNCTIONS and no base URL; the rest keep their Lattice URL."
  }

  assert {
    condition = alltrue([
      for key in ["api", "consumer-commands", "one-off", "migrate"] : (
        jsondecode(local.policies[key]["function-invoke"]).Statement == [{
          Sid      = "InvokeCalleeFunctions"
          Effect   = "Allow"
          Action   = "lambda:InvokeFunction"
          Resource = ["arn:aws:lambda:us-east-1:123456789012:function:nt-dev-tasks-api"]
        }] &&
        !contains(jsondecode(local.policies[key]["lattice-invoke"]).Statement[0].Resource, "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0tasks/*")
      )
    ])
    error_message = "Every role may invoke the API function of a Lambda callee and no longer its Lattice service."
  }
}

run "a_lambda_api_missing_from_lambda_api_services_fails" {
  command = plan

  variables {
    api = { runtime = "lambda" }
  }

  override_data {
    target = data.terraform_remote_state.platform
    values = {
      outputs = {
        ecs_cluster              = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev", name = "nt-dev", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
        compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        internal_service_urls    = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => "https://nt-dev-${callee}.example.test" }
        internal_services        = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => { id = "svc-0${callee}", arn = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${callee}", listener_id = "listener-0${callee}" } }
        internal_api_functions   = { tasks = { name = "nt-dev-tasks-api", arn = "arn:aws:lambda:us-east-1:123456789012:function:nt-dev-tasks-api" } }
      }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_fargate_api_listed_in_lambda_api_services_fails" {
  command = plan

  variables {
    service_name = "tasks"
    api          = { runtime = "fargate" }
  }

  override_data {
    target = data.terraform_remote_state.data
    values = {
      outputs = {
        clients_security_group_id = "sg-0clients"
        db                        = { proxy_endpoint = "p", reader_endpoints = [], port = 5432, kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/rds" }
        db_roles                  = { tasks = { owner = "tasks_owner", app = "tasks_app", reader = "tasks_reader" } }
        service_databases         = { tasks = { shards = ["tasks_shard_0"], catalog = "tasks_catalog" } }
        db_connect_arns           = { tasks = { app = [], owner = [], reader = [] } }
        valkey = {
          endpoint              = "v"
          cache_name            = "nt-dev-valkey"
          port                  = 6379
          user_names            = { tasks = "nt-dev-tasks" }
          connect_resource_arns = { tasks = ["arn:aws:elasticache:us-east-1:123456789012:serverlesscache:nt-dev-valkey"] }
        }
      }
    }
  }

  override_data {
    target = data.terraform_remote_state.platform
    values = {
      outputs = {
        ecs_cluster              = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev", name = "nt-dev", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
        compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        internal_service_urls    = { for callee in ["billing", "identity"] : callee => "https://nt-dev-${callee}.example.test" }
        internal_services        = { for callee in ["billing", "identity"] : callee => { id = "svc-0${callee}", arn = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${callee}", listener_id = "listener-0${callee}" } }
        internal_api_functions   = { tasks = { name = "nt-dev-tasks-api", arn = "arn:aws:lambda:us-east-1:123456789012:function:nt-dev-tasks-api" } }
      }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_callee_without_a_lattice_service_fails" {
  command = plan

  variables {
    api = { runtime = "fargate" }
  }

  override_data {
    target = data.terraform_remote_state.platform
    values = {
      outputs = {
        ecs_cluster              = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev", name = "nt-dev", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
        compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        internal_service_urls    = { billing = "https://nt-dev-billing.example.test" }
      }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "telemetry_goes_straight_to_openobserve_with_head_sampling" {
  command = plan

  variables {
    environment = "staging"
    name_prefix = "nt-staging"
    api         = { runtime = "lambda" }
    workers     = { commands = { queue = "identity-commands" } }
  }

  override_data {
    target = data.terraform_remote_state.platform
    values = {
      outputs = {
        alarm_topic_arn = "arn:aws:sns:us-east-1:123456789012:nt-staging-alarms"
        ecs_cluster     = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-staging", name = "nt-staging", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
        observability = {
          otlp_endpoint           = "http://internal-nt-staging-openobserve-alb.us-east-1.elb.amazonaws.com/api/default"
          otlp_headers_value_from = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-staging-openobserve-root-AbCdEf:OTLP_HEADERS::"
          kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/observability"
          alb_security_group_id   = "sg-0observability"
          alb_port                = 80
          console_url             = "http://internal-nt-staging-openobserve-alb.us-east-1.elb.amazonaws.com"
          service_name            = "openobserve"
        }
        http_api                 = null
        api_alb                  = null
        realtime_alb             = null
        files_bucket             = null
        ses                      = null
        compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        internal_service_urls    = { for callee in ["agreements", "billing", "files", "notifications", "reports", "tasks", "sagas", "webhooks"] : callee => "https://nt-staging-${callee}.example.test" }
        internal_services        = { for callee in ["agreements", "billing", "files", "identity", "notifications", "reports", "sagas", "tasks", "webhooks"] : callee => { id = "svc-0${callee}", arn = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${callee}", listener_id = "listener-0${callee}" } }
      }
    }
  }

  assert {
    condition = (
      local.common_environment["OTEL_EXPORTER_OTLP_ENDPOINT"] == "http://internal-nt-staging-openobserve-alb.us-east-1.elb.amazonaws.com/api/default" &&
      local.common_environment["OTEL_TRACES_SAMPLER"] == "parentbased_traceidratio" &&
      local.common_environment["OTEL_TRACES_SAMPLER_ARG"] == "0.2" &&
      local.common_environment["ALARM_METRICS_ENABLED"] == "true" &&
      !contains(keys(local.common_environment), "OTEL_SDK_DISABLED")
    )
    error_message = "Each process exports OTLP/HTTP straight to OpenObserve, sampling 0.2 of the new traces in staging, and writes its alarm counters."
  }

  assert {
    condition     = local.fargate_secrets["OTEL_EXPORTER_OTLP_HEADERS"] == "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-staging-openobserve-root-AbCdEf:OTLP_HEADERS::" && jsondecode(local.lambda_environment["SECRETS_MAP"])["OTEL_EXPORTER_OTLP_HEADERS"] == local.fargate_secrets["OTEL_EXPORTER_OTLP_HEADERS"]
    error_message = "Fargate receives the OpenObserve headers through valueFrom and Lambda through SECRETS_MAP."
  }

  assert {
    condition     = contains(local.lambda_secrets, "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-staging-openobserve-root-AbCdEf") && contains(local.fargate_execution_reads, local.fargate_secrets["OTEL_EXPORTER_OTLP_HEADERS"]) && contains(local.secret_kms_keys, "arn:aws:kms:us-east-1:123456789012:key/observability")
    error_message = "The Lambda role and the Fargate execution roles may read the OpenObserve headers and decrypt them."
  }
}

run "head_sampling_keeps_every_trace_in_dev_and_one_in_twenty_in_prod" {
  command = plan

  variables {
    environment = "prod"
    name_prefix = "nt-prod"
  }

  assert {
    condition     = local.trace_sample_ratios["dev"] == "1" && local.trace_sample_ratios["staging"] == "0.2" && local.trace_sample_ratios["prod"] == "0.05"
    error_message = "OTEL_TRACES_SAMPLER_ARG is 1.0 in dev, 0.2 in staging and 0.05 in prod."
  }

  assert {
    condition     = local.common_environment["OTEL_SDK_DISABLED"] == "true" && !contains(keys(local.common_environment), "OTEL_EXPORTER_OTLP_ENDPOINT") && !contains(keys(local.fargate_secrets), "OTEL_EXPORTER_OTLP_HEADERS")
    error_message = "Without OpenObserve the SDK stays off instead of exporting nowhere."
  }
}

run "key_grants_reach_every_component_but_migrate" {
  command = apply

  variables {
    api     = { runtime = "fargate" }
    workers = { commands = { queue = "identity-commands" } }
    keys    = { data = true, signing = true }
  }

  assert {
    condition     = alltrue([for key in ["api", "worker-commands", "one-off"] : contains(keys(local.policies[key]), "keys") && length(local.component_environment[key]["KEYS_DATA_KEY_ARN"]) > 0 && length(local.component_environment[key]["KEYS_SIGNING_KEY_ARN"]) > 0])
    error_message = "Every runtime component uses the data and signing keys and knows their ARNs."
  }

  assert {
    condition     = !contains(keys(local.policies["migrate"]), "keys") && length(local.one_off_tasks["migrate"].environment["KEYS_DATA_KEY_ARN"]) > 0 && length(local.one_off_tasks["one-off"].environment["KEYS_SIGNING_KEY_ARN"]) > 0
    error_message = "The one-off tasks validate the service configuration with the key ARNs, and migrate may neither encrypt fields nor sign tokens."
  }

  assert {
    condition = jsondecode(local.policies["api"]["keys"]).Statement == [
      { Sid = "FieldDataKeys", Effect = "Allow", Action = ["kms:GenerateDataKey", "kms:Decrypt"], Resource = module.data_kms[0].arn },
      { Sid = "SignTokens", Effect = "Allow", Action = ["kms:Sign", "kms:GetPublicKey"], Resource = module.signing_kms[0].arn },
    ]
    error_message = "The data key only issues and unwraps data keys, and the signing key only signs and shows its public key."
  }
}

run "no_keys_unless_asked" {
  command = plan

  variables {
    api = { runtime = "fargate" }
  }

  assert {
    condition     = length(module.data_kms) == 0 && length(module.signing_kms) == 0 && !contains(keys(local.policies["api"]), "keys")
    error_message = "A service without keys gets no KMS key and no grant."
  }
}
