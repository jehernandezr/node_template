# Shared compute: ECS cluster, OpenObserve, the HTTP API with its internal ALB and the real-time ALB
# behind CloudFront. Services connect to them from their own stack.

locals {
  network = var.compute_enabled ? data.terraform_remote_state.network[0].outputs : null

  realtime_alb_enabled = var.compute_enabled
  api_alb_enabled      = var.compute_enabled

  # The real-time origin host of ADR 0045: realtime-<code>.<env>.<domain>, and realtime-<code>.<domain> in prod, in
  # the environment zone the global stack creates.
  region_code    = one([for code, region in var.regions : code if region.aws_region == var.region])
  zone_name      = var.environment == "prod" ? var.domain : "${var.environment}.${var.domain}"
  realtime_host  = "realtime-${local.region_code}.${local.zone_name}"
  realtime_https = 443

  # The hosts of the internal ALBs when they serve TLS (ADR 0045): API Gateway verifies the API one through the VPC
  # link, and the services export to OpenObserve at the other, whose record points at its internal ALB.
  internal_tls           = var.compute_enabled && coalesce(var.internal_alb_tls, contains(["staging", "prod"], var.environment))
  internal_api_host      = "api-internal-${local.region_code}.${local.zone_name}"
  observability_host     = "observability-${local.region_code}.${local.zone_name}"
  internal_certificates  = local.internal_tls ? { api = local.internal_api_host, observability = local.observability_host } : {}
  observability_tls_host = local.internal_tls && var.observability_enabled ? local.observability_host : null
}

resource "aws_acm_certificate" "internal" {
  for_each = local.internal_certificates

  domain_name       = each.value
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "internal_validation" {
  for_each = local.internal_certificates

  zone_id         = data.aws_route53_zone.environment[0].zone_id
  name            = one(aws_acm_certificate.internal[each.key].domain_validation_options).resource_record_name
  type            = one(aws_acm_certificate.internal[each.key].domain_validation_options).resource_record_type
  records         = [one(aws_acm_certificate.internal[each.key].domain_validation_options).resource_record_value]
  ttl             = 300
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "internal" {
  for_each = local.internal_certificates

  certificate_arn         = aws_acm_certificate.internal[each.key].arn
  validation_record_fqdns = [aws_route53_record.internal_validation[each.key].fqdn]
}

# One CMK per environment for the service logs (Fargate tasks and Lambdas, with their
# environment variables and async DLQs). One key per component multiplied the cost and
# the KMS calls without isolating anything that matters: each component's roles already limit
# which log group they write to. ECS Exec keeps the cluster key.
module "compute_logs_kms" {
  count  = var.compute_enabled ? 1 : 0
  source = "../../modules/kms-key"

  alias       = "${var.name_prefix}-compute-logs"
  description = "Encryption of the compute logs, environment variables and DLQ of ${var.name_prefix}"
  log_group_arns = [
    "arn:${data.aws_partition.current.partition}:logs:${var.region}:${data.aws_caller_identity.current.account_id}:log-group:/ecs/${var.name_prefix}/*",
    "arn:${data.aws_partition.current.partition}:logs:${var.region}:${data.aws_caller_identity.current.account_id}:log-group:/aws/lambda/${var.name_prefix}-*",
  ]
  service_principals = [{ sid = "AllowSqsUse", services = ["sqs.amazonaws.com"] }]
}

module "ecs_cluster" {
  count  = var.compute_enabled ? 1 : 0
  source = "../../modules/ecs-cluster"

  name_prefix = var.name_prefix
}

# OpenObserve behind its internal ALB, which admits only the VPC CIDR; operators reach the console through ECS
# Exec with SSM port forwarding (ADR 0046). Each service exports to it directly, with no Collector.
module "observability" {
  count  = var.compute_enabled && var.observability_enabled ? 1 : 0
  source = "../../modules/observability"

  name_prefix                      = var.name_prefix
  vpc_id                           = local.network.vpc_id
  vpc_cidr                         = local.network.vpc_cidr
  subnet_ids                       = local.network.private_subnet_ids
  cluster_arn                      = module.ecs_cluster[0].cluster_arn
  create_internal_alb              = true
  internal_alb_client_cidr_blocks  = [local.network.vpc_cidr]
  internal_alb_deletion_protection = var.alb_deletion_protection
  root_user_email                  = coalesce(var.observability_root_user_email, "observability@${var.domain}")
  exec_kms_key_arn                 = module.ecs_cluster[0].kms_key_arn
  data_retention_days              = var.observability_data_retention_days
  secret_recovery_window_days      = var.secret_recovery_window_days
  storage_force_destroy            = var.force_destroy_buckets
  permissions_boundary             = local.pipeline_boundary_arn
  internal_alb_certificate_arn     = local.internal_tls ? aws_acm_certificate_validation.internal["observability"].certificate_arn : null
  internal_alb_https               = local.internal_tls
  public_hostname                  = local.observability_tls_host
}

resource "aws_route53_record" "observability" {
  count = local.observability_tls_host == null ? 0 : 1

  zone_id = data.aws_route53_zone.environment[0].zone_id
  name    = local.observability_tls_host
  type    = "A"

  alias {
    name                   = module.observability[0].alb_dns_name
    zone_id                = module.observability[0].alb_zone_id
    evaluate_target_health = false
  }
}

# --- HTTP API ----------------------------------------------------------------
# A single API for all services, behind CloudFront and its WAF (edge stack).
# Each service adds its routes: Lambda directly or Fargate through the VPC link and the internal ALB.

module "http_api" {
  count  = var.compute_enabled ? 1 : 0
  source = "../../modules/http-api"

  name_prefix = var.name_prefix
  vpc_link = local.api_alb_enabled ? {
    vpc_id     = local.network.vpc_id
    subnet_ids = local.network.private_subnet_ids
  } : null
  throttling_burst_limit      = var.api_throttling_burst_limit
  throttling_rate_limit       = var.api_throttling_rate_limit
  log_retention_days          = var.log_retention_days
  secret_recovery_window_days = var.secret_recovery_window_days
  permissions_boundary        = local.pipeline_boundary_arn
}

# Internal ALB for the APIs that run on Fargate. It always exists with compute (ADR 0039), so a service
# changes its API runtime without touching this stack. Only the VPC link reaches it.
module "api_alb" {
  count  = local.api_alb_enabled ? 1 : 0
  source = "../../modules/alb"

  name_prefix                = var.name_prefix
  name                       = "api"
  internal                   = true
  vpc_id                     = local.network.vpc_id
  subnet_ids                 = local.network.private_subnet_ids
  certificate_arn            = local.internal_tls ? aws_acm_certificate_validation.internal["api"].certificate_arn : null
  https                      = local.internal_tls
  ingress_cidr_blocks        = []
  ingress_ipv6_cidr_blocks   = []
  ingress_security_group_ids = [module.http_api[0].vpc_link_security_group_id]
  idle_timeout_seconds       = 60
  deletion_protection        = var.alb_deletion_protection
  access_logs_force_destroy  = var.force_destroy_buckets
}

resource "aws_vpc_security_group_egress_rule" "vpc_link_to_api_alb" {
  count = local.api_alb_enabled ? 1 : 0

  security_group_id            = module.http_api[0].vpc_link_security_group_id
  referenced_security_group_id = module.api_alb[0].security_group_id
  from_port                    = module.api_alb[0].listener_port
  to_port                      = module.api_alb[0].listener_port
  ip_protocol                  = "tcp"
  description                  = "VPC link to the internal ALB of the APIs"
}

# --- Realtime ------------------------------------------------------------------
# Socket.IO and SSE reach this ALB only through the API distribution of the edge stack, because API Gateway HTTP
# cannot carry them. The ALB admits only the CloudFront origin-facing addresses, and each service rule on its listener
# requires X-Origin-Verify. Services with realtime add their rule to the listener.

# The environment zone the global stack creates; the real-time records and, by default, the SES records go there.
data "aws_route53_zone" "environment" {
  count = var.compute_enabled ? 1 : 0

  name         = local.zone_name
  private_zone = false
}

data "aws_ec2_managed_prefix_list" "cloudfront" {
  count = local.realtime_alb_enabled ? 1 : 0

  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_acm_certificate" "realtime" {
  count = local.realtime_alb_enabled ? 1 : 0

  domain_name       = local.realtime_host
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "realtime_validation" {
  count = local.realtime_alb_enabled ? 1 : 0

  zone_id         = data.aws_route53_zone.environment[0].zone_id
  name            = one(aws_acm_certificate.realtime[0].domain_validation_options).resource_record_name
  type            = one(aws_acm_certificate.realtime[0].domain_validation_options).resource_record_type
  records         = [one(aws_acm_certificate.realtime[0].domain_validation_options).resource_record_value]
  ttl             = 300
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "realtime" {
  count = local.realtime_alb_enabled ? 1 : 0

  certificate_arn         = aws_acm_certificate.realtime[0].arn
  validation_record_fqdns = [aws_route53_record.realtime_validation[0].fqdn]
}

module "realtime_alb" {
  count  = local.realtime_alb_enabled ? 1 : 0
  source = "../../modules/alb"

  name_prefix               = var.name_prefix
  name                      = "rt"
  vpc_id                    = local.network.vpc_id
  subnet_ids                = local.network.public_subnet_ids
  certificate_arn           = aws_acm_certificate_validation.realtime[0].certificate_arn
  https                     = true
  ingress_cidr_blocks       = []
  ingress_ipv6_cidr_blocks  = []
  idle_timeout_seconds      = var.alb_idle_timeout_seconds
  deletion_protection       = var.alb_deletion_protection
  access_logs_force_destroy = var.force_destroy_buckets
}

resource "aws_vpc_security_group_ingress_rule" "realtime_from_cloudfront" {
  count = local.realtime_alb_enabled ? 1 : 0

  security_group_id = module.realtime_alb[0].security_group_id
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront[0].id
  from_port         = local.realtime_https
  to_port           = local.realtime_https
  ip_protocol       = "tcp"
  description       = "HTTPS from the CloudFront origin-facing addresses only"
}

resource "aws_route53_record" "realtime" {
  count = local.realtime_alb_enabled ? 1 : 0

  zone_id = data.aws_route53_zone.environment[0].zone_id
  name    = local.realtime_host
  type    = "A"

  alias {
    name                   = module.realtime_alb[0].dns_name
    zone_id                = module.realtime_alb[0].zone_id
    evaluate_target_health = true
  }
}
