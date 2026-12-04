output "otlp_http_endpoint" {
  description = "Base OTLP HTTP endpoint of OpenObserve (including the organization): the value of OTEL_EXPORTER_OTLP_ENDPOINT. Exporters append /v1/traces, /v1/metrics and /v1/logs."
  value       = "${local.base_url}/api/${var.organization}"
}

output "console_url" {
  description = "OpenObserve UI URL."
  value       = local.base_url
}

output "secret_arn" {
  description = "ARN of the secret with ZO_ROOT_USER_EMAIL, ZO_ROOT_USER_PASSWORD and OTLP_HEADERS."
  value       = aws_secretsmanager_secret.root.arn
}

output "otlp_headers_value_from" {
  description = "valueFrom of the OTLP headers (Authorization) in the secret: the value of OTEL_EXPORTER_OTLP_HEADERS for each service, as a Fargate secret or in SECRETS_MAP for Lambda."
  value       = "${aws_secretsmanager_secret.root.arn}:OTLP_HEADERS::"
}

output "kms_key_arn" {
  description = "ARN of the KMS key for the secret, the bucket, EFS and the logs. Pass it to secrets_kms_key_arns of service-fargate."
  value       = module.kms.arn
}

output "storage_bucket_name" {
  description = "Name of the S3 bucket where OpenObserve stores data."
  value       = aws_s3_bucket.storage.id
}

output "service_name" {
  description = "OpenObserve ECS service name."
  value       = aws_ecs_service.this.name
}

output "security_group_id" {
  description = "Security group of the OpenObserve tasks."
  value       = aws_security_group.service.id
}

output "alb_dns_name" {
  description = "DNS name of the internal ALB. Null when an existing listener is used."
  value       = var.create_internal_alb ? aws_lb.internal[0].dns_name : null
}

output "alb_zone_id" {
  description = "Route 53 zone ID of the internal ALB, for alias records. Null when an existing listener is used."
  value       = var.create_internal_alb ? aws_lb.internal[0].zone_id : null
}

output "alb_security_group_id" {
  description = "Security group of the internal ALB. OTLP clients send egress to it. Null when an existing listener is used."
  value       = var.create_internal_alb ? aws_security_group.alb[0].id : null
}

output "alb_port" {
  description = "Internal ALB listener port: 443 with a certificate, 80 without one."
  value       = local.tls_internal ? 443 : 80
}

output "alb_internal" {
  description = "Whether OpenObserve is reached only through its internal ALB: true with create_internal_alb, false behind the listener of another ALB."
  value       = var.create_internal_alb ? aws_lb.internal[0].internal : false
}

output "alb_client_cidr_blocks" {
  description = "CIDR blocks the internal ALB admits on its listener port. Empty when an existing listener is used."
  value       = sort([for rule in aws_vpc_security_group_ingress_rule.alb_clients : rule.cidr_ipv4])
}

output "execute_command_enabled" {
  description = "Whether operators reach the console through ECS Exec on the OpenObserve task, with SSM port forwarding."
  value       = aws_ecs_service.this.enable_execute_command
}

output "role_permissions_boundaries" {
  description = "Permissions boundary of each IAM role the module creates, by role name."
  value       = { for role in [aws_iam_role.execution, aws_iam_role.task] : role.name => role.permissions_boundary }
}
