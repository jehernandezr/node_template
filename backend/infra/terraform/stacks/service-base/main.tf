# What a service needs before it runs: the roles, log groups and security groups of each of its
# components and of its one-off task, and the environment they share. The service stack reads all of it through
# remote state and runs the components; the pipeline runs migrate from migrate_task and the tasks of one_off_tasks,
# each in its phase. The secrets live in secrets.tf.

data "aws_caller_identity" "current" {}

locals {
  svc  = var.service_name
  name = replace(var.service_name, "_", "-")

  # Topics and queues according to the producers and consumer of the exported topology.
  access = try(local.messaging.service_access[local.svc], {
    publish_topics = []
    send_queues    = []
    consume_queues = []
  })
  component_queues = concat([for w in values(var.workers) : w.queue if w.queue != null], [for c in values(var.consumers) : c.queue])

  # Internal routing: each service this one calls, from the callees of the exported topology, is reached the way
  # its API runs. A callee whose API runs on Lambda (lambda_api_services of the platform stack) is invoked
  # directly by its function name; any other one through the base URL of its Lattice service. The services allowed to
  # call this one come from the same topology.
  topology_file    = startswith(var.topology_file, "/") ? var.topology_file : abspath("${path.root}/${var.topology_file}")
  topology         = jsondecode(file(local.topology_file))
  callees          = try(local.topology.callees[local.name], [])
  callers          = sort([for caller, called in try(local.topology.callees, {}) : caller if contains(called, local.name)])
  api_functions    = try(local.platform.internal_api_functions, {})
  function_callees = [for callee in local.callees : callee if contains(keys(local.api_functions), callee)]
  lattice_callees  = [for callee in local.callees : callee if !contains(keys(local.api_functions), callee)]
  internal_api_environment = {
    INTERNAL_API_AUTH          = "iam"
    INTERNAL_API_SIGNER        = "sigv4"
    INTERNAL_API_SIGV4_SERVICE = "vpc-lattice-svcs"
    INTERNAL_API_ROLE_PREFIX   = var.name_prefix
    INTERNAL_API_CALLERS       = join(",", local.callers)
    INTERNAL_API_BASE_URLS     = jsonencode({ for callee in local.lattice_callees : callee => try(local.platform.internal_service_urls[callee], null) })
    INTERNAL_API_FUNCTIONS     = jsonencode({ for callee in local.function_callees : callee => local.api_functions[callee].name })
  }
  # Lattice authorizes a call only when both its auth policies and the caller role allow vpc-lattice-svcs:Invoke, so
  # every role of the service allows it on the Lattice service of each callee it reaches through Lattice, and
  # lambda:InvokeFunction on the function of each callee it invokes directly.
  lattice_invoke_policy = length(local.lattice_callees) == 0 ? {} : {
    lattice-invoke = jsonencode({
      Version = "2012-10-17"
      Statement = [{
        Sid      = "InvokeCallees"
        Effect   = "Allow"
        Action   = "vpc-lattice-svcs:Invoke"
        Resource = [for callee in local.lattice_callees : "${try(local.platform.internal_services[callee].arn, "")}/*"]
      }]
    })
  }
  function_invoke_policy = length(local.function_callees) == 0 ? {} : {
    function-invoke = jsonencode({
      Version = "2012-10-17"
      Statement = [{
        Sid      = "InvokeCalleeFunctions"
        Effect   = "Allow"
        Action   = "lambda:InvokeFunction"
        Resource = [for callee in local.function_callees : local.api_functions[callee].arn]
      }]
    })
  }

  databases  = try(local.data.service_databases[local.svc], null)
  db_roles   = var.database_access ? try(local.data.db_roles[local.svc], null) : null
  db_connect = var.database_access ? try(local.data.db_connect_arns[local.svc], null) : null
  # The saga log is the sagas service's database set: a service that runs sagas connects to it as the sagas roles.
  saga_log_roles   = var.saga_log_access ? try(local.data.db_roles["sagas"], null) : null
  saga_log_connect = var.saga_log_access ? try(local.data.db_connect_arns["sagas"], null) : null
  valkey_user      = try(local.data.valkey.user_names[local.svc], null)
  observability    = local.platform.observability

  # Telemetry in AWS: each process exports OTLP/HTTP straight to OpenObserve, with head sampling per
  # environment; logs and metrics are not sampled. The alarm counters go to stdout as CloudWatch embedded metrics
  # whether OpenObserve exists or not. Without OpenObserve the SDK stays off instead of exporting nowhere.
  trace_sample_ratios = { local = "1", dev = "1", staging = "0.2", prod = "0.05" }
  telemetry_environment = merge(
    { ALARM_METRICS_ENABLED = "true" },
    local.observability == null ? { OTEL_SDK_DISABLED = "true" } : {
      OTEL_EXPORTER_OTLP_ENDPOINT                     = local.observability.otlp_endpoint
      OTEL_TRACES_SAMPLER                             = "parentbased_traceidratio"
      OTEL_TRACES_SAMPLER_ARG                         = local.trace_sample_ratios[var.environment]
    },
  )
  telemetry_secrets = local.observability == null ? {} : { OTEL_EXPORTER_OTLP_HEADERS = local.observability.otlp_headers_value_from }

  # The region this stack serves, by its code in var.regions.
  region_codes = [for code, r in var.regions : code if r.aws_region == var.region]
  region_code  = one(local.region_codes)
  issuer       = try(var.regions[local.region_code].issuer, null)
  regions_json = jsonencode([for code in sort(keys(var.regions)) : {
    code       = code
    apiBaseUrl = var.regions[code].api_base_url
    issuer     = var.regions[code].issuer
  }])

  # The files buckets of the other regions, named as the files-bucket module names them: a tenant that moves to another
  # region takes its bytes there, so the components with files access write to those buckets too.
  other_files_regions = { for code, r in var.regions : code => r.aws_region if r.aws_region != var.region }
  other_files_buckets = { for code, aws_region in local.other_files_regions : code => "${var.name_prefix}-files-${aws_region}-${data.aws_caller_identity.current.account_id}" }
  other_files_policy = length(local.other_files_buckets) == 0 ? null : jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "OtherRegionObjects"
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:GetObjectTagging", "s3:PutObjectTagging"]
        Resource = [for bucket in values(local.other_files_buckets) : "arn:${data.aws_partition.common.partition}:s3:::${bucket}/*"]
      },
      {
        Sid      = "OtherRegionBuckets"
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:GetBucketLocation"]
        Resource = [for bucket in values(local.other_files_buckets) : "arn:${data.aws_partition.common.partition}:s3:::${bucket}"]
      },
      {
        Sid      = "OtherRegionKeys"
        Effect   = "Allow"
        Action   = ["kms:Encrypt", "kms:Decrypt", "kms:GenerateDataKey", "kms:DescribeKey"]
        Resource = [for aws_region in distinct(values(local.other_files_regions)) : "arn:${data.aws_partition.common.partition}:kms:${aws_region}:${data.aws_caller_identity.current.account_id}:key/*"]
        Condition = {
          "ForAnyValue:StringEquals" = { "kms:ResourceAliases" = "alias/${var.name_prefix}-files" }
        }
      },
    ]
  })

  # The one physical instance of the region: RDS Proxy as the primary and the replicas, read directly.
  db_instance = "main"
  db_primary  = { host = local.data.db.proxy_endpoint, port = local.data.db.port }
  db_instances = jsonencode({
    (local.db_instance) = {
      primary  = local.db_primary
      replicas = [for host in local.data.db.reader_endpoints : { host = host, port = local.data.db.port }]
    }
  })
  db_primary_instances = jsonencode({ (local.db_instance) = { primary = local.db_primary, replicas = [] } })

  # Contract with the @platform adapters: the names of these variables are the ones their
  # configuration schemas validate. The service's own variables go first,
  # so they cannot override the contract.
  common_environment = merge(
    var.environment_variables,
    {
      SERVICE_NAME          = local.svc
      DEPLOY_ENVIRONMENT    = var.environment
      MESSAGING_NAME_PREFIX = local.messaging.name_prefix
      # The AWS adapter builds the topic ARNs without calling STS.
      AWS_ACCOUNT_ID = data.aws_caller_identity.current.account_id
      REGIONS        = local.regions_json
      SERVICE_REGION = local.region_code
      AUTH_ISSUER    = local.issuer
      # Every service verifies access tokens with the keys identity serves under the issuer of its region.
      AUTH_JWKS_URL = local.issuer == null ? null : "${local.issuer}/v1/auth/jwks"
    },
    length(var.web_origins) == 0 ? {} : { WEB_ORIGINS = join(",", var.web_origins) },
    # Callers sign with SigV4 and the component role; Lattice verifies them and passes the caller role on.
    local.internal_api_environment,
    local.telemetry_environment,
    # The pool signs an IAM token per connection: the app role writes through RDS Proxy and the reader
    # role reads the replicas. The names are the keys of databaseConfigSchema (database-config.json).
    var.database_access ? {
      DB_AUTH                 = "iam"
      DB_USER                 = try(local.db_roles.app, null)
      DB_READER_USER          = try(local.db_roles.reader, null)
      DB_SSL                  = "true"
      DB_INSTANCES            = local.db_instances
      DB_CATALOG_INSTANCE     = local.db_instance
      DB_CATALOG_NAME         = try(local.databases.catalog, null)
      DB_POOL_MAX             = tostring(var.database_pool_max)
      DB_STATEMENT_TIMEOUT_MS = tostring(var.database_statement_timeout_ms)
      DB_CONNECT_TIMEOUT_MS   = tostring(var.database_connect_timeout_ms)
      # Tenant moves copy in batches; TENANT_MOVE_TARGETS stays unset so each shard's group follows the naming
      # convention of tenant moves.
      TENANT_MOVE_STRATEGY = "batch"
    } : {},
    # The saga log on the same instance, as the sagas app and reader roles (sagaLogConfigSchema).
    var.saga_log_access ? {
      SAGA_LOG_DB_USER             = try(local.saga_log_roles.app, null)
      SAGA_LOG_DB_READER_USER      = try(local.saga_log_roles.reader, null)
      SAGA_LOG_DB_CATALOG_NAME     = try(local.data.service_databases["sagas"].catalog, null)
      SAGA_LOG_DB_CATALOG_INSTANCE = local.db_instance
      SAGA_LOG_DB_INSTANCES        = local.db_instances
    } : {},
    # Serverless Valkey requires TLS and IAM authentication: the client signs a token with its role
    # for VALKEY_CACHE_NAME and connects as VALKEY_USER. The ACL limits keys and channels to
    # VALKEY_KEY_PREFIX. It serves the cluster protocol, so the client is a cluster client.
    local.valkey_user == null ? {} : {
      VALKEY_HOST       = local.data.valkey.endpoint
      VALKEY_PORT       = tostring(local.data.valkey.port)
      VALKEY_CLUSTER    = "true"
      VALKEY_TLS        = "true"
      VALKEY_USER       = local.valkey_user
      VALKEY_AUTH       = "iam-serverless"
      VALKEY_CACHE_NAME = local.data.valkey.cache_name
      VALKEY_KEY_PREFIX = local.svc
    },
  )

  # Node trusts the RDS CA only through NODE_EXTRA_CA_CERTS: the image carries the bundle in its working folder and
  # the Lambda package at its root, which Lambda unpacks into /var/task (artifact-smoke checks both paths).
  rds_ca_bundle = {
    fargate = "/app/rds-ca-bundle.pem"
    lambda  = "/var/task/rds-ca-bundle.pem"
  }

  # Lambda sets AWS_REGION on its own (it is a reserved variable); Fargate does not
  # guarantee it on every platform version.
  fargate_environment = merge(local.common_environment, { AWS_REGION = var.region, NODE_EXTRA_CA_CERTS = local.rds_ca_bundle.fargate })
  lambda_environment = merge(
    local.common_environment,
    { NODE_EXTRA_CA_CERTS = local.rds_ca_bundle.lambda },
    length(local.fargate_secrets) == 0 ? {} : { SECRETS_MAP = jsonencode(local.fargate_secrets) },
  )
  # Only the migrate task connects as the owner role; the other one-off tasks and the components run as
  # the app role. The owner may connect only through RDS Proxy, so the migrate task gets no replica and no reader
  # role: its pools and its shard list stay on the primary. It also gets the shards of db_services, all on the one
  # RDS instance, and registers them in the catalog directory, insert only.
  migrate_environment = merge(
    { for name, value in local.fargate_environment : name => value if !(var.database_access && name == "DB_READER_USER") },
    var.database_access ? {
      DB_USER                 = try(local.db_roles.owner, null)
      DB_INSTANCES            = local.db_primary_instances
      MIGRATE_SHARD_INSTANCES = jsonencode({ for shard in try(local.databases.shards, []) : shard => local.db_instance })
    } : {},
  )

  # --- Components ------------------------------------------------------------------
  # Each component gets only what it uses: the API and realtime do not consume queues, each
  # worker consumes only its own, and files and SES are requested per component. The migrate task reaches the
  # database as the owner role only; the one-off task (seed) reaches it as the app role. Both reach
  # Valkey and publish nothing. A consumer Lambda gets the QUEUE_URL of its queue here, so lambda.consumer knows
  # which queue it handles, and its permission on that queue in the service stack, with its event source mapping.
  components = merge(
    var.api == null ? {} : {
      api = { name = "${local.name}-api", runtime = var.api.runtime, publish = true, queue = null, files = var.api.files_access, ses = var.api.ses_send, sms = var.api.sms_send }
    },
    var.realtime == null ? {} : {
      realtime = { name = "${local.name}-rt", runtime = "fargate", publish = var.realtime.publish, queue = null, files = var.realtime.files_access, ses = var.realtime.ses_send, sms = var.realtime.sms_send }
    },
    { for k, w in var.workers : "worker-${k}" => { name = "${local.name}-${replace(k, "_", "-")}", runtime = "fargate", publish = true, queue = w.queue, files = w.files_access, ses = w.ses_send, sms = w.sms_send } },
    { for k, c in var.consumers : "consumer-${k}" => { name = "${local.name}-${replace(k, "_", "-")}", runtime = "lambda", publish = true, queue = c.queue, files = c.files_access, ses = c.ses_send, sms = c.sms_send } },
    var.long_jobs == null ? {} : {
      long-job = { name = "${local.name}-long-job", runtime = "fargate", publish = true, queue = null, files = var.long_jobs.files_access, ses = false, sms = false }
    },
    { "one-off" = { name = "${local.name}-one-off", runtime = "fargate", publish = false, queue = null, files = false, ses = false, sms = false } },
    { migrate = { name = "${local.name}-migrate", runtime = "fargate", publish = false, queue = null, files = false, ses = false, sms = false } },
  )

  # The tasks the pipeline registers with the new image and runs once, each with its own role and environment.
  one_off_environments = {
    "one-off" = merge(local.fargate_environment, local.keys_environment)
    migrate   = merge(local.migrate_environment, local.keys_environment)
  }

  # SMS straight to a phone number has no ARN, so excluding every topic leaves only that: topics stay under PublishTopics.
  sms_send_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid         = "SendSms"
      Effect      = "Allow"
      Action      = ["sns:Publish"]
      NotResource = ["arn:aws:sns:*:*:*"]
    }]
  })

  publish_statements = concat(
    length(local.access.publish_topics) == 0 ? [] : [{
      Sid      = "PublishTopics"
      Effect   = "Allow"
      Action   = ["sns:Publish"]
      Resource = [for t in local.access.publish_topics : local.messaging.topic_arns[t]]
    }],
    length(local.access.send_queues) == 0 ? [] : [{
      Sid      = "SendQueues"
      Effect   = "Allow"
      Action   = ["sqs:SendMessage", "sqs:GetQueueUrl"]
      Resource = [for q in local.access.send_queues : local.messaging.queue_arns[q]]
    }],
  )

  messaging_statements = {
    for key, c in local.components : key => concat(
      c.publish ? local.publish_statements : [],
      c.queue == null || c.runtime == "lambda" ? [] : [{
        Sid      = "ConsumeQueue"
        Effect   = "Allow"
        Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:ChangeMessageVisibility", "sqs:GetQueueAttributes", "sqs:GetQueueUrl"]
        Resource = [try(local.messaging.queue_arns[c.queue], "")]
      }],
    )
  }

  policies = {
    for key, c in local.components : key => merge(
      length(local.messaging_statements[key]) == 0 ? {} : {
        messaging = jsonencode({
          Version = "2012-10-17"
          Statement = concat(local.messaging_statements[key], [{
            Sid      = "MessagingKey"
            Effect   = "Allow"
            Action   = ["kms:GenerateDataKey", "kms:Decrypt"]
            Resource = local.messaging.kms_key_arn
          }])
        })
      },
      local.valkey_user == null ? {} : {
        valkey-connect = jsonencode({
          Version = "2012-10-17"
          Statement = [{
            Effect   = "Allow"
            Action   = ["elasticache:Connect"]
            Resource = local.data.valkey.connect_resource_arns[local.svc]
          }]
        })
      },
      local.db_connect == null ? {} : {
        database-connect = jsonencode({
          Version = "2012-10-17"
          Statement = [{
            Effect   = "Allow"
            Action   = ["rds-db:connect"]
            Resource = key == "migrate" ? local.db_connect.owner : concat(local.db_connect.app, local.db_connect.reader)
          }]
        })
      },
      local.saga_log_connect == null || key == "migrate" ? {} : {
        saga-log-connect = jsonencode({
          Version = "2012-10-17"
          Statement = [{
            Effect   = "Allow"
            Action   = ["rds-db:connect"]
            Resource = concat(local.saga_log_connect.app, local.saga_log_connect.reader)
          }]
        })
      },
      key == "one-off" && length(var.task_secrets) > 0 ? { task-secrets = local.task_secrets_policy } : {},
      c.files ? { files = try(local.platform.files_bucket.read_write_policy_json, "") } : {},
      c.files && local.other_files_policy != null ? { files-other-regions = local.other_files_policy } : {},
      c.ses ? { ses-send = try(local.platform.ses.send_policy_json, "") } : {},
      c.sms ? { sms-send = local.sms_send_policy } : {},
      key == "migrate" ? {} : local.keys_policy,
      contains(local.long_job_launchers, key) ? local.long_jobs_policy : {},
      local.lattice_invoke_policy,
      local.function_invoke_policy,
      var.task_policies,
    )
  }

  # Variables of one component only: the files bucket where it asked for it, with its malware scan when GuardDuty
  # protects it and the buckets of the other regions, and the queue of a worker or consumer.
  component_environment = {
    for key, c in local.components : key => merge(
      c.files ? { FILES_BUCKET = try(local.platform.files_bucket.name, "") } : {},
      c.files && try(local.platform.files_bucket.malware_protection, false) ? { FILES_MALWARE_SCAN = "guardduty" } : {},
      c.files && length(local.other_files_buckets) > 0 ? { FILES_REGION_BUCKETS = jsonencode(local.other_files_buckets) } : {},
      c.queue == null ? {} : { QUEUE_URL = try(local.messaging.queue_urls[c.queue], "") },
      local.keys_environment,
      contains(local.long_job_launchers, key) ? local.long_jobs_environment : {},
    )
  }

  secret_kms_keys = distinct(concat(
    var.secrets_kms_key_arns,
    [for key in module.secrets_kms : key.arn],
    local.observability == null ? [] : [local.observability.kms_key_arn],
  ))

  # Fargate gets each secret through valueFrom; Lambda gets SECRETS_MAP with the same names and ARNs and reads them
  # at startup, the OpenObserve headers of OTEL_EXPORTER_OTLP_HEADERS included. No database secret: the
  # pool signs IAM tokens with the component role.
  fargate_secrets         = merge(var.secrets, local.stack_secrets, local.telemetry_secrets)
  fargate_execution_reads = values(local.fargate_secrets)
  lambda_secrets          = distinct([for v in values(local.fargate_secrets) : regex("^arn:[^:]+:secretsmanager:[^:]+:[0-9]{12}:secret:[^:]+", v)])
  data_security_group_ids = [local.data.clients_security_group_id]
  running_dropped         = [for key in local.service.components : key if !contains(keys(local.components), key)]
  service_state_found     = local.service.service_name != null
  service_applied         = local.service_state_found || local.previous.service_applied

  component_names_distinct = length(distinct([for c in values(local.components) : c.name])) == length(local.components)

  # One logs CMK per environment for all compute (platform stack).
  logs_kms_key_arn = local.platform.compute_logs_kms_key_arn

  # Outputs one_off_task and migrate_task: what the pipeline needs to register and run each with the new image.
  one_off_tasks = {
    for key, environment in local.one_off_environments : key => {
      cluster_arn        = try(local.platform.ecs_cluster.arn, null)
      subnet_ids         = local.network.private_subnet_ids
      security_group_ids = concat([module.component[key].security_group_id], local.data_security_group_ids)
      task_role_arn      = module.component[key].role_arn
      execution_role_arn = module.component[key].execution_role_arn
      log_group_name     = module.component[key].log_group_name
      cpu                = var.one_off_task.cpu
      memory             = var.one_off_task.memory
      environment        = environment
      secrets            = local.fargate_secrets
    }
  }

  # The tasks of one_off_tasks run on the one-off roles and log group. A task that fills secrets runs before the
  # service configuration is valid, so it gets only the region and the secrets it fills, and no secret: ECS would
  # not start a task whose secret has no value yet.
  named_one_off_tasks = {
    for name, t in var.one_off_tasks : name => merge(local.one_off_tasks["one-off"], {
      phase = t.phase
      fills = { for secret in t.fills : secret => aws_secretsmanager_secret.task[secret].arn }
      }, length(t.fills) == 0 ? {} : {
      environment = merge({ AWS_REGION = var.region }, { for secret in t.fills : "${secret}_SECRET_ARN" => aws_secretsmanager_secret.task[secret].arn })
      secrets     = {}
    })
  }
}

# References to other stacks that variable validation cannot check.
resource "terraform_data" "service_check" {
  input = local.svc

  lifecycle {
    precondition {
      condition     = length(local.region_codes) == 1
      error_message = "The stack region ${var.region} must be the aws_region of exactly one entry of regions in common.tfvars."
    }
    precondition {
      condition     = local.component_names_distinct
      error_message = "Two components share a name: a worker or consumer key cannot repeat another one, nor be api, rt, long-job, one-off or migrate."
    }
    precondition {
      condition     = !local.service_state_found || local.service.service_name == local.svc
      error_message = "The service state at ${local.service_state_key} belongs to another service."
    }
    precondition {
      condition     = local.service_state_found || !local.previous.service_applied
      error_message = "The service stack was applied before, but its state is not found at ${local.service_state_key}, so the components it runs are unknown. Fix the key or the bucket; if the service stack was destroyed on purpose, destroy this stack too."
    }
    precondition {
      condition     = length(local.running_dropped) == 0
      error_message = "The service stack still runs a component this plan removes, and its role and security group cannot go while it runs. Remove it from services/<service>/terraform.tfvars and apply the service stack first, then apply service-base."
    }
    precondition {
      condition     = length(setintersection(keys(var.secrets), keys(local.stack_secrets))) == 0
      error_message = "A variable of secrets is one this stack already creates (generated_secrets, IDENTITY_SIGNING_KEYS)."
    }
    precondition {
      condition     = alltrue([for callee in local.lattice_callees : contains(keys(local.platform.internal_service_urls), callee) && contains(keys(local.platform.internal_services), callee)])
      error_message = "A service this one calls has no VPC Lattice service: add it to services of the platform stack."
    }
    precondition {
      condition     = !can(local.platform.internal_api_functions) || contains(keys(local.api_functions), local.name) == (var.api != null && try(var.api.runtime, "") == "lambda")
      error_message = "lambda_api_services of the platform stack must list exactly the services whose API runs on Lambda: add or remove this service there, so its callers invoke its function or call its Lattice service."
    }
    precondition {
      condition     = alltrue([for w in values(var.workers) : w.queue != null]) || length(local.access.consume_queues) == 0
      error_message = "A worker without queue polls every queue of the contract: give each worker its queue when the service consumes queues."
    }
    precondition {
      condition     = !var.database_access || (local.databases != null && local.db_roles != null && local.db_connect != null)
      error_message = "database_access needs the service in db_services of the data stack."
    }
    precondition {
      condition     = local.valkey_user != null
      error_message = "Every deployed service needs Valkey: add the service to valkey_services of the data stack."
    }
    precondition {
      condition     = length(distinct(local.component_queues)) == length(local.component_queues)
      error_message = "A queue has one consumer: a queue in consumers runs on Lambda and leaves the workers, and no two workers or consumers share one."
    }
    precondition {
      condition     = alltrue([for q in local.component_queues : contains(keys(local.messaging.queue_arns), q)])
      error_message = "A worker or consumer uses a queue that is neither in the topology nor ses-events."
    }
    precondition {
      condition     = !anytrue([for c in values(local.components) : c.files]) || local.platform.files_bucket != null
      error_message = "files_access needs the files bucket (files_cors_allowed_origins in platform)."
    }
    precondition {
      condition     = !anytrue([for c in values(local.components) : c.ses]) || local.platform.ses != null
      error_message = "ses_send needs ses_domain in the platform stack."
    }
  }
}

module "component" {
  for_each = local.components
  source   = "../../modules/component-base"

  name_prefix          = var.name_prefix
  name                 = each.value.name
  runtime              = each.value.runtime
  permissions_boundary = local.pipeline_boundary_arn
  vpc_id               = local.network.vpc_id

  secret_arns            = each.value.runtime == "lambda" ? local.lambda_secrets : local.fargate_execution_reads
  secrets_kms_key_arns   = local.secret_kms_keys
  task_policies          = local.policies[each.key]
  enable_execute_command = each.value.runtime == "fargate" && var.enable_execute_command
  exec_kms_key_arn       = var.enable_execute_command ? try(local.platform.ecs_cluster.kms_key_arn, null) : null
  kms_key_arn            = local.logs_kms_key_arn
  log_retention_days     = var.log_retention_days

  depends_on = [terraform_data.service_check]
}
