# Tests for the observability module with mocked AWS: they touch neither AWS nor a backend.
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
  name_prefix                      = "nt-test"
  vpc_id                           = "vpc-0123456789abcdef0"
  vpc_cidr                         = "10.0.0.0/16"
  subnet_ids                       = ["subnet-0123456789abcdef0", "subnet-0123456789abcdef1"]
  cluster_arn                      = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-test"
  root_user_email                  = "observability@example.test"
  create_internal_alb              = true
  internal_alb_deletion_protection = false
}

run "keeps_the_root_password_out_of_the_state" {
  command = plan

  assert {
    condition     = aws_secretsmanager_secret_version.root.secret_string == null && aws_secretsmanager_secret_version.root.secret_string_wo == null
    error_message = "The root password and the OTLP header reach Secrets Manager through a write-only attribute, never through the state (ADR 0041)."
  }

  assert {
    condition     = aws_secretsmanager_secret_version.root.secret_string_wo_version == 1
    error_message = "The root secret is written once, at creation."
  }
}

run "is_reached_only_from_the_vpc_and_through_ecs_exec" {
  command = plan

  override_resource {
    target          = aws_secretsmanager_secret.root
    override_during = plan
    values = {
      arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-test-openobserve-root-AbCdEf"
    }
  }

  assert {
    condition     = aws_lb.internal[0].internal && length(aws_lb_listener_rule.shared) == 0
    error_message = "OpenObserve sits behind its own internal ALB, with no rule on a public listener (ADR 0046)."
  }

  assert {
    condition     = [for rule in aws_vpc_security_group_ingress_rule.alb_clients : rule.cidr_ipv4] == ["10.0.0.0/16"]
    error_message = "The internal ALB admits only the VPC CIDR by default."
  }

  assert {
    condition     = aws_ecs_service.this.enable_execute_command && aws_iam_role_policy.exec.name == "ecs-exec"
    error_message = "Operators reach the console through ECS Exec on the task, with SSM port forwarding."
  }

  assert {
    condition     = output.otlp_headers_value_from == "arn:aws:secretsmanager:us-east-1:123456789012:secret:nt-test-openobserve-root-AbCdEf:OTLP_HEADERS::"
    error_message = "The services read OTEL_EXPORTER_OTLP_HEADERS from the OTLP_HEADERS key of the root secret."
  }
}

run "keeps_overwritten_telemetry_as_noncurrent_versions_for_a_while" {
  command = plan

  assert {
    condition     = aws_s3_bucket_versioning.storage.versioning_configuration[0].status == "Enabled"
    error_message = "The OpenObserve bucket is versioned, so a deleted or overwritten object can be restored."
  }

  assert {
    condition     = one([for rule in aws_s3_bucket_lifecycle_configuration.storage.rule : rule.noncurrent_version_expiration[0].noncurrent_days if rule.id == "expire-noncurrent-versions"]) == 30
    error_message = "The lifecycle removes noncurrent versions after storage_noncurrent_days."
  }
}
