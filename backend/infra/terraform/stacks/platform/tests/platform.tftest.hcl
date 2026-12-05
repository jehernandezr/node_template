# Tests for the platform stack with mocked providers: they touch neither AWS nor the backend.
# Run: terraform init -backend=false && terraform test

mock_provider "aws" {
  mock_data "aws_region" {
    defaults = { region = "us-east-1", name = "us-east-1" }
  }
  mock_data "aws_partition" {
    defaults = { partition = "aws" }
  }
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
  mock_data "aws_iam_policy_document" {
    defaults = { json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}" }
  }
}

variables {
  region       = "us-east-1"
  domain       = "example.test"
  regions      = { us = { aws_region = "us-east-1", api_base_url = "https://api.example.test", issuer = "https://api.example.test" } }
  web_origins  = ["https://app.example.test"]
  name_prefix  = "nt-test"
  state_bucket = "nt-test-tfstate"
}

override_data {
  target = data.terraform_remote_state.network
  values = {
    outputs = {
      vpc_id             = "vpc-0123456789abcdef0"
      vpc_cidr           = "10.10.0.0/16"
      public_subnet_ids  = ["subnet-0a", "subnet-0b"]
      private_subnet_ids = ["subnet-0c", "subnet-0d"]
    }
  }
}

run "local_without_compute" {
  command = plan

  variables {
    environment                = "local"
    aws_endpoint_url           = "http://localhost:4566"
    compute_enabled            = false
    files_cors_allowed_origins = ["http://localhost:8080"]
  }

  assert {
    condition     = length(data.terraform_remote_state.network) == 0 && length(module.http_api) == 0 && length(module.ecs_cluster) == 0
    error_message = "Without compute the network is not read and neither ECS nor the API is created."
  }

  assert {
    condition     = length(module.compute_logs_kms) == 0 && output.compute_logs_kms_key_arn == null
    error_message = "Without compute there is no CMK for the service logs."
  }

  assert {
    condition     = length(module.files_bucket) == 1
    error_message = "The files bucket also exists locally, without compute."
  }
}

run "dev_always_has_the_internal_api_alb" {
  command = plan

  variables {
    environment    = "dev"
    alarm_email    = "alarmas@empresa.test"
    monthly_budget = 200
  }

  assert {
    condition     = length(module.api_alb) == 1 && length(aws_vpc_security_group_egress_rule.vpc_link_to_api_alb) == 1
    error_message = "Every deployed environment has the internal ALB and the VPC link for the Fargate APIs."
  }

  assert {
    condition     = length(module.budget) == 1
    error_message = "monthly_budget creates the budget."
  }

  assert {
    condition     = length(module.compute_logs_kms) == 1
    error_message = "With compute there is one logs CMK per environment for all services."
  }
}

run "dev_has_the_smoke_inbox" {
  command = plan

  variables {
    environment = "dev"
    alarm_email = "alarms@deploy.test"
    ses_domain  = "dev.example.test"
  }

  assert {
    condition     = length(module.smoke_inbox) == 1 && output.smoke_email_domain == "smoke-inbox.dev.example.test"
    error_message = "Outside prod, the deploy smoke tests get a test inbox on smoke-inbox.<ses_domain> (ADR 0043)."
  }
}

run "prod_has_no_smoke_inbox" {
  command = plan

  variables {
    environment = "prod"
    alarm_email = "alarms@deploy.test"
    ses_domain  = "example.test"
  }

  assert {
    condition     = length(module.smoke_inbox) == 0 && output.smoke_inbox_queue_url == null && output.smoke_email_domain == null
    error_message = "prod never receives test mail: it has no smoke inbox (ADR 0043)."
  }
}

run "no_smoke_inbox_without_ses_domain" {
  command = plan

  variables {
    environment = "dev"
    alarm_email = "alarms@deploy.test"
  }

  assert {
    condition     = length(module.smoke_inbox) == 0 && output.smoke_inbox_queue_url == null
    error_message = "Without ses_domain there is no domain to receive the test mail."
  }
}

run "prod_rejects_example_alarm_email" {
  command = plan

  variables {
    environment = "prod"
    alarm_email = "REEMPLAZAR@example.com"
  }

  expect_failures = [var.alarm_email]
}

run "prod_keeps_the_buckets_with_content" {
  command = plan

  variables {
    environment           = "prod"
    alarm_email           = "alarms@deploy.test"
    force_destroy_buckets = true
  }

  expect_failures = [var.force_destroy_buckets]
}

run "prod_requires_tls_on_the_internal_albs" {
  command = plan

  variables {
    environment      = "prod"
    alarm_email      = "alarms@deploy.test"
    internal_alb_tls = false
  }

  expect_failures = [var.internal_alb_tls]
}

run "staging_requires_alarm_destination" {
  command = plan

  variables {
    environment = "staging"
  }

  expect_failures = [terraform_data.alarm_check]
}

run "one_lattice_service_per_service_of_the_catalog" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "identity", "order-history"]
  }

  assert {
    condition     = length(aws_vpclattice_service_network.internal) == 1 && aws_vpclattice_service_network.internal[0].auth_type == "AWS_IAM"
    error_message = "Every deployed environment has one service network that verifies callers with IAM."
  }

  assert {
    condition     = aws_vpclattice_service_network_vpc_association.internal[0].vpc_identifier == "vpc-0123456789abcdef0"
    error_message = "The service network is associated with the VPC of the network stack."
  }

  assert {
    condition     = toset(keys(aws_vpclattice_service.internal)) == toset(["billing", "identity", "order-history"]) && alltrue([for s in values(aws_vpclattice_service.internal) : s.auth_type == "AWS_IAM"])
    error_message = "Each service of the catalog gets one Lattice service with IAM auth, and nothing else does."
  }

  assert {
    condition     = aws_vpclattice_service.internal["order-history"].name == "nt-test-order-history"
    error_message = "A Lattice service is named after the prefix and the service."
  }

  assert {
    condition     = toset(keys(aws_vpclattice_service_network_service_association.internal)) == toset(keys(aws_vpclattice_service.internal))
    error_message = "Every Lattice service joins the service network."
  }

  assert {
    condition     = alltrue([for l in values(aws_vpclattice_listener.internal) : l.protocol == "HTTPS" && l.port == 443 && l.default_action[0].fixed_response[0].status_code == 404])
    error_message = "Each listener is HTTPS on 443 and answers 404 unless a rule of the service stack forwards."
  }

  assert {
    condition     = aws_vpc_security_group_ingress_rule.lattice_clients_https[0].cidr_ipv4 == "10.10.0.0/16" && aws_vpc_security_group_ingress_rule.lattice_clients_https[0].from_port == 443
    error_message = "Only HTTPS from the VPC reaches the service network."
  }
}

run "no_lattice_without_compute" {
  command = plan

  variables {
    environment                = "local"
    aws_endpoint_url           = "http://localhost:4566"
    compute_enabled            = false
    files_cors_allowed_origins = ["http://localhost:8080"]
    services                   = ["billing"]
  }

  assert {
    condition     = length(aws_vpclattice_service_network.internal) == 0 && length(aws_vpclattice_service.internal) == 0 && output.internal_service_urls == {} && output.lattice == null
    error_message = "LocalStack does not emulate Lattice: without compute there is no internal routing."
  }
}

run "a_service_named_after_another_and_a_hyphen_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["tasks", "tasks-archive"]
  }

  expect_failures = [var.services]
}

run "services_that_only_share_a_prefix_without_a_hyphen_are_accepted" {
  command = plan

  variables {
    environment = "dev"
    services    = ["tasks", "taskset"]
  }

  assert {
    condition     = toset(keys(aws_vpclattice_service.internal)) == toset(["tasks", "taskset"])
    error_message = "Only a name that starts with another name and a hyphen collides with it."
  }
}

run "a_lattice_service_name_longer_than_40_characters_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    name_prefix = "nt-template-staging-eu"
    services    = ["order-history-archive"]
  }

  expect_failures = [var.services]
}

run "a_lattice_service_name_of_exactly_40_characters_is_accepted" {
  command = plan

  variables {
    environment = "dev"
    name_prefix = "nt-template-staging-eu"
    services    = ["order-history-arc"]
  }

  assert {
    condition     = aws_vpclattice_service.internal["order-history-arc"].name == "nt-template-staging-eu-order-history-arc"
    error_message = "A Lattice service name of 40 characters fits."
  }
}

run "a_service_name_with_a_double_hyphen_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["order--history"]
  }

  expect_failures = [var.services]
}

run "a_service_name_ending_in_a_hyphen_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing-"]
  }

  expect_failures = [var.services]
}

run "a_service_named_api_like_an_environment_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "api"]
  }

  expect_failures = [var.services]
}

run "a_service_named_db_like_an_environment_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "db"]
  }

  expect_failures = [var.services]
}

run "a_service_named_ecs_like_an_environment_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "ecs"]
  }

  expect_failures = [var.services]
}

run "a_service_named_github_like_an_environment_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "github"]
  }

  expect_failures = [var.services]
}

run "a_service_named_openobserve_like_an_environment_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "openobserve"]
  }

  expect_failures = [var.services]
}

run "a_service_named_rds_like_an_environment_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "rds"]
  }

  expect_failures = [var.services]
}

run "a_service_named_vpc_like_an_environment_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "vpc"]
  }

  expect_failures = [var.services]
}

run "a_service_whose_caller_pattern_matches_the_vpc_flow_logs_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "vpc-flow"]
  }

  expect_failures = [var.services]
}

run "a_service_whose_caller_pattern_matches_the_origin_verify_role_is_rejected" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "api-origin"]
  }

  expect_failures = [var.services]
}

run "a_service_that_starts_with_a_reserved_name_without_a_hyphen_is_accepted" {
  command = plan

  variables {
    environment = "dev"
    services    = ["billing", "apiary", "rdsync"]
  }

  assert {
    condition     = length(aws_vpclattice_service.internal) == 3
    error_message = "Only a reserved name or a reserved name followed by a hyphen collides with a platform role."
  }
}

run "the_realtime_alb_sits_behind_cloudfront_with_its_regional_certificate" {
  command = plan

  variables {
    environment = "dev"
  }

  override_data {
    target = data.aws_route53_zone.environment[0]
    values = { zone_id = "ZDEV0000000000", name = "dev.example.test" }
  }

  override_data {
    target = data.aws_ec2_managed_prefix_list.cloudfront[0]
    values = { id = "pl-3b927c52" }
  }

  assert {
    condition     = length(module.realtime_alb) == 1 && output.realtime_alb.origin_host == "realtime-us.dev.example.test"
    error_message = "Every environment with compute has the real-time ALB, reached at realtime-<code>.<env>.<domain>."
  }

  assert {
    condition     = aws_acm_certificate.realtime[0].domain_name == "realtime-us.dev.example.test" && aws_acm_certificate.realtime[0].validation_method == "DNS" && aws_route53_record.realtime_validation[0].zone_id == "ZDEV0000000000"
    error_message = "The real-time origin has its own regional certificate, validated by DNS in the environment zone."
  }

  assert {
    condition     = aws_route53_record.realtime[0].name == "realtime-us.dev.example.test" && aws_route53_record.realtime[0].zone_id == "ZDEV0000000000" && aws_route53_record.realtime[0].type == "A"
    error_message = "The origin record of the real-time ALB lives in the environment zone."
  }

  assert {
    condition     = aws_vpc_security_group_ingress_rule.realtime_from_cloudfront[0].prefix_list_id == "pl-3b927c52" && aws_vpc_security_group_ingress_rule.realtime_from_cloudfront[0].from_port == 443 && aws_vpc_security_group_ingress_rule.realtime_from_cloudfront[0].cidr_ipv4 == null
    error_message = "The real-time ALB admits HTTPS only from the CloudFront origin-facing prefix list."
  }

  assert {
    condition     = data.aws_ec2_managed_prefix_list.cloudfront[0].name == "com.amazonaws.global.cloudfront.origin-facing"
    error_message = "The prefix list is the CloudFront origin-facing managed one."
  }
}

run "prod_drops_the_environment_from_the_realtime_origin" {
  command = plan

  variables {
    environment = "prod"
    alarm_email = "alarms@deploy.test"
  }

  assert {
    condition     = output.realtime_alb.origin_host == "realtime-us.example.test" && data.aws_route53_zone.environment[0].name == "example.test"
    error_message = "prod serves real time at realtime-<code>.<domain>, in the apex zone."
  }
}

run "ses_publishes_its_records_in_the_environment_zone" {
  command = plan

  variables {
    environment = "dev"
    ses_domain  = "dev.example.test"
  }

  override_data {
    target = data.aws_route53_zone.environment[0]
    values = { zone_id = "ZDEV0000000000", name = "dev.example.test" }
  }

  assert {
    condition     = length(module.ses) == 1 && local.ses_zone_id == "ZDEV0000000000"
    error_message = "With ses_domain the platform creates SES and publishes its records in the environment zone."
  }
}

run "no_realtime_alb_without_compute" {
  command = plan

  variables {
    environment      = "local"
    aws_endpoint_url = "http://localhost:4566"
    compute_enabled  = false
  }

  assert {
    condition     = length(module.realtime_alb) == 0 && length(aws_acm_certificate.realtime) == 0 && length(data.aws_route53_zone.environment) == 0 && output.realtime_alb == null
    error_message = "Without compute there is no real-time ALB, certificate or zone lookup."
  }
}

run "openobserve_admits_only_the_vpc_and_has_no_public_listener" {
  command = plan

  variables {
    environment = "dev"
  }

  assert {
    condition     = length(module.observability) == 1 && module.observability[0].alb_internal
    error_message = "With compute, OpenObserve runs behind its own internal ALB (ADR 0046)."
  }

  assert {
    condition     = toset(module.observability[0].alb_client_cidr_blocks) == toset(["10.10.0.0/16"])
    error_message = "The OpenObserve ALB admits only the VPC CIDR."
  }

  assert {
    condition     = module.observability[0].execute_command_enabled
    error_message = "Operators reach the OpenObserve console through ECS Exec with SSM port forwarding, never through a public listener."
  }
}

run "no_openobserve_when_it_is_turned_off" {
  command = plan

  variables {
    environment           = "dev"
    observability_enabled = false
  }

  assert {
    condition     = length(module.observability) == 0 && output.observability == null
    error_message = "observability_enabled = false leaves OpenObserve out."
  }
}
