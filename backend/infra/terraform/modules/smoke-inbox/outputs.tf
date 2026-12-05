output "domain" {
  description = "Domain whose every address lands in the queue: the suite signs up with addresses of it."
  value       = var.domain
}

output "queue_url" {
  description = "URL of the queue that holds each received email as the SES notification inside an SNS envelope."
  value       = aws_sqs_queue.this.id
}

output "queue_arn" {
  description = "ARN of the queue, for a role that reads it."
  value       = aws_sqs_queue.this.arn
}
