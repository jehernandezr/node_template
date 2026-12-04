# Tests for the edge stack with mocked providers: they touch neither AWS nor the backend.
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

mock_provider "aws" {
  alias = "us_east_1"
}

override_data {
  target = module.cloudfront_waf[0].data.aws_cloudfront_cache_policy.disabled
  values = { id = "caching-disabled" }
}

override_data {
  target = module.cloudfront_waf[0].data.aws_cloudfront_cache_policy.optimized
  values = { id = "caching-optimized" }
}

override_data {
  target = module.cloudfront_waf[0].data.aws_cloudfront_origin_request_policy.all_viewer_except_host
  values = { id = "all-viewer-except-host" }
}

override_data {
  target = data.aws_secretsmanager_secret_version.origin_verify[0]
  values = { secret_string = "origin-value-for-tests" }
}

override_data {
  target = data.terraform_remote_state.global
  values = {
    outputs = {
      cloudfront_certificate_arn = "arn:aws:acm:us-east-1:123456789012:certificate/global"
      hosted_zone                = { id = "ZGLOBAL", name = "dev.example.test", name_servers = [] }
    }
  }
}

variables {
  region                     = "us-east-1"
  domain                     = "example.test"
  regions                    = { us = { aws_region = "us-east-1", api_base_url = "https://api.dev.example.test", issuer = "https://api.dev.example.test" } }
  web_origins                = ["https://app.dev.example.test"]
  environment                = "dev"
  name_prefix                = "nt-dev"
  state_bucket               = "nt-dev-tfstate"
  cloudfront_certificate_arn = "arn:aws:acm:us-east-1:123456789012:certificate/cloudfront"
  web_aliases                = ["app.dev.example.test"]
  api_aliases                = ["api.dev.example.test"]
}

override_data {
  target = data.terraform_remote_state.platform
  values = {
    outputs = {
      http_api = {
        id                       = "abc123"
        execution_arn            = "arn:aws:execute-api:us-east-1:123456789012:abc123"
        endpoint_host            = "abc123.execute-api.us-east-1.amazonaws.com"
        authorizer_id            = "auth01"
        origin_verify_secret_arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:api/origin-verify-AbCdEf"
        origin_verify_kms_arn    = "arn:aws:kms:us-east-1:123456789012:key/api"
        vpc_link_id              = "vl-0123"
      }
      realtime_alb = {
        listener_arn      = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-dev-rt/1/3"
        security_group_id = "sg-0rt"
        dns_name          = "nt-dev-rt-1.us-east-1.elb.amazonaws.com"
        zone_id           = "Z35SXDOTRQ7X7K"
        origin_host       = "realtime-us.dev.example.test"
      }
    }
  }
}

run "real_time_goes_through_the_api_distribution_to_the_platform_origin" {
  command = plan

  assert {
    condition     = local.realtime_origin == "realtime-us.dev.example.test" && output.api_realtime_paths == tolist(["/v1/notifications/stream", "/socket.io/*"])
    error_message = "The API distribution sends the SSE stream and Socket.IO to the origin host of the platform real-time ALB."
  }

  assert {
    condition = (
      module.cloudfront_waf[0].api_routes["/v1/notifications/stream"].origin == "realtime" &&
      module.cloudfront_waf[0].api_routes["/socket.io/*"].origin == "realtime" &&
      module.cloudfront_waf[0].api_routes["*"].origin == "api" &&
      alltrue([for route in values(module.cloudfront_waf[0].api_routes) : !route.cached && !route.forward_host])
    )
    error_message = "Real time goes to the real-time origin and everything else to the HTTP API, never cached and without the viewer Host, which the origin certificates do not cover."
  }

  assert {
    condition = (
      module.cloudfront_waf[0].api_origins["realtime"].domain_name == "realtime-us.dev.example.test" &&
      module.cloudfront_waf[0].api_origins["realtime"].read_timeout == 60 &&
      module.cloudfront_waf[0].api_origins["realtime"].headers == tolist(["X-Origin-Verify"]) &&
      module.cloudfront_waf[0].api_origins["api"].headers == tolist(["X-Origin-Verify"])
    )
    error_message = "The real-time origin carries X-Origin-Verify, as the API origin does, and a 60 s read timeout the 20 s SSE heartbeat stays below."
  }

  assert {
    condition     = output.api_base_url == "https://api.dev.example.test"
    error_message = "The deploy-smoke suite runs against the first API alias."
  }
}

run "cloudfront_writes_its_access_logs_to_the_edge_log_bucket" {
  command = plan

  assert {
    condition     = aws_s3_bucket.logs[0].bucket == "nt-dev-edge-logs-123456789012" && output.access_logs_bucket == "nt-dev-edge-logs-123456789012"
    error_message = "The environment has one bucket for the CloudFront standard access logs."
  }

  assert {
    condition     = aws_s3_bucket_ownership_controls.logs[0].rule[0].object_ownership == "BucketOwnerPreferred" && aws_s3_bucket_public_access_block.logs[0].block_public_policy && aws_s3_bucket_public_access_block.logs[0].restrict_public_buckets
    error_message = "The log bucket allows the ACL CloudFront writes through and stays private."
  }

  assert {
    condition     = one(aws_s3_bucket_lifecycle_configuration.logs[0].rule).expiration[0].days == 90
    error_message = "The access logs expire after their retention."
  }

  assert {
    condition     = module.cloudfront_waf[0].access_log_prefixes["web"] == "web/" && module.cloudfront_waf[0].access_log_prefixes["api"] == "api/"
    error_message = "Both distributions write their standard access logs to the edge log bucket."
  }
}

run "the_web_bucket_keeps_old_release_files_until_the_lifecycle_removes_them" {
  command = plan

  assert {
    condition = one([
      for rule in module.cloudfront_waf[0].web_bucket_lifecycle_rules : rule if rule.id == "expire-stale-release-files"
      ]).expiration[0].days == 30 && one([
      for rule in module.cloudfront_waf[0].web_bucket_lifecycle_rules : rule if rule.id == "expire-stale-release-files"
    ]).filter[0].tag[0] == { key = "web-release", value = "stale" }
    error_message = "The objects publish-web.sh tags web-release=stale expire 30 days later (ADR 0045)."
  }

  assert {
    condition = alltrue([
      for rule in module.cloudfront_waf[0].web_bucket_lifecycle_rules : rule.status == "Enabled"
    ]) && length(module.cloudfront_waf[0].web_bucket_lifecycle_rules) == 2
    error_message = "The web bucket expires stale release files and the versions they leave behind."
  }
}

run "prod_keeps_the_web_and_log_buckets_with_content" {
  command = plan

  variables {
    environment           = "prod"
    force_destroy_buckets = true
  }

  expect_failures = [var.force_destroy_buckets]
}

run "reads_the_certificate_the_zone_and_the_aliases_from_the_global_stack" {
  command = plan

  variables {
    cloudfront_certificate_arn = null
    web_aliases                = null
    api_aliases                = null
  }

  assert {
    condition     = length(module.cloudfront_waf) == 1 && output.api_base_url == "https://api.dev.example.test" && toset([for record in aws_route53_record.web : record.name]) == toset(["app.dev.example.test"]) && alltrue([for record in concat(values(aws_route53_record.web), values(aws_route53_record.api)) : record.zone_id == "ZGLOBAL"])
    error_message = "With no value set, the edge stack takes the certificate and the zone of the global stack and the aliases app.<zone> and api.<zone> (ADR 0045)."
  }
}

run "fails_outside_local_without_the_global_certificate" {
  command = plan

  override_data {
    target = data.terraform_remote_state.global
    values = {
      outputs = {}
    }
  }

  variables {
    cloudfront_certificate_arn = null
  }

  expect_failures = [terraform_data.edge_check]
}
