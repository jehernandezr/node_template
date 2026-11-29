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

run "prod_rejects_example_alarm_email" {
  command = plan

  variables {
    environment = "prod"
    alarm_email = "REEMPLAZAR@example.com"
  }

  expect_failures = [var.alarm_email]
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
