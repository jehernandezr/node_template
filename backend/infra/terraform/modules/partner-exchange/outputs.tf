output "server_id" {
  description = "Id of the Transfer Family server."
  value       = aws_transfer_server.this.id
}

output "endpoint" {
  description = "Host name partners connect to over SFTP."
  value       = aws_transfer_server.this.endpoint
}

output "bucket_id" {
  description = "Name of the exchange bucket, the one S3FileExchange reads and writes under partners/<name>/."
  value       = aws_s3_bucket.this.id
}

output "bucket_arn" {
  description = "ARN of the exchange bucket."
  value       = aws_s3_bucket.this.arn
}

output "kms_key_arn" {
  description = "Key that encrypts the bucket and the session log."
  value       = module.kms.arn
}

output "read_write_policy_json" {
  description = "Policy that lets the service which runs the exchange jobs read, write, move and delete the partners' files."
  value       = data.aws_iam_policy_document.service.json
}
