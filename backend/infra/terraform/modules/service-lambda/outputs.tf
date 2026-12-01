output "function_name" {
  description = "Name of the Lambda function."
  value       = aws_lambda_function.this.function_name
}

output "invoke_arn" {
  description = "Invoke ARN, for API Gateway integrations."
  value       = aws_lambda_function.this.invoke_arn
}

output "function_arn" {
  description = "ARN of the Lambda function."
  value       = aws_lambda_function.this.arn
}

output "async_dlq_arn" {
  description = "ARN of the queue for failed asynchronous invocations."
  value       = aws_sqs_queue.dlq.arn
}

output "event_source_mapping_uuid" {
  description = "UUID of the SQS queue event source mapping. Null without a queue."
  value       = try(aws_lambda_event_source_mapping.sqs[0].uuid, null)
}

output "event_source_queue_arn" {
  description = "ARN of the queue the event source mapping delivers from. Null without a queue."
  value       = try(aws_lambda_event_source_mapping.sqs[0].event_source_arn, null)
}

output "event_source_batch_size" {
  description = "Most messages the event source mapping delivers in one batch. Null without a queue."
  value       = try(aws_lambda_event_source_mapping.sqs[0].batch_size, null)
}

output "handler" {
  description = "Handler the function runs, such as lambda.handler or lambda.consumer."
  value       = aws_lambda_function.this.handler
}

output "environment_names" {
  description = "Names of the environment variables the function starts with, sorted."
  value       = sort(keys(local.function_environment))
}

output "secret_names" {
  description = "Names of the variables the function reads from secrets at startup, the keys of its SECRETS_MAP, sorted."
  value       = sort(keys(jsondecode(lookup(local.function_environment, "SECRETS_MAP", "{}"))))
}

output "alarm_names" {
  description = "Names of the alarms of the function: its invocation errors and its async DLQ."
  value       = [aws_cloudwatch_metric_alarm.errors.alarm_name, aws_cloudwatch_metric_alarm.async_dlq_not_empty.alarm_name]
}
