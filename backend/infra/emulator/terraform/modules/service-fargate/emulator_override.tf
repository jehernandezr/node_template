# Emulator only (coverage.json): Moto does not implement ListTagsForResource for Application Auto Scaling, which the
# provider reads after every create, so the scaling target and its policies are not applied. The queue alarms that
# would trigger the policies are still applied, without actions, and the outputs name what AWS would.

resource "aws_appautoscaling_target" "this" {
  count = 0
}

resource "aws_appautoscaling_policy" "cpu" {
  count              = 0
  service_namespace  = "ecs"
  scalable_dimension = "ecs:service:DesiredCount"
  resource_id        = local.emulator_autoscaling_resource_id
}

resource "aws_appautoscaling_policy" "memory" {
  count              = 0
  service_namespace  = "ecs"
  scalable_dimension = "ecs:service:DesiredCount"
  resource_id        = local.emulator_autoscaling_resource_id
}

resource "aws_appautoscaling_policy" "sqs_out" {
  count              = 0
  service_namespace  = "ecs"
  scalable_dimension = "ecs:service:DesiredCount"
  resource_id        = local.emulator_autoscaling_resource_id
}

resource "aws_appautoscaling_policy" "sqs_in" {
  count              = 0
  service_namespace  = "ecs"
  scalable_dimension = "ecs:service:DesiredCount"
  resource_id        = local.emulator_autoscaling_resource_id
}

resource "aws_cloudwatch_metric_alarm" "sqs_backlog_high" {
  alarm_actions = []
}

resource "aws_cloudwatch_metric_alarm" "sqs_backlog_empty" {
  alarm_actions = []
}

output "min_capacity" {
  value = var.min_capacity
}

output "max_capacity" {
  value = var.max_capacity
}

output "autoscaling_resource_id" {
  value = local.emulator_autoscaling_resource_id
}
