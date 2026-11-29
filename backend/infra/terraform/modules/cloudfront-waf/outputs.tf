output "web_bucket_name" {
  description = "Name of the S3 bucket where the Flutter web build is published."
  value       = aws_s3_bucket.web.id
}

output "web_bucket_arn" {
  description = "ARN of the web bucket."
  value       = aws_s3_bucket.web.arn
}

output "web_kms_key_arn" {
  description = "ARN of the web bucket KMS key. The deploy role needs kms:GenerateDataKey on it."
  value       = module.web_kms.arn
}

output "web_distribution_id" {
  description = "ID of the web distribution, for invalidations."
  value       = aws_cloudfront_distribution.web.id
}

output "web_distribution_arn" {
  description = "ARN of the web distribution."
  value       = aws_cloudfront_distribution.web.arn
}

output "web_domain_name" {
  description = "*.cloudfront.net domain of the web app, target of the alias records."
  value       = aws_cloudfront_distribution.web.domain_name
}

output "api_distribution_id" {
  description = "ID of the API distribution. Null if there is no API origin."
  value       = local.create_api ? aws_cloudfront_distribution.api[0].id : null
}

output "api_distribution_arn" {
  description = "ARN of the API distribution. Null if there is no API origin."
  value       = local.create_api ? aws_cloudfront_distribution.api[0].arn : null
}

output "api_domain_name" {
  description = "*.cloudfront.net domain of the API, target of the alias records. Null if there is no API origin."
  value       = local.create_api ? aws_cloudfront_distribution.api[0].domain_name : null
}

output "api_realtime_paths" {
  description = "Paths of the API distribution that go to the real-time origin. Empty without one."
  value       = local.create_realtime ? var.realtime_path_patterns : []
}

output "api_routes" {
  description = "Each path pattern of the API distribution, * for the default behavior, with the origin it goes to, whether it is cached and whether CloudFront forwards the Host. Empty without the API distribution."
  value = local.create_api ? merge(
    {
      for behavior in aws_cloudfront_distribution.api[0].ordered_cache_behavior : behavior.path_pattern => {
        origin       = behavior.target_origin_id
        cached       = behavior.cache_policy_id != data.aws_cloudfront_cache_policy.disabled.id
        forward_host = behavior.origin_request_policy_id != data.aws_cloudfront_origin_request_policy.all_viewer_except_host.id
      }
    },
    {
      "*" = {
        origin       = aws_cloudfront_distribution.api[0].default_cache_behavior[0].target_origin_id
        cached       = aws_cloudfront_distribution.api[0].default_cache_behavior[0].cache_policy_id != data.aws_cloudfront_cache_policy.disabled.id
        forward_host = var.api_origin_forward_host_header
      }
    },
  ) : {}
}

output "api_origins" {
  description = "Each origin of the API distribution by id: its domain, read timeout and the names of the headers CloudFront adds. Empty without the API distribution."
  value = local.create_api ? {
    for origin in aws_cloudfront_distribution.api[0].origin : origin.origin_id => {
      domain_name  = origin.domain_name
      read_timeout = one(origin.custom_origin_config).origin_read_timeout
      headers      = sort([for header in origin.custom_header : header.name])
    }
  } : {}
}

output "access_log_prefixes" {
  description = "Prefix of the standard access logs of each distribution in the log bucket. Empty without logging_bucket_domain_name."
  value = var.logging_bucket_domain_name == null ? {} : merge(
    { web = one(aws_cloudfront_distribution.web.logging_config).prefix },
    local.create_api ? { api = one(aws_cloudfront_distribution.api[0].logging_config).prefix } : {},
  )
}

output "cloudfront_hosted_zone_id" {
  description = "CloudFront Route 53 zone ID, for the alias records."
  value       = aws_cloudfront_distribution.web.hosted_zone_id
}

output "web_acl_arn" {
  description = "ARN of the WAF attached to both distributions."
  value       = aws_wafv2_web_acl.this.arn
}

output "waf_log_group_name" {
  description = "WAF log group in us-east-1. Null if logging is disabled."
  value       = var.waf_logging_enabled ? aws_cloudwatch_log_group.waf[0].name : null
}

output "web_bucket_lifecycle_rules" {
  description = "Lifecycle rules of the web bucket: noncurrent versions and the release files publish-web.sh tags web-release=stale."
  value       = aws_s3_bucket_lifecycle_configuration.web.rule
}
