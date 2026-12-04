output "web_bucket_name" {
  description = "Bucket for the Flutter web build. Null without CloudFront."
  value       = try(module.cloudfront_waf[0].web_bucket_name, null)
}

output "web_distribution_id" {
  description = "ID of the web distribution, for invalidations. Null without CloudFront."
  value       = try(module.cloudfront_waf[0].web_distribution_id, null)
}

output "web_kms_key_arn" {
  description = "KMS key of the web bucket, for the publishing pipeline."
  value       = try(module.cloudfront_waf[0].web_kms_key_arn, null)
}

output "cloudfront_web_domain_name" {
  description = "Domain of the web distribution."
  value       = try(module.cloudfront_waf[0].web_domain_name, null)
}

output "cloudfront_api_domain_name" {
  description = "Domain of the API distribution."
  value       = try(module.cloudfront_waf[0].api_domain_name, null)
}

output "api_base_url" {
  description = "Public URL of the API, from the first api_aliases entry, that the deploy-smoke suite runs against. Null without CloudFront."
  value       = local.api_enabled && length(local.api_aliases) > 0 ? "https://${local.api_aliases[0]}" : null
}

output "access_logs_bucket" {
  description = "Bucket of the CloudFront standard access logs, under web/ and api/. Null without CloudFront."
  value       = try(aws_s3_bucket.logs[0].bucket, null)
}

output "api_realtime_paths" {
  description = "Paths of the API distribution that go to the real-time ALB. Empty without it."
  value       = try(module.cloudfront_waf[0].api_realtime_paths, [])
}

output "web_acl_arn" {
  description = "ARN of the CloudFront WAF."
  value       = try(module.cloudfront_waf[0].web_acl_arn, null)
}
