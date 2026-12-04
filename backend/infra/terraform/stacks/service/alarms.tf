# The alarm catalog of the service (ADR 0046), sent to the alarm topic of the platform stack: the 5xx rate and p99
# latency of its API, and its sagas that stop for a person. The DLQ and oldest message age alarms of its queues come
# from the messaging stack, which owns the queues; each Lambda function adds its own errors and async DLQ alarms.
# A Fargate API reads the target group metrics of the internal ALB, plus its healthy target count: with no healthy
# task the ALB answers 5xx itself, which no target metric counts; a Lambda API reads its invocations and duration,
# and the HttpServerErrors counter LambdaBootstrap writes as an embedded metric for each 5xx answer. The saga counter
# comes the same way from the SagaInterventionAlarm of every process, the scheduled job counter from the JobRunner of
# every process, and each counter of alarms.counters from the one service that writes it, such as UnexpectedPayments
# from billing.

locals {
  alarm_prefix  = "${var.name_prefix}-${local.svc}"
  alarm_actions = local.platform.alarm_topic_arn == null ? [] : [local.platform.alarm_topic_arn]

  alarm_namespace         = "Platform"
  alarm_service_dimension = { Service = local.svc }

  alarm_counters = {
    UnexpectedPayments = {
      suffix      = "unexpected-payments"
      description = "An approved charge matched no attempt of an invoice of ${local.svc} that was already paid; refund it"
    }
  }

  api_alarm_metrics = local.api_fargate ? {
    errors   = { namespace = "AWS/ApplicationELB", name = "HTTPCode_Target_5XX_Count", dimensions = local.api_target_dimensions }
    requests = { namespace = "AWS/ApplicationELB", name = "RequestCount", dimensions = local.api_target_dimensions }
    latency  = { namespace = "AWS/ApplicationELB", name = "TargetResponseTime", dimensions = local.api_target_dimensions, threshold = var.alarms.p99_latency_ms / 1000 }
    } : local.api_lambda ? {
    errors   = { namespace = local.alarm_namespace, name = "HttpServerErrors", dimensions = local.alarm_service_dimension }
    requests = { namespace = "AWS/Lambda", name = "Invocations", dimensions = local.api_function_dimensions }
    latency  = { namespace = "AWS/Lambda", name = "Duration", dimensions = local.api_function_dimensions, threshold = var.alarms.p99_latency_ms }
  } : null

  api_target_dimensions = local.api_fargate ? {
    TargetGroup  = module.api_fargate[0].target_group_arn_suffix
    LoadBalancer = local.platform.api_alb.arn_suffix
  } : {}
  api_function_dimensions = local.api_lambda ? { FunctionName = module.api_lambda[0].function_name } : {}
}

resource "aws_cloudwatch_metric_alarm" "api_5xx_rate" {
  count = local.api_alarm_metrics == null ? 0 : 1

  alarm_name          = "${local.alarm_prefix}-api-5xx-rate"
  alarm_description   = "More than ${var.alarms.error_rate_percent}% of the requests to the API of ${local.svc} answered 5xx"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = var.alarms.evaluation_periods
  threshold           = var.alarms.error_rate_percent
  treat_missing_data  = "notBreaching"

  metric_query {
    id          = "rate"
    expression  = "IF(requests > 0, 100 * errors / requests, 0)"
    label       = "5xx rate (%)"
    return_data = true
  }

  dynamic "metric_query" {
    for_each = { for key in ["errors", "requests"] : key => local.api_alarm_metrics[key] }

    content {
      id = metric_query.key

      metric {
        namespace   = metric_query.value.namespace
        metric_name = metric_query.value.name
        dimensions  = metric_query.value.dimensions
        stat        = "Sum"
        period      = 300
      }
    }
  }

  alarm_actions = local.alarm_actions
  ok_actions    = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "api_p99_latency" {
  count = local.api_alarm_metrics == null ? 0 : 1

  alarm_name          = "${local.alarm_prefix}-api-p99-latency"
  alarm_description   = "The p99 latency of the API of ${local.svc} is above ${var.alarms.p99_latency_ms} ms"
  namespace           = local.api_alarm_metrics.latency.namespace
  metric_name         = local.api_alarm_metrics.latency.name
  dimensions          = local.api_alarm_metrics.latency.dimensions
  extended_statistic  = "p99"
  period              = 300
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = var.alarms.evaluation_periods
  threshold           = local.api_alarm_metrics.latency.threshold
  treat_missing_data  = "notBreaching"

  alarm_actions = local.alarm_actions
  ok_actions    = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "api_no_healthy_targets" {
  count = local.api_fargate ? 1 : 0

  alarm_name          = "${local.alarm_prefix}-api-no-healthy-targets"
  alarm_description   = "The API of ${local.svc} has no healthy task behind the internal ALB, which then answers 5xx itself"
  namespace           = "AWS/ApplicationELB"
  metric_name         = "HealthyHostCount"
  dimensions          = local.api_target_dimensions
  statistic           = "Minimum"
  period              = 60
  comparison_operator = "LessThanThreshold"
  evaluation_periods  = var.alarms.evaluation_periods
  threshold           = 1
  treat_missing_data  = "breaching"

  alarm_actions = local.alarm_actions
  ok_actions    = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "sagas_awaiting_intervention" {
  alarm_name          = "${local.alarm_prefix}-sagas-awaiting-intervention"
  alarm_description   = "A saga of ${local.svc} stopped in RequiresIntervention or CompensationFailed and waits for a person"
  namespace           = local.alarm_namespace
  metric_name         = "SagasAwaitingIntervention"
  dimensions          = local.alarm_service_dimension
  statistic           = "Sum"
  period              = 300
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  threshold           = 0
  treat_missing_data  = "notBreaching"

  alarm_actions = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "scheduled_job_failures" {
  alarm_name          = "${local.alarm_prefix}-scheduled-job-failures"
  alarm_description   = "A scheduled job of ${local.svc} threw or left items it could not handle; the Job dimension names it"
  namespace           = local.alarm_namespace
  metric_name         = "ScheduledJobFailures"
  dimensions          = local.alarm_service_dimension
  statistic           = "Sum"
  period              = 300
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  threshold           = 0
  treat_missing_data  = "notBreaching"

  alarm_actions = local.alarm_actions
}

resource "aws_cloudwatch_metric_alarm" "counter" {
  for_each = toset(var.alarms.counters)

  alarm_name          = "${local.alarm_prefix}-${local.alarm_counters[each.key].suffix}"
  alarm_description   = local.alarm_counters[each.key].description
  namespace           = local.alarm_namespace
  metric_name         = each.key
  dimensions          = local.alarm_service_dimension
  statistic           = "Sum"
  period              = 300
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  threshold           = 0
  treat_missing_data  = "notBreaching"

  alarm_actions = local.alarm_actions
}
