# Tests for the cloudfront-waf module with mocked providers: they touch neither AWS nor a backend.
# Run: terraform init -backend=false && terraform test

mock_provider "aws" {
  mock_data "aws_partition" {
    defaults = { partition = "aws" }
  }
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
  mock_data "aws_cloudfront_cache_policy" {
    defaults = { id = "cache-policy" }
  }
  mock_data "aws_cloudfront_origin_request_policy" {
    defaults = { id = "all-viewer-except-host" }
  }
  mock_data "aws_iam_policy_document" {
    defaults = { json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}" }
  }
}

mock_provider "aws" {
  alias = "us_east_1"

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
  name_prefix                 = "nt-test"
  acm_certificate_arn         = "arn:aws:acm:us-east-1:123456789012:certificate/cloudfront"
  web_aliases                 = ["app.test.example.test"]
  api_origin_domain_name      = "abc123.execute-api.us-east-1.amazonaws.com"
  api_aliases                 = ["api.test.example.test"]
  realtime_origin_domain_name = "realtime-us.test.example.test"
  logging_bucket_domain_name  = "nt-test-edge-logs.s3.amazonaws.com"
}

run "viewers_and_origins_use_tls_only" {
  command = plan

  assert {
    condition     = aws_cloudfront_distribution.web.default_cache_behavior[0].viewer_protocol_policy == "redirect-to-https" && aws_cloudfront_distribution.api[0].default_cache_behavior[0].viewer_protocol_policy == "https-only"
    error_message = "The web distribution redirects HTTP to HTTPS and the API distribution answers HTTPS only."
  }

  assert {
    condition     = alltrue([for origin in aws_cloudfront_distribution.api[0].origin : one(origin.custom_origin_config).origin_protocol_policy == "https-only" && one(origin.custom_origin_config).origin_ssl_protocols == toset(["TLSv1.2"])])
    error_message = "CloudFront reaches API Gateway and the real-time ALB over TLS 1.2 only."
  }

  assert {
    condition     = aws_cloudfront_distribution.web.viewer_certificate[0].minimum_protocol_version == "TLSv1.2_2021" && aws_cloudfront_distribution.api[0].viewer_certificate[0].minimum_protocol_version == "TLSv1.2_2021"
    error_message = "Both distributions refuse viewers below TLS 1.2."
  }
}

run "real_time_goes_through_the_api_distribution" {
  command = plan

  assert {
    condition     = output.api_origins["api"].domain_name == var.api_origin_domain_name && output.api_origins["realtime"].domain_name == var.realtime_origin_domain_name
    error_message = "The API distribution has API Gateway and the real-time ALB as its origins."
  }

  assert {
    condition     = output.api_realtime_paths == tolist(["/v1/notifications/stream", "/socket.io/*"]) && output.api_routes["/socket.io/*"].origin == "realtime" && !output.api_routes["/socket.io/*"].cached
    error_message = "Real time goes through the API distribution to the real-time origin, uncached."
  }
}

run "the_waf_blocks_and_limits_the_rate" {
  command = plan

  assert {
    condition     = aws_wafv2_web_acl.this.scope == "CLOUDFRONT" && length([for rule in aws_wafv2_web_acl.this.rule : rule if length(rule.action) > 0 && length(rule.action[0].block) > 0]) == 2
    error_message = "The CloudFront WAF blocks over the request rate per IP and over the rate on the auth paths."
  }

  assert {
    condition     = output.access_log_prefixes["web"] == "web/" && output.access_log_prefixes["api"] == "api/"
    error_message = "Both distributions write their access logs, each under its own prefix."
  }
}

run "the_waf_only_counts_while_observing" {
  command = plan

  variables {
    waf_block_mode = false
  }

  assert {
    condition     = length([for rule in aws_wafv2_web_acl.this.rule : rule if length(rule.action) > 0 && length(rule.action[0].block) > 0]) == 0
    error_message = "Without waf_block_mode, no rule blocks: the WAF only counts."
  }
}

run "the_web_bucket_keeps_its_content_unless_disposable" {
  command = plan

  assert {
    condition     = !aws_s3_bucket.web.force_destroy && aws_s3_bucket_versioning.web.versioning_configuration[0].status == "Enabled"
    error_message = "The web bucket is versioned and keeps its content when the stack is destroyed."
  }
}
