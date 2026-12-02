# Plans one service stack with the real values of an environment and mocked providers. tf-validate.mjs runs it
# once per service of each environment with -var-file common.tfvars and -var-file the service's terraform.tfvars,
# and puts before it the override_data blocks that EnvironmentMocks (backend/infra/scripts/environment-mocks.mjs)
# builds for that environment: the platform outputs follow its platform tfvars (the real-time ALB with compute, no
# SES without ses_domain), the messaging outputs topology.json and the service-base outputs the
# service's base/terraform.tfvars. A failure here is a contradiction between the service values and the other
# stacks of the same environment. The image and the Lambda package arrive as the pipeline passes them.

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

  variables {
    image = "123456789012.dkr.ecr.us-east-1.amazonaws.com/service@sha256:0000000000000000000000000000000000000000000000000000000000000000"
    lambda_package = {
      s3_bucket = "nt-env-artifacts"
      s3_key    = "lambda/service/0000000.zip"
    }
  }

  assert {
    condition     = contains(output.alarm_names, "${var.name_prefix}-${var.service_name}-sagas-awaiting-intervention") && (var.api == null || (contains(output.alarm_names, "${var.name_prefix}-${var.service_name}-api-5xx-rate") && contains(output.alarm_names, "${var.name_prefix}-${var.service_name}-api-p99-latency") && contains(output.alarm_names, "${var.name_prefix}-${var.service_name}-api-no-healthy-targets") == (output.api_runtime == "fargate")))
    error_message = "Every service has the alarm catalog of ADR 0046: its sagas awaiting intervention and, with an API, its 5xx rate and p99 latency, plus no healthy targets on Fargate."
  }

  assert {
    condition     = length(aws_cloudwatch_metric_alarm.counter) == length(var.alarms.counters) && alltrue([for counter in var.alarms.counters : contains(keys(aws_cloudwatch_metric_alarm.counter), counter)]) && (var.service_name != "billing" || contains(output.alarm_names, "${var.name_prefix}-billing-unexpected-payments"))
    error_message = "Each alarm counter of the service has its alarm, and billing alarms on an approved charge on an invoice that was already paid (ADR 0031)."
  }

  assert {
    condition     = local.listener_priority != null && length(distinct(values(local.listener_priorities))) == length(local.listener_priorities)
    error_message = "The service has its entry in listener-priorities.json and no two services share a listener priority."
  }

  assert {
    condition     = alltrue([for component in concat(module.api_fargate, module.realtime) : can(regex("^[a-z0-9][a-z0-9-]{0,4}-$", component.target_group_name_prefix))])
    error_message = "Every target group takes a valid prefix of at most 6 characters, whatever the length of name_prefix (B18)."
  }

  assert {
    condition     = sort(keys(output.component_environment_names)) == sort(local.declared) && alltrue([for names in values(output.component_environment_names) : contains(names, "SERVICE_NAME") && contains(names, "NODE_ENV")])
    error_message = "Every component this stack runs lists the environment it starts with, which config-coverage.mjs checks against the configuration schema."
  }

  assert {
    condition = alltrue([
      for key, names in output.component_environment_names : length(setsubtract(keys(merge(local.component[key].runtime == "lambda" ? local.base.lambda_environment : local.base.fargate_environment, local.component[key].environment)), names)) == 0
    ])
    error_message = "Every component starts with the whole service-base environment and its own variables."
  }

  assert {
    condition     = sort(keys(output.component_secret_names)) == sort(local.declared) && alltrue([for names in values(output.component_secret_names) : length(setsubtract(keys(local.base.fargate_secrets), names)) == 0])
    error_message = "Every component receives every secret of service-base, through valueFrom on Fargate and SECRETS_MAP on Lambda."
  }

  assert {
    condition     = output.api_runtime == local.service_base.components["api"].runtime
    error_message = "The API runs on the runtime its service-base gave it a role for."
  }

  assert {
    condition = (
      length(aws_vpclattice_listener_rule.internal_api) == (var.api == null ? 0 : 1) &&
      length(aws_vpclattice_auth_policy.internal_api) == (var.api == null || length(local.callers) == 0 ? 0 : 1) &&
      alltrue([for policy in aws_vpclattice_auth_policy.internal_api : jsondecode(policy.policy).Statement[0].Condition.ArnLike["aws:PrincipalArn"] == local.caller_role_patterns])
    )
    error_message = "The API joins its VPC Lattice service and its auth policy admits exactly the roles of its callers in topology.json (ADR 0040)."
  }

  assert {
    condition = alltrue([
      for rule in aws_vpc_security_group_ingress_rule.api_from_lattice :
      rule.from_port == var.api.lattice_port && rule.to_port == var.api.lattice_port && var.api.lattice_port != var.api.container_port
    ]) && alltrue([for group in aws_vpclattice_target_group.internal_api : group.type != "IP" || group.config[0].port == var.api.lattice_port])
    error_message = "A Fargate API admits Lattice only on its Lattice target port, apart from the container port the internal ALB reaches, so a public request never reaches the port that trusts the identity header (ADR 0040)."
  }

  assert {
    condition     = alltrue([for group in aws_vpclattice_target_group.internal_api : can(regex("^${var.name_prefix}-[a-z0-9-]+-api-(ip|lambda)-[0-9a-f]{8}$", group.name)) && length(group.name) <= 128])
    error_message = "The Lattice target group of the API ends in its target type and the hash of the settings that force its replacement, within the 128 characters Lattice allows."
  }

  assert {
    condition     = alltrue([for component in module.realtime : component.listener_rule_http_header_names == tolist(["X-Origin-Verify"])])
    error_message = "Every real-time listener rule requires X-Origin-Verify, so only CloudFront reaches it (ADR 0045)."
  }

  assert {
    condition     = length(module.worker) > 0 && alltrue([for worker in module.worker : worker.min_capacity >= 1])
    error_message = "Every service has a worker with at least one task for the outbox relay, the jobs and saga recovery (ADR 0039)."
  }

  assert {
    condition     = alltrue([for key, service in output.ecs_services : service.target_group_arn == null if !contains(["api", "realtime"], key)])
    error_message = "Workers have no target group for the pipeline to check (ADR 0043)."
  }

  assert {
    condition     = var.service_name != "tasks" || (var.environment == "dev") == (length(module.api_lambda) == 1)
    error_message = "tasks runs its API on Lambda in dev and on Fargate elsewhere, so both runtimes stay in acceptance (ADR 0039)."
  }
}
