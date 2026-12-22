output "alarm_topic_arn" {
  description = "SNS topic for alarms and cost notices. Null if there is none."
  value       = local.alarm_topic_arn
}

output "ecs_cluster" {
  description = "ECS cluster: arn, name and kms_key_arn (ECS Exec)."
  value = {
    arn         = module.ecs_cluster.cluster_arn
    name        = module.ecs_cluster.cluster_name
    kms_key_arn = module.ecs_cluster.kms_key_arn
  }
}

output "compute_logs_kms_key_arn" {
  description = "CMK for the logs, environment variables and async DLQs of the services (Fargate and Lambda)."
  value       = module.compute_logs_kms.arn
}

output "observability" {
  description = "OpenObserve: OTLP endpoint, valueFrom of the OTLP headers, CMK, security group of the internal ALB, console URL and ECS service name. Null without observability."
  value = length(module.observability) == 0 ? null : {
    otlp_endpoint           = module.observability[0].otlp_http_endpoint
    otlp_headers_value_from = module.observability[0].otlp_headers_value_from
    kms_key_arn             = module.observability[0].kms_key_arn
    alb_security_group_id   = module.observability[0].alb_security_group_id
    alb_port                = module.observability[0].alb_port
    console_url             = module.observability[0].console_url
    service_name            = module.observability[0].service_name
  }
}

output "http_api" {
  description = "Shared HTTP API: id, execution_arn, endpoint_host (CloudFront origin), authorizer_id, origin_verify_secret_arn and vpc_link_id."
  value = {
    id                       = module.http_api.api_id
    execution_arn            = module.http_api.execution_arn
    endpoint_host            = module.http_api.endpoint_host
    authorizer_id            = module.http_api.authorizer_id
    origin_verify_secret_arn = module.http_api.origin_verify_secret_arn
    origin_verify_kms_arn    = module.http_api.kms_key_arn
    vpc_link_id              = module.http_api.vpc_link_id
  }
}

output "api_alb" {
  description = "Internal ALB for the Fargate APIs: listener_arn, security_group_id, arn_suffix, the LoadBalancer dimension of its metrics, and tls_server_name, the name API Gateway verifies on its certificate (null on plain HTTP, in dev)."
  value = {
    listener_arn      = module.api_alb.listener_arn
    security_group_id = module.api_alb.security_group_id
    arn_suffix        = module.api_alb.arn_suffix
    tls_server_name   = local.internal_tls ? local.internal_api_host : null
  }
}

output "realtime_alb" {
  description = "Real-time ALB behind CloudFront: listener_arn, security_group_id, dns_name, zone_id and origin_host, the host the edge stack sends Socket.IO and SSE to."
  value = {
    listener_arn      = module.realtime_alb.listener_arn
    security_group_id = module.realtime_alb.security_group_id
    dns_name          = module.realtime_alb.dns_name
    zone_id           = module.realtime_alb.zone_id
    origin_host       = local.realtime_host
  }
}

output "files_bucket" {
  description = "User files bucket: name, arn, kms_key_arn, read_write_policy_json and whether GuardDuty scans it (malware_protection). Null if it was not created."
  value = length(module.files_bucket) == 0 ? null : {
    name                   = module.files_bucket[0].bucket_id
    arn                    = module.files_bucket[0].bucket_arn
    kms_key_arn            = module.files_bucket[0].kms_key_arn
    read_write_policy_json = module.files_bucket[0].read_write_policy_json
    malware_protection     = module.files_bucket[0].malware_protection
  }
}

output "ses" {
  description = "SES: events_topic_arn, events_kms_key_arn, send_policy_json and configuration_set_names. Null without ses_domain."
  value = length(module.ses) == 0 ? null : {
    events_topic_arn        = module.ses[0].events_topic_arn
    events_kms_key_arn      = module.ses[0].events_kms_key_arn
    send_policy_json        = module.ses[0].send_policy_json
    configuration_set_names = module.ses[0].configuration_set_names
  }
}

output "ses_dns_records" {
  description = "SES DNS records you must publish if you do not use route53_zone_id."
  value       = try(module.ses[0].dns_records, null)
}

output "smoke_inbox_queue_url" {
  description = "Queue of the deploy smoke test inbox, which the pipeline passes to the suite as SMOKE_INBOX_QUEUE_URL. Null in prod and without ses_domain."
  value       = try(module.smoke_inbox[0].queue_url, null)
}

output "smoke_email_domain" {
  description = "Domain of the deploy smoke test inbox, which the pipeline passes to the suite as SMOKE_EMAIL_DOMAIN. Null in prod and without ses_domain."
  value       = try(module.smoke_inbox[0].domain, null)
}

output "internal_service_urls" {
  description = "Base URL of the internal API of each service, https on its VPC Lattice name. service-base builds INTERNAL_API_BASE_URLS from the entries of its callees."
  value       = { for service, lattice in aws_vpclattice_service.internal : service => "https://${lattice.dns_entry[0].domain_name}" }
}

output "internal_services" {
  description = "VPC Lattice service of each service: id, arn and the listener its stack adds the /internal/calls/* rule to."
  value = {
    for service, lattice in aws_vpclattice_service.internal : service => {
      id          = lattice.id
      arn         = lattice.arn
      listener_id = aws_vpclattice_listener.internal[service].listener_id
    }
  }
}

output "internal_api_functions" {
  description = "Function of the API of each service in lambda_api_services: its name and arn. service-base builds INTERNAL_API_FUNCTIONS and the lambda:InvokeFunction permission from the entries of its callees."
  value = {
    for service in var.lambda_api_services : service => {
      name = "${var.name_prefix}-${service}-api"
      arn  = "arn:${data.aws_partition.current.partition}:lambda:${var.region}:${data.aws_caller_identity.current.account_id}:function:${var.name_prefix}-${service}-api"
    }
  }
}

output "lattice" {
  description = "VPC Lattice service network: its id and the role ECS registers Fargate API tasks in Lattice target groups with."
  value = {
    service_network_id      = aws_vpclattice_service_network.internal.id
    ecs_infrastructure_role = aws_iam_role.ecs_lattice.arn
  }
}
