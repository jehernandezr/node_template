# Tests for the service stack with mocked providers. The service-base outputs come from a mocked remote state: they touch neither AWS nor the backend.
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
  image        = "123456789012.dkr.ecr.us-east-1.amazonaws.com/identity@sha256:0000000000000000000000000000000000000000000000000000000000000000"
  lambda_package = {
    s3_bucket = "nt-dev-artifacts"
    s3_key    = "identity/abc.zip"
  }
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
      realtime_alb = { listener_arn = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-dev-rt/1/3", security_group_id = "sg-0rt", dns_name = "rt.example.com", zone_id = "Z1", origin_host = "realtime-us.dev.example.test" }
      files_bucket = null
      ses          = null

      compute_logs_kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
      lattice                  = { service_network_id = "sn-0123", ecs_infrastructure_role = "arn:aws:iam::123456789012:role/nt-dev-ecs-lattice" }
      internal_services = {
        for service in ["identity", "tasks", "audit"] : service => {
          id          = "svc-0${service}"
          arn         = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${service}"
          listener_id = "listener-0${service}"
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

# identity as service-base defines it with a Fargate API, realtime and two workers.
override_data {
  target = data.terraform_remote_state.service_base
  values = {
    outputs = {
      service_name = "identity"
      components = {
        "api" = {
          name               = "identity-api"
          runtime            = "fargate"
          queue              = null
          role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-api-task"
          role_name          = "nt-dev-identity-api-task"
          execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-api-execution"
          log_group_name     = "/ecs/nt-dev/identity-api"
          security_group_id  = "sg-0identityapi"
          environment        = {}
        }
        "realtime" = {
          name               = "identity-rt"
          runtime            = "fargate"
          queue              = null
          role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-rt-task"
          role_name          = "nt-dev-identity-rt-task"
          execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-rt-execution"
          log_group_name     = "/ecs/nt-dev/identity-rt"
          security_group_id  = "sg-0identityrt"
          environment        = {}
        }
        "worker-commands" = {
          name               = "identity-commands"
          runtime            = "fargate"
          queue              = "identity-commands"
          role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-commands-task"
          role_name          = "nt-dev-identity-commands-task"
          execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-commands-execution"
          log_group_name     = "/ecs/nt-dev/identity-commands"
          security_group_id  = "sg-0identitycommands"
          environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands" }
        }
        "worker-reports" = {
          name               = "identity-reports"
          runtime            = "fargate"
          queue              = "identity-reports"
          role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-reports-task"
          role_name          = "nt-dev-identity-reports-task"
          execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-reports-execution"
          log_group_name     = "/ecs/nt-dev/identity-reports"
          security_group_id  = "sg-0identityreports"
          environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-reports" }
        }
        "one-off" = {
          name               = "identity-one-off"
          runtime            = "fargate"
          queue              = null
          role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-one-off-task"
          role_name          = "nt-dev-identity-one-off-task"
          execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-one-off-execution"
          log_group_name     = "/ecs/nt-dev/identity-one-off"
          security_group_id  = "sg-0identityoneoff"
          environment        = {}
        }
      }
      fargate_environment     = { SERVICE_NAME = "identity", AWS_REGION = "us-east-1", DB_AUTH = "iam" }
      lambda_environment      = { SERVICE_NAME = "identity", DB_AUTH = "iam" }
      fargate_secrets         = { SERVICE_PEPPER = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/identity/pepper-AbCdEf" }
      lambda_secret_arns      = ["arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/identity/pepper-AbCdEf"]
      kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
      data_security_group_ids = ["sg-0clients"]
      enable_execute_command  = false
    }
  }
}

run "reads_the_service_base_outputs_from_remote_state" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/identity/socket.io/*"] }
    workers = {
      commands = {}
      reports  = {}
    }
  }

  assert {
    condition     = length(module.api_lambda) == 0 && length(module.api_fargate) == 1 && length(module.realtime) == 1 && output.api_runtime == "fargate"
    error_message = "The API runtime comes from service-base."
  }

  assert {
    condition     = tolist(local.api_path_patterns) == tolist(["/identity", "/identity/*"])
    error_message = "The internal ALB routes the same prefixes as the API."
  }

  assert {
    condition     = output.alarm_names == sort(["nt-dev-identity-api-5xx-rate", "nt-dev-identity-api-no-healthy-targets", "nt-dev-identity-api-p99-latency", "nt-dev-identity-sagas-awaiting-intervention"])
    error_message = "A service without functions lists only its alarm catalog."
  }

  assert {
    condition     = local.api_alarm_metrics.errors.name == "HTTPCode_Target_5XX_Count" && local.api_alarm_metrics.requests.name == "RequestCount" && local.api_alarm_metrics.latency.name == "TargetResponseTime" && local.api_alarm_metrics.latency.threshold == 2 && local.api_target_dimensions.LoadBalancer == "app/nt-dev-api/1"
    error_message = "A Fargate API alarms on the target group metrics of the internal ALB, its latency in seconds."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.api_no_healthy_targets[0].metric_name == "HealthyHostCount" &&
      aws_cloudwatch_metric_alarm.api_no_healthy_targets[0].statistic == "Minimum" &&
      aws_cloudwatch_metric_alarm.api_no_healthy_targets[0].comparison_operator == "LessThanThreshold" &&
      aws_cloudwatch_metric_alarm.api_no_healthy_targets[0].threshold == 1 &&
      aws_cloudwatch_metric_alarm.api_no_healthy_targets[0].treat_missing_data == "breaching" &&
      aws_cloudwatch_metric_alarm.api_no_healthy_targets[0].dimensions["LoadBalancer"] == "app/nt-dev-api/1"
    )
    error_message = "A Fargate API with no healthy target alarms, because the ALB then answers 5xx itself and the target metrics stop."
  }

  assert {
    condition     = output.ecs_services["api"].task_role_arn == "arn:aws:iam::123456789012:role/nt-dev-identity-api-task" && output.ecs_services["commands"].log_group_name == "/ecs/nt-dev/identity-commands"
    error_message = "Each ECS service runs with the task role and log group of its service-base component."
  }

  assert {
    condition     = output.ecs_services["commands"].target_group_arn == null
    error_message = "A worker has no target group for the pipeline to check."
  }

  assert {
    condition     = module.worker["commands"].service_name == "identity-commands" && module.realtime[0].service_name == "identity-rt"
    error_message = "Each component keeps the name service-base gave its role and log group."
  }

  assert {
    condition     = local.fargate_environment["api"] == { SERVICE_NAME = "identity", AWS_REGION = "us-east-1", DB_AUTH = "iam" }
    error_message = "The API gets the shared Fargate environment of service-base, the one its one-off task gets."
  }

  assert {
    condition     = local.fargate_environment["worker-commands"]["QUEUE_URL"] == "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands" && local.fargate_environment["worker-reports"]["QUEUE_URL"] == "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-reports"
    error_message = "A worker adds the variables of its own component, such as the URL of its queue."
  }

  assert {
    condition     = module.worker["commands"].max_capacity == 4 && module.worker["commands"].min_capacity == 1
    error_message = "A worker with a queue scales on it from one task."
  }
}

run "lambda_api_with_consumer" {
  command = plan

  variables {
    api = { route_prefixes = ["/identity"] }
    consumers = {
      commands = { handler = "lambda.sqsHandler" }
    }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "identity"
        components = {
          "api" = {
            name               = "identity-api"
            runtime            = "lambda"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-api"
            role_name          = "nt-dev-identity-api"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-identity-api"
            security_group_id  = "sg-0identityapi"
            environment        = {}
          }
          "consumer-commands" = {
            name               = "identity-commands"
            runtime            = "lambda"
            queue              = "identity-commands"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-commands"
            role_name          = "nt-dev-identity-commands"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-identity-commands"
            security_group_id  = "sg-0identitycommands"
            environment        = {}
          }
          "one-off" = {
            name               = "identity-one-off"
            runtime            = "fargate"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-one-off-task"
            role_name          = "nt-dev-identity-one-off-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-one-off-execution"
            log_group_name     = "/ecs/nt-dev/identity-one-off"
            security_group_id  = "sg-0identityoneoff"
            environment        = {}
          }
        }
        fargate_environment     = { SERVICE_NAME = "identity", AWS_REGION = "us-east-1", DB_AUTH = "iam" }
        lambda_environment      = { SERVICE_NAME = "identity", DB_AUTH = "iam" }
        fargate_secrets         = { SERVICE_PEPPER = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/identity/pepper-AbCdEf" }
        lambda_secret_arns      = ["arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/identity/pepper-AbCdEf"]
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
      }
    }
  }

  assert {
    condition     = length(module.api_lambda) == 1 && length(module.api_fargate) == 0
    error_message = "The Lambda API does not create an ECS service."
  }

  assert {
    condition     = toset(module.api_routes[0].route_keys) == toset(["ANY /identity", "ANY /identity/{proxy+}"])
    error_message = "Each prefix creates its root and its proxy."
  }

  assert {
    condition     = output.lambda_functions["api"].role_arn == "arn:aws:iam::123456789012:role/nt-dev-identity-api" && output.lambda_functions["commands"].role_arn == "arn:aws:iam::123456789012:role/nt-dev-identity-commands"
    error_message = "The functions run with the roles of service-base."
  }

  assert {
    condition     = local.lambda_environment["consumer-commands"]["DB_AUTH"] == "iam"
    error_message = "The functions get the shared Lambda environment of service-base."
  }

  assert {
    condition = output.alarm_names == sort([
      "nt-dev-identity-api-5xx-rate",
      "nt-dev-identity-api-p99-latency",
      "nt-dev-identity-sagas-awaiting-intervention",
      "nt-dev-identity-api-errors",
      "nt-dev-identity-api-async-dlq-not-empty",
      "nt-dev-identity-commands-errors",
      "nt-dev-identity-commands-async-dlq-not-empty",
    ])
    error_message = "The service lists its alarm catalog and the alarms of each function."
  }

  assert {
    condition = (
      local.api_alarm_metrics.errors.namespace == "Platform" && local.api_alarm_metrics.errors.name == "HttpServerErrors" && local.api_alarm_metrics.errors.dimensions["Service"] == "identity" &&
      local.api_alarm_metrics.requests.name == "Invocations" && local.api_alarm_metrics.latency.name == "Duration" && local.api_alarm_metrics.latency.threshold == 2000 &&
      aws_cloudwatch_metric_alarm.api_p99_latency[0].extended_statistic == "p99" && aws_cloudwatch_metric_alarm.api_5xx_rate[0].threshold == 5
    )
    error_message = "A Lambda API alarms on the HttpServerErrors counter over its invocations and on its p99 duration."
  }

  assert {
    condition     = aws_cloudwatch_metric_alarm.sagas_awaiting_intervention.namespace == "Platform" && aws_cloudwatch_metric_alarm.sagas_awaiting_intervention.metric_name == "SagasAwaitingIntervention" && aws_cloudwatch_metric_alarm.sagas_awaiting_intervention.dimensions["Service"] == "identity" && contains(aws_cloudwatch_metric_alarm.sagas_awaiting_intervention.alarm_actions, "arn:aws:sns:us-east-1:123456789012:nt-dev-alarms")
    error_message = "Every saga that stops for a person alarms through the platform topic."
  }
}

run "a_queue_in_consumers_has_its_event_source_mapping_and_leaves_the_workers" {
  command = plan

  variables {
    workers   = { reports = {} }
    consumers = { commands = {} }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "identity"
        components = {
          "worker-reports" = {
            name               = "identity-reports"
            runtime            = "fargate"
            queue              = "identity-reports"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-reports-task"
            role_name          = "nt-dev-identity-reports-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-reports-execution"
            log_group_name     = "/ecs/nt-dev/identity-reports"
            security_group_id  = "sg-0identityreports"
            environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-reports" }
          }
          "consumer-commands" = {
            name               = "identity-commands"
            runtime            = "lambda"
            queue              = "identity-commands"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-commands"
            role_name          = "nt-dev-identity-commands"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-identity-commands"
            security_group_id  = "sg-0identitycommands"
            environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands" }
          }
        }
        fargate_environment     = { SERVICE_NAME = "identity", AWS_REGION = "us-east-1" }
        lambda_environment      = { SERVICE_NAME = "identity" }
        fargate_secrets         = {}
        lambda_secret_arns      = []
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
      }
    }
  }

  assert {
    condition     = module.consumer["commands"].event_source_queue_arn == "arn:aws:sqs:us-east-1:123456789012:nt-dev-identity-commands" && module.consumer["commands"].handler == "lambda.consumer"
    error_message = "A queue in consumers reaches lambda.consumer through its event source mapping."
  }

  assert {
    condition     = contains(output.component_environment_names["consumer-commands"], "QUEUE_URL") && !contains([for key in keys(module.worker) : local.fargate_environment["worker-${key}"]["QUEUE_URL"]], "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands")
    error_message = "The consumer knows its queue by QUEUE_URL, and no worker polls that queue."
  }
}

run "a_queue_in_consumers_cannot_be_polled_by_a_worker" {
  command = plan

  variables {
    workers   = { commands = {} }
    consumers = { commands = {} }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "identity"
        components = {
          "worker-commands" = {
            name               = "identity-commands-worker"
            runtime            = "fargate"
            queue              = "identity-commands"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-commands-worker-task"
            role_name          = "nt-dev-identity-commands-worker-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-commands-worker-execution"
            log_group_name     = "/ecs/nt-dev/identity-commands-worker"
            security_group_id  = "sg-0identitycommandsworker"
            environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands" }
          }
          "consumer-commands" = {
            name               = "identity-commands"
            runtime            = "lambda"
            queue              = "identity-commands"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-commands"
            role_name          = "nt-dev-identity-commands"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-identity-commands"
            security_group_id  = "sg-0identitycommands"
            environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands" }
          }
        }
        fargate_environment     = { SERVICE_NAME = "identity", AWS_REGION = "us-east-1" }
        lambda_environment      = { SERVICE_NAME = "identity" }
        fargate_secrets         = {}
        lambda_secret_arns      = []
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
      }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_consumer_of_a_fifo_queue_takes_one_message_per_batch" {
  command = plan

  variables {
    workers   = { reports = {} }
    consumers = { commands = { batch_size = 1 } }
  }

  override_data {
    target = data.terraform_remote_state.messaging
    values = {
      outputs = {
        name_prefix = "nt-dev"
        kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/messaging"
        topic_arns  = { "identity-events" = "arn:aws:sns:us-east-1:123456789012:nt-dev-identity-events" }
        queue_arns = {
          "identity-commands" = "arn:aws:sqs:us-east-1:123456789012:nt-dev-identity-commands.fifo"
          "identity-reports"  = "arn:aws:sqs:us-east-1:123456789012:nt-dev-identity-reports"
        }
        queue_urls = {
          "identity-commands" = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands.fifo"
          "identity-reports"  = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-reports"
        }
        queue_names = {
          "identity-commands" = "nt-dev-identity-commands.fifo"
          "identity-reports"  = "nt-dev-identity-reports"
        }
        service_access = {
          identity = { publish_topics = ["identity-events"], send_queues = [], consume_queues = ["identity-commands", "identity-reports"] }
        }
      }
    }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "identity"
        components = {
          "worker-reports" = {
            name               = "identity-reports"
            runtime            = "fargate"
            queue              = "identity-reports"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-reports-task"
            role_name          = "nt-dev-identity-reports-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-reports-execution"
            log_group_name     = "/ecs/nt-dev/identity-reports"
            security_group_id  = "sg-0identityreports"
            environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-reports" }
          }
          "consumer-commands" = {
            name               = "identity-commands"
            runtime            = "lambda"
            queue              = "identity-commands"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-commands"
            role_name          = "nt-dev-identity-commands"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-identity-commands"
            security_group_id  = "sg-0identitycommands"
            environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands" }
          }
        }
        fargate_environment     = { SERVICE_NAME = "identity", AWS_REGION = "us-east-1" }
        lambda_environment      = { SERVICE_NAME = "identity" }
        fargate_secrets         = {}
        lambda_secret_arns      = []
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
      }
    }
  }

  assert {
    condition     = module.consumer["commands"].event_source_queue_arn == "arn:aws:sqs:us-east-1:123456789012:nt-dev-identity-commands.fifo" && module.consumer["commands"].event_source_batch_size == 1
    error_message = "A FIFO queue reaches its consumer one message per batch."
  }
}

run "a_consumer_of_a_fifo_queue_cannot_take_a_batch" {
  command = plan

  variables {
    workers   = { reports = {} }
    consumers = { commands = {} }
  }

  override_data {
    target = data.terraform_remote_state.messaging
    values = {
      outputs = {
        name_prefix = "nt-dev"
        kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/messaging"
        topic_arns  = { "identity-events" = "arn:aws:sns:us-east-1:123456789012:nt-dev-identity-events" }
        queue_arns = {
          "identity-commands" = "arn:aws:sqs:us-east-1:123456789012:nt-dev-identity-commands.fifo"
          "identity-reports"  = "arn:aws:sqs:us-east-1:123456789012:nt-dev-identity-reports"
        }
        queue_urls = {
          "identity-commands" = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands.fifo"
          "identity-reports"  = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-reports"
        }
        queue_names = {
          "identity-commands" = "nt-dev-identity-commands.fifo"
          "identity-reports"  = "nt-dev-identity-reports"
        }
        service_access = {
          identity = { publish_topics = ["identity-events"], send_queues = [], consume_queues = ["identity-commands", "identity-reports"] }
        }
      }
    }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "identity"
        components = {
          "worker-reports" = {
            name               = "identity-reports"
            runtime            = "fargate"
            queue              = "identity-reports"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-reports-task"
            role_name          = "nt-dev-identity-reports-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-identity-reports-execution"
            log_group_name     = "/ecs/nt-dev/identity-reports"
            security_group_id  = "sg-0identityreports"
            environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-reports" }
          }
          "consumer-commands" = {
            name               = "identity-commands"
            runtime            = "lambda"
            queue              = "identity-commands"
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-commands"
            role_name          = "nt-dev-identity-commands"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-identity-commands"
            security_group_id  = "sg-0identitycommands"
            environment        = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/nt-dev-identity-commands" }
          }
        }
        fargate_environment     = { SERVICE_NAME = "identity", AWS_REGION = "us-east-1" }
        lambda_environment      = { SERVICE_NAME = "identity" }
        fargate_secrets         = {}
        lambda_secret_arns      = []
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
      }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_worker_without_queue_runs_exactly_one_task" {
  command = plan

  variables {
    service_name = "tasks"
    api          = { route_prefixes = ["/v1/tasks"] }
    workers      = { jobs = {} }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "tasks"
        components = {
          "api" = {
            name               = "tasks-api"
            runtime            = "lambda"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-tasks-api"
            role_name          = "nt-dev-tasks-api"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-tasks-api"
            security_group_id  = "sg-0tasksapi"
            environment        = {}
          }
          "worker-jobs" = {
            name               = "tasks-jobs"
            runtime            = "fargate"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-tasks-jobs-task"
            role_name          = "nt-dev-tasks-jobs-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-tasks-jobs-execution"
            log_group_name     = "/ecs/nt-dev/tasks-jobs"
            security_group_id  = "sg-0tasksjobs"
            environment        = {}
          }
          "one-off" = {
            name               = "tasks-one-off"
            runtime            = "fargate"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-tasks-one-off-task"
            role_name          = "nt-dev-tasks-one-off-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-tasks-one-off-execution"
            log_group_name     = "/ecs/nt-dev/tasks-one-off"
            security_group_id  = "sg-0tasksoneoff"
            environment        = {}
          }
        }
        fargate_environment     = { SERVICE_NAME = "tasks", AWS_REGION = "us-east-1", DB_AUTH = "iam" }
        lambda_environment      = { SERVICE_NAME = "tasks", DB_AUTH = "iam" }
        fargate_secrets         = { SERVICE_PEPPER = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/tasks/pepper-AbCdEf" }
        lambda_secret_arns      = ["arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/tasks/pepper-AbCdEf"]
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
      }
    }
  }

  assert {
    condition     = module.worker["jobs"].min_capacity == 1 && module.worker["jobs"].max_capacity == 1
    error_message = "A worker without queue runs exactly one task: there is no queue to scale on."
  }
}

run "the_long_job_task_definition_runs_long_job_mjs_with_the_job_environment" {
  command = plan

  variables {
    service_name = "tasks"
    api          = { route_prefixes = ["/v1/tasks"] }
    workers      = { jobs = {} }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "tasks"
        components = {
          "api" = {
            name               = "tasks-api"
            runtime            = "lambda"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-tasks-api"
            role_name          = "nt-dev-tasks-api"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-tasks-api"
            security_group_id  = "sg-0tasksapi"
            environment        = {}
          }
          "worker-jobs" = {
            name               = "tasks-jobs"
            runtime            = "fargate"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-tasks-jobs-task"
            role_name          = "nt-dev-tasks-jobs-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-tasks-jobs-execution"
            log_group_name     = "/ecs/nt-dev/tasks-jobs"
            security_group_id  = "sg-0tasksjobs"
            environment        = {}
          }
          "long-job" = {
            name               = "tasks-long-job"
            runtime            = "fargate"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-tasks-long-job-task"
            role_name          = "nt-dev-tasks-long-job-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-tasks-long-job-execution"
            log_group_name     = "/ecs/nt-dev/tasks-long-job"
            security_group_id  = "sg-0taskslongjob"
            environment        = { FILES_BUCKET = "nt-dev-files" }
          }
          "one-off" = {
            name               = "tasks-one-off"
            runtime            = "fargate"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-tasks-one-off-task"
            role_name          = "nt-dev-tasks-one-off-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-tasks-one-off-execution"
            log_group_name     = "/ecs/nt-dev/tasks-one-off"
            security_group_id  = "sg-0tasksoneoff"
            environment        = {}
          }
        }
        fargate_environment     = { SERVICE_NAME = "tasks", AWS_REGION = "us-east-1", DB_AUTH = "iam" }
        lambda_environment      = { SERVICE_NAME = "tasks", DB_AUTH = "iam" }
        fargate_secrets         = { SERVICE_PEPPER = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/tasks/pepper-AbCdEf" }
        lambda_secret_arns      = ["arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/tasks/pepper-AbCdEf"]
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
        long_job_task           = { family = "nt-dev-tasks-long-job", cpu = 2048, memory = 8192, container = "long-job" }
      }
    }
  }

  assert {
    condition = (
      aws_ecs_task_definition.long_job[0].family == "nt-dev-tasks-long-job" &&
      aws_ecs_task_definition.long_job[0].memory == "8192" &&
      aws_ecs_task_definition.long_job[0].task_role_arn == "arn:aws:iam::123456789012:role/nt-dev-tasks-long-job-task"
    )
    error_message = "The long job task definition takes the family, size and role that service-base gives it."
  }

  assert {
    condition = (
      jsondecode(aws_ecs_task_definition.long_job[0].container_definitions)[0].name == "long-job" &&
      jsondecode(aws_ecs_task_definition.long_job[0].container_definitions)[0].command == ["node", "long-job.mjs"] &&
      contains([for e in jsondecode(aws_ecs_task_definition.long_job[0].container_definitions)[0].environment : e.name], "FILES_BUCKET") &&
      contains([for e in jsondecode(aws_ecs_task_definition.long_job[0].container_definitions)[0].environment : e.name], "DB_AUTH")
    )
    error_message = "Its container, named as the launcher overrides it, runs long-job.mjs with the Fargate and component variables."
  }

  assert {
    condition     = contains(output.components, "long-job")
    error_message = "service-base keeps the long job component while its task definition is registered here."
  }
}

run "a_service_alarm_counter_alarms_on_any_count" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/identity/socket.io/*"] }
    workers = {
      commands = {}
      reports  = {}
    }
    alarms = { counters = ["UnexpectedPayments"] }
  }

  assert {
    condition     = contains(output.alarm_names, "nt-dev-identity-unexpected-payments") && aws_cloudwatch_metric_alarm.counter["UnexpectedPayments"].namespace == "Platform" && aws_cloudwatch_metric_alarm.counter["UnexpectedPayments"].metric_name == "UnexpectedPayments" && aws_cloudwatch_metric_alarm.counter["UnexpectedPayments"].dimensions["Service"] == "identity" && aws_cloudwatch_metric_alarm.counter["UnexpectedPayments"].threshold == 0 && contains(aws_cloudwatch_metric_alarm.counter["UnexpectedPayments"].alarm_actions, "arn:aws:sns:us-east-1:123456789012:nt-dev-alarms")
    error_message = "Each alarm counter the service declares alarms through the platform topic on its first count."
  }
}

run "an_unknown_alarm_counter_is_rejected" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/identity/socket.io/*"] }
    workers = {
      commands = {}
      reports  = {}
    }
    alarms = { counters = ["Invented"] }
  }

  expect_failures = [var.alarms]
}

run "a_component_missing_from_service_base_is_rejected" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/identity/socket.io/*"] }
    workers = {
      commands = {}
      reports  = {}
      ghost    = {}
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_component_service_base_still_defines_can_stop_running_here_first" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/identity/socket.io/*"] }
    workers  = { commands = {} }
  }

  assert {
    condition     = tolist(keys(module.worker)) == tolist(["commands"]) && tolist(output.components) == tolist(["api", "realtime", "worker-commands"])
    error_message = "A component is removed here before service-base drops its role and security group, and the stack outputs what it still runs."
  }
}

run "the_service_base_of_another_service_is_rejected" {
  command = plan

  variables {
    service_name = "tasks"
    api          = { route_prefixes = ["/identity"] }
    realtime     = { path_patterns = ["/identity/socket.io/*"] }
    workers = {
      commands = {}
      reports  = {}
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "listener_priorities_come_from_the_fixed_registry" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/identity/socket.io/*"] }
    workers = {
      commands = {}
      reports  = {}
    }
  }

  assert {
    condition     = local.listener_priorities == jsondecode(file("../../listener-priorities.json")) && local.listener_priorities["identity"] == 20
    error_message = "Each service takes its own entry of listener-priorities.json, which does not move when another service is added."
  }

  assert {
    condition     = length(distinct(values(local.listener_priorities))) == length(local.listener_priorities) && alltrue([for priority in values(local.listener_priorities) : priority >= 1 && priority <= 50000 && floor(priority) == priority])
    error_message = "No two services share a listener priority, and each one is an integer from 1 to 50000, as ALB requires."
  }

  assert {
    condition     = module.api_fargate[0].listener_rule_priority == 20 && module.realtime[0].listener_rule_priority == 20
    error_message = "The API and realtime rules of identity use its registry priority, each on its own listener."
  }
}

run "a_service_without_a_registry_entry_has_no_listener_priority" {
  command = plan

  variables {
    service_name = "audit"
    api          = { route_prefixes = ["/audit"] }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "audit"
        components = {
          "api" = {
            name               = "audit-api"
            runtime            = "fargate"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-audit-api-task"
            role_name          = "nt-dev-audit-api-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-audit-api-execution"
            log_group_name     = "/ecs/nt-dev/audit-api"
            security_group_id  = "sg-0auditapi"
            environment        = {}
          }
          "one-off" = {
            name               = "audit-one-off"
            runtime            = "fargate"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-audit-one-off-task"
            role_name          = "nt-dev-audit-one-off-task"
            execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-audit-one-off-execution"
            log_group_name     = "/ecs/nt-dev/audit-one-off"
            security_group_id  = "sg-0auditoneoff"
            environment        = {}
          }
        }
        fargate_environment     = { SERVICE_NAME = "audit", AWS_REGION = "us-east-1", DB_AUTH = "iam" }
        lambda_environment      = { SERVICE_NAME = "audit", DB_AUTH = "iam" }
        fargate_secrets         = { SERVICE_PEPPER = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/audit/pepper-AbCdEf" }
        lambda_secret_arns      = ["arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-dev/audit/pepper-AbCdEf"]
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
      }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_worker_cannot_scale_to_zero" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/identity/socket.io/*"] }
    workers = {
      commands = { min_capacity = 0 }
      reports  = {}
    }
  }

  expect_failures = [var.workers]
}

run "route_prefixes_never_expose_the_internal_api" {
  command = plan

  variables {
    api = { route_prefixes = ["/v1/identity", "/internal/calls"] }
  }

  expect_failures = [var.api]
}

run "realtime_paths_never_expose_the_internal_api" {
  command = plan

  variables {
    realtime = { path_patterns = ["/internal/*"] }
  }

  expect_failures = [var.realtime]
}

run "a_realtime_wildcard_from_the_root_would_reach_the_internal_api" {
  command = plan

  variables {
    realtime = { path_patterns = ["/*"] }
  }

  expect_failures = [var.realtime]
}

run "a_realtime_pattern_that_starts_with_a_wildcard_would_reach_the_internal_api" {
  command = plan

  variables {
    realtime = { path_patterns = ["*/stream"] }
  }

  expect_failures = [var.realtime]
}

run "a_realtime_wildcard_inside_the_internal_prefix_would_reach_the_internal_api" {
  command = plan

  variables {
    realtime = { path_patterns = ["/in*"] }
  }

  expect_failures = [var.realtime]
}

run "a_realtime_rule_on_the_root_path_is_rejected" {
  command = plan

  variables {
    realtime = { path_patterns = ["/"] }
  }

  expect_failures = [var.realtime]
}

run "a_realtime_rule_with_only_a_host_would_route_every_path_of_that_host" {
  command = plan

  variables {
    realtime = { host_headers = ["rt.example.test"] }
  }

  expect_failures = [var.realtime]
}

run "a_route_prefix_on_the_root_would_reach_the_internal_api" {
  command = plan

  variables {
    api = { route_prefixes = ["/"] }
  }

  expect_failures = [var.api]
}

run "realtime_paths_outside_the_internal_api_are_accepted" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/identity/stream", "/socket.io/*"], host_headers = ["rt.example.test"] }
    workers = {
      commands = {}
      reports  = {}
    }
  }

  assert {
    condition     = length(module.realtime) == 1
    error_message = "Patterns with a fixed prefix outside /internal reach the realtime rule."
  }
}

run "a_fargate_api_joins_its_lattice_service_for_internal_calls" {
  command = plan

  variables {
    api = { route_prefixes = ["/identity"] }
  }

  assert {
    condition     = aws_vpclattice_target_group.internal_api[0].type == "IP" && aws_vpclattice_target_group.internal_api[0].config[0].port == 3001 && aws_vpclattice_target_group.internal_api[0].config[0].vpc_identifier == "vpc-0123456789abcdef0"
    error_message = "A Fargate API gets an IP target group on its Lattice target port, not its container port, in the VPC."
  }

  assert {
    condition     = aws_vpclattice_target_group.internal_api[0].name == "nt-dev-identity-api-ip-b19c91c1"
    error_message = "The target group name ends in its target type and a hash of the settings that force its replacement."
  }

  assert {
    condition = (
      aws_vpclattice_listener_rule.internal_api[0].service_identifier == "svc-0identity" &&
      aws_vpclattice_listener_rule.internal_api[0].listener_identifier == "listener-0identity" &&
      aws_vpclattice_listener_rule.internal_api[0].match[0].http_match[0].path_match[0].match[0].prefix == "/internal/calls/"
    )
    error_message = "The rule on the listener of its own Lattice service forwards /internal/calls/* only."
  }

  assert {
    condition     = aws_vpc_security_group_ingress_rule.api_from_lattice[0].security_group_id == "sg-0identityapi" && aws_vpc_security_group_ingress_rule.api_from_lattice[0].from_port == 3001 && aws_vpc_security_group_ingress_rule.api_from_lattice[0].to_port == 3001 && aws_vpc_security_group_ingress_rule.api_from_lattice[0].prefix_list_id == data.aws_ec2_managed_prefix_list.lattice[0].id
    error_message = "The API security group admits only its Lattice target port from the Lattice managed prefix list."
  }

  assert {
    condition     = contains(output.component_environment_names["api"], "LATTICE_PORT")
    error_message = "The API container reads its Lattice target port from LATTICE_PORT."
  }

  assert {
    condition     = data.aws_ec2_managed_prefix_list.lattice[0].name == "com.amazonaws.us-east-1.vpc-lattice"
    error_message = "The prefix list is the managed one of the region."
  }

  assert {
    condition     = one(module.api_fargate[0].lattice_configurations).role_arn == "arn:aws:iam::123456789012:role/nt-dev-ecs-lattice"
    error_message = "ECS registers the API tasks in the target group with the infrastructure role of the platform stack."
  }

  assert {
    condition = (
      jsondecode(aws_vpclattice_auth_policy.internal_api[0].policy).Statement[0].Condition.ArnLike["aws:PrincipalArn"] == [
        for caller, called in jsondecode(file("../../topology.json")).callees : "arn:aws:iam::123456789012:role/nt-dev-${caller}-*" if contains(called, "identity")
      ]
    )
    error_message = "The auth policy admits exactly the role name patterns of the services whose callees in topology.json name identity."
  }

  assert {
    condition     = length(local.callers) > 0 && jsondecode(aws_vpclattice_auth_policy.internal_api[0].policy).Statement[0].Action == "vpc-lattice-svcs:Invoke" && aws_vpclattice_auth_policy.internal_api[0].resource_identifier == "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0identity"
    error_message = "The policy, on the Lattice service of identity, only grants Invoke."
  }
}

run "a_lambda_api_joins_its_lattice_service_with_a_lambda_target" {
  command = plan

  variables {
    api = { route_prefixes = ["/identity"] }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "identity"
        components = {
          "api" = {
            name               = "identity-api"
            runtime            = "lambda"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-identity-api"
            role_name          = "nt-dev-identity-api"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-identity-api"
            security_group_id  = "sg-0identityapi"
            environment        = {}
          }
        }
        fargate_environment     = { SERVICE_NAME = "identity", AWS_REGION = "us-east-1" }
        lambda_environment      = { SERVICE_NAME = "identity" }
        fargate_secrets         = {}
        lambda_secret_arns      = []
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = ["sg-0clients"]
        enable_execute_command  = false
      }
    }
  }

  assert {
    condition     = aws_vpclattice_target_group.internal_api[0].type == "LAMBDA" && aws_vpclattice_target_group.internal_api[0].config[0].lambda_event_structure_version == "V2"
    error_message = "A Lambda API gets a LAMBDA target group with event structure version 2.0, the one LambdaBootstrap reads."
  }

  assert {
    condition     = aws_vpclattice_target_group.internal_api[0].name == "nt-dev-identity-api-lambda-c8d95afe"
    error_message = "A runtime switch gives the replacement group a name of its own."
  }

  assert {
    condition     = aws_lambda_permission.internal_api[0].principal == "vpc-lattice.amazonaws.com" && length(aws_vpclattice_target_group_attachment.internal_api) == 1
    error_message = "Lattice may invoke the function, which is the target of the group."
  }

  assert {
    condition     = contains(output.component_environment_names["api"], "SERVICE_NAME") && contains(output.component_environment_names["api"], "LOG_LEVEL")
    error_message = "A Lambda API lists the environment of its function."
  }

  assert {
    condition     = length(aws_vpc_security_group_ingress_rule.api_from_lattice) == 0
    error_message = "A function needs no ingress rule: Lattice invokes it through the Lambda API."
  }
}

run "an_api_without_its_lattice_service_is_rejected" {
  command = plan

  variables {
    service_name = "billing"
    api          = { route_prefixes = ["/billing"] }
  }

  override_data {
    target = data.terraform_remote_state.service_base
    values = {
      outputs = {
        service_name = "billing"
        components = {
          "api" = {
            name               = "billing-api"
            runtime            = "lambda"
            queue              = null
            role_arn           = "arn:aws:iam::123456789012:role/nt-dev-billing-api"
            role_name          = "nt-dev-billing-api"
            execution_role_arn = null
            log_group_name     = "/aws/lambda/nt-dev-billing-api"
            security_group_id  = "sg-0billingapi"
            environment        = {}
          }
        }
        fargate_environment     = {}
        lambda_environment      = {}
        fargate_secrets         = {}
        lambda_secret_arns      = []
        kms_key_arn             = "arn:aws:kms:us-east-1:123456789012:key/compute-logs"
        data_security_group_ids = []
        enable_execute_command  = false
      }
    }
  }

  expect_failures = [terraform_data.service_check]
}

run "a_new_lattice_port_gives_the_replacement_target_group_a_name_of_its_own" {
  command = plan

  variables {
    api = { route_prefixes = ["/identity"], lattice_port = 3002 }
  }

  assert {
    condition     = aws_vpclattice_target_group.internal_api[0].config[0].port == 3002 && aws_vpclattice_target_group.internal_api[0].name == "nt-dev-identity-api-ip-b0c6fdd8"
    error_message = "A port change replaces the group, so its name differs from the group on port 3001 that the listener rule still forwards to."
  }
}

run "a_lattice_port_equal_to_the_container_port_is_rejected" {
  command = plan

  variables {
    api = { route_prefixes = ["/identity"], container_port = 3001, lattice_port = 3001 }
  }

  expect_failures = [var.api]
}

run "a_new_vpc_gives_the_replacement_target_group_a_name_of_its_own" {
  command = plan

  variables {
    api = { route_prefixes = ["/identity"] }
  }

  override_data {
    target = data.terraform_remote_state.network
    values = {
      outputs = {
        vpc_id             = "vpc-0fedcba9876543210"
        private_subnet_ids = ["subnet-0123456789abcdef0", "subnet-0123456789abcdef1"]
      }
    }
  }

  assert {
    condition     = startswith(aws_vpclattice_target_group.internal_api[0].name, "nt-dev-identity-api-ip-") && aws_vpclattice_target_group.internal_api[0].name != "nt-dev-identity-api-ip-b19c91c1"
    error_message = "A VPC change replaces the group, so its name differs from the group in the old VPC."
  }
}

run "the_realtime_rule_admits_only_the_origin_secret_cloudfront_sends" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/v1/notifications/stream", "/socket.io/*"] }
    workers = {
      commands = {}
      reports  = {}
    }
  }

  override_data {
    target = data.aws_secretsmanager_secret_versions.origin_verify[0]
    values = { versions = [{ version_id = "v1", version_stages = ["AWSCURRENT"], created_time = "2026-11-01T00:00:00Z", last_accessed_date = "2026-11-01T00:00:00Z" }] }
  }

  assert {
    condition     = module.realtime[0].listener_rule_http_header_names == tolist(["X-Origin-Verify"]) && length(local.realtime_rule_headers["X-Origin-Verify"]) == 1 && length(data.aws_secretsmanager_secret_version.origin_verify_previous) == 0
    error_message = "The real-time rule requires X-Origin-Verify with the current value while the secret has no previous one."
  }

  assert {
    condition     = length(module.api_fargate[0].listener_rule_http_header_names) == 0
    error_message = "The internal API ALB, which only the VPC link reaches, requires no origin header."
  }
}

run "the_realtime_rule_keeps_the_previous_origin_secret_during_a_rotation" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/v1/notifications/stream", "/socket.io/*"] }
    workers = {
      commands = {}
      reports  = {}
    }
  }

  override_data {
    target = data.aws_secretsmanager_secret_versions.origin_verify[0]
    values = {
      versions = [
        { version_id = "v2", version_stages = ["AWSCURRENT"], created_time = "2026-11-02T00:00:00Z", last_accessed_date = "2026-11-02T00:00:00Z" },
        { version_id = "v1", version_stages = ["AWSPREVIOUS"], created_time = "2026-11-01T00:00:00Z", last_accessed_date = "2026-11-01T00:00:00Z" },
      ]
    }
  }

  assert {
    condition     = length(data.aws_secretsmanager_secret_version.origin_verify_previous) == 1 && length(local.realtime_rule_headers["X-Origin-Verify"]) == 2
    error_message = "While the secret has a previous value, the real-time rule accepts both, until the edge stack sends the new one."
  }
}

run "realtime_without_the_origin_secret_is_rejected" {
  command = plan

  variables {
    api      = { route_prefixes = ["/identity"] }
    realtime = { path_patterns = ["/v1/notifications/stream"] }
    workers = {
      commands = {}
      reports  = {}
    }
  }

  override_data {
    target = data.terraform_remote_state.platform
    values = {
      outputs = {
        ecs_cluster  = { arn = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev", name = "nt-dev", kms_key_arn = "arn:aws:kms:us-east-1:123456789012:key/ecs" }
        http_api     = { id = "abc123", execution_arn = "arn:aws:execute-api:us-east-1:123456789012:abc123", endpoint_host = "abc123.execute-api.us-east-1.amazonaws.com", authorizer_id = null, origin_verify_secret_arn = null, origin_verify_kms_arn = null, vpc_link_id = "vl-0123" }
        api_alb      = { listener_arn = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-dev-api/1/2", security_group_id = "sg-0api", arn_suffix = "app/nt-dev-api/1" }
        realtime_alb = { listener_arn = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-dev-rt/1/3", security_group_id = "sg-0rt", dns_name = "rt.example.com", zone_id = "Z1", origin_host = "realtime-us.dev.example.test" }
        lattice      = { service_network_id = "sn-0123", ecs_infrastructure_role = "arn:aws:iam::123456789012:role/nt-dev-ecs-lattice" }
        internal_services = {
          for service in ["identity", "tasks", "audit"] : service => {
            id          = "svc-0${service}"
            arn         = "arn:aws:vpc-lattice:us-east-1:123456789012:service/svc-0${service}"
            listener_id = "listener-0${service}"
          }
        }
      }
    }
  }

  expect_failures = [terraform_data.service_check]
}
