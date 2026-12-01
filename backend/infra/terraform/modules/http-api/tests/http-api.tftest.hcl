# Tests for the http-api module with mocked providers: they touch neither AWS nor a backend.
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
  name_prefix = "nt-test"
  vpc_link = {
    vpc_id     = "vpc-0123456789abcdef0"
    subnet_ids = ["subnet-0123456789abcdef0", "subnet-0123456789abcdef1"]
  }
}

run "only_requests_through_cloudfront_reach_the_routes" {
  command = plan

  assert {
    condition     = aws_apigatewayv2_authorizer.origin_verify[0].identity_sources == toset(["$request.header.X-Origin-Verify"]) && aws_apigatewayv2_authorizer.origin_verify[0].enable_simple_responses
    error_message = "A request authorizer checks the X-Origin-Verify header CloudFront adds."
  }

  assert {
    condition     = aws_secretsmanager_secret_version.origin_verify[0].secret_string == null && aws_secretsmanager_secret_version.origin_verify[0].secret_string_wo_version == var.origin_verify_secret_version
    error_message = "The origin secret reaches Secrets Manager through a write-only attribute, never through this stack's state."
  }

  assert {
    condition     = aws_lambda_function.authorizer[0].architectures == tolist(["arm64"]) && aws_lambda_function.authorizer[0].tracing_config[0].mode == "Active"
    error_message = "The authorizer runs on ARM64 with tracing."
  }
}

run "the_stage_throttles_and_logs_every_request" {
  command = plan

  assert {
    condition     = aws_apigatewayv2_stage.default.default_route_settings[0].throttling_burst_limit == 500 && aws_apigatewayv2_stage.default.default_route_settings[0].throttling_rate_limit == 1000
    error_message = "The stage throttles bursts and the sustained rate."
  }

  assert {
    condition     = jsondecode(aws_apigatewayv2_stage.default.access_log_settings[0].format).traceId == "$context.requestHeader.traceparent"
    error_message = "The access log carries the traceparent of each request."
  }

  assert {
    condition     = aws_cloudwatch_log_group.access.retention_in_days == 30 && aws_cloudwatch_log_group.authorizer[0].retention_in_days == 30
    error_message = "The access and authorizer logs expire after log_retention_days."
  }
}

run "the_vpc_link_reaches_the_internal_alb" {
  command = plan

  assert {
    condition     = length(aws_apigatewayv2_vpc_link.this) == 1 && aws_apigatewayv2_vpc_link.this[0].subnet_ids == toset(var.vpc_link.subnet_ids) && aws_security_group.vpc_link[0].vpc_id == var.vpc_link.vpc_id
    error_message = "With Fargate APIs, the VPC link runs in the given subnets with its own security group."
  }
}

run "lambda_only_apis_need_no_vpc_link" {
  command = plan

  variables {
    vpc_link = null
  }

  assert {
    condition     = output.vpc_link_id == null && output.vpc_link_security_group_id == null
    error_message = "Without Fargate APIs there is no VPC link."
  }
}

run "without_origin_verification_there_is_no_authorizer_or_secret" {
  command = plan

  variables {
    origin_verify_enabled = false
  }

  assert {
    condition     = output.authorizer_id == null && output.origin_verify_secret_arn == null && length(aws_lambda_function.authorizer) == 0
    error_message = "Without origin verification, the module creates no authorizer, function or secret."
  }
}
