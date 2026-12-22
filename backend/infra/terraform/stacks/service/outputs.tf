output "service_name" {
  description = "Service this state belongs to. service-base checks it, so it never reads the state of another service as its own."
  value       = var.service_name
}

output "components" {
  description = "Keys of the service-base components this stack runs (api, realtime, worker-<key>, consumer-<key>, long-job). service-base reads them so it never drops a component that still runs."
  value       = sort(local.declared)
}

output "api_routes" {
  description = "Routes of the service in the shared API."
  value       = try(module.api_routes[0].route_keys, [])
}

output "api_runtime" {
  description = "API runtime from service-base: lambda, fargate or null."
  value       = var.api == null ? null : local.component["api"].runtime
}

output "lambda_functions" {
  description = "Lambda functions of the service (API and consumers): name and role."
  value = merge(
    { for m in module.api_lambda : "api" => { name = m.function_name, role_arn = local.component["api"].role_arn } },
    { for k, m in module.consumer : k => { name = m.function_name, role_arn = local.component["consumer-${k}"].role_arn } },
  )
}

output "ecs_services" {
  description = "ECS services of the service (API, realtime and workers): name, task role, log group and the target group the pipeline requires healthy (null for workers)."
  value = merge(
    { for m in module.api_fargate : "api" => { name = m.service_name, task_role_arn = local.component["api"].role_arn, log_group_name = local.component["api"].log_group_name, target_group_arn = m.target_group_arn } },
    { for m in module.realtime : "realtime" => { name = m.service_name, task_role_arn = local.component["realtime"].role_arn, log_group_name = local.component["realtime"].log_group_name, target_group_arn = m.target_group_arn } },
    { for k, m in module.worker : k => { name = m.service_name, task_role_arn = local.component["worker-${k}"].role_arn, log_group_name = local.component["worker-${k}"].log_group_name, target_group_arn = m.target_group_arn } },
  )
}

output "component_environment_names" {
  description = "Names of the environment variables each component starts with (api, realtime, worker-<key>, consumer-<key>): the service-base environment plus what the runtime modules add. config-coverage.ts reads them from the plan."
  value = merge(
    { for m in module.api_fargate : "api" => m.environment_names },
    { for m in module.api_lambda : "api" => m.environment_names },
    { for m in module.realtime : "realtime" => m.environment_names },
    { for k, m in module.worker : "worker-${k}" => m.environment_names },
    { for k, m in module.consumer : "consumer-${k}" => m.environment_names },
  )
}

output "component_secret_names" {
  description = "Names of the variables each component receives from secrets (api, realtime, worker-<key>, consumer-<key>): valueFrom on Fargate, SECRETS_MAP on Lambda. config-coverage.ts reads them from the plan."
  value = merge(
    { for m in module.api_fargate : "api" => m.secret_names },
    { for m in module.api_lambda : "api" => m.secret_names },
    { for m in module.realtime : "realtime" => m.secret_names },
    { for k, m in module.worker : "worker-${k}" => m.secret_names },
    { for k, m in module.consumer : "consumer-${k}" => m.secret_names },
  )
}

output "alarm_names" {
  description = "Alarms this stack creates for the service: its catalog (API 5xx rate and p99 latency, no healthy targets of a Fargate API, sagas awaiting intervention), one per counter of alarms.counters, and the errors and async DLQ alarms of each Lambda function."
  value = sort(concat(
    aws_cloudwatch_metric_alarm.api_5xx_rate[*].alarm_name,
    aws_cloudwatch_metric_alarm.api_p99_latency[*].alarm_name,
    aws_cloudwatch_metric_alarm.api_no_healthy_targets[*].alarm_name,
    [aws_cloudwatch_metric_alarm.sagas_awaiting_intervention.alarm_name],
    [for counter in aws_cloudwatch_metric_alarm.counter : counter.alarm_name],
    flatten([for function in concat(module.api_lambda, values(module.consumer)) : function.alarm_names]),
  ))
}
