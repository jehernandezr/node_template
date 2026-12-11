# Plans the platform stack with the real values of an environment and mocked providers. tf-validate.ts runs it
# once per environment with -var-file common.tfvars and -var-file the stack's terraform.tfvars. The alarm mailbox
# is not committed: the deploy passes it as TF_VAR_alarm_email, and this test does the same.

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

run "plans_with_the_environment_values" {
  command = plan

  variables {
    alarm_email = "alarms@deploy.test"
  }

  assert {
    condition     = length(aws_vpclattice_service.internal) == length(var.services) && alltrue([for service in var.services : contains(keys(aws_vpclattice_service.internal), service)])
    error_message = "Every environment has one VPC Lattice service network and one Lattice service per service of its catalog."
  }

  assert {
    condition     = length(module.observability) == (var.observability_enabled ? 1 : 0) && (length(module.observability) == 0 || toset(module.observability[0].alb_client_cidr_blocks) == toset(["10.10.0.0/16"]))
    error_message = "Every environment with observability runs OpenObserve behind its internal ALB, open only to the VPC CIDR."
  }

  assert {
    condition     = length(var.services) > 0
    error_message = "Every environment lists its services, so each one gets a VPC Lattice service for its internal API."
  }

  assert {
    condition     = !var.force_destroy_buckets || !contains(["staging", "prod"], var.environment)
    error_message = "Staging and prod never delete the ALB log, files or OpenObserve buckets with their content."
  }

  assert {
    condition = alltrue([
      for boundary in concat(
        [aws_iam_role.ecs_lattice.permissions_boundary],
        values(module.http_api.role_permissions_boundaries),
        flatten([for observability in module.observability : values(observability.role_permissions_boundaries)]),
      ) : boundary == local.pipeline_boundary_arn && endswith(boundary, "-github-boundary")
    ])
    error_message = "Every role of the platform stack carries the pipeline boundary as an argument of the role."
  }

  assert {
    condition     = (output.api_alb.tls_server_name != null) == contains(["staging", "prod"], var.environment) && length(aws_acm_certificate_validation.internal) == (contains(["staging", "prod"], var.environment) ? 2 : 0)
    error_message = "Staging and prod issue a certificate for the internal API ALB and the OpenObserve ALB, and API Gateway verifies the API one; dev stays on plain HTTP inside the VPC."
  }

  assert {
    condition     = length(module.smoke_inbox) == (var.environment != "prod" && var.ses_domain != null ? 1 : 0)
    error_message = "Every environment but prod with an SES domain has the deploy smoke test inbox, and prod never has one."
  }
}
