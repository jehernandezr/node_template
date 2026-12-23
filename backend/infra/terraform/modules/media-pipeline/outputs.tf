output "bucket_id" {
  description = "Bucket of the uploads (uploads/) and the renditions (videos/)."
  value       = aws_s3_bucket.this.id
}

output "bucket_arn" {
  description = "ARN of the media bucket, for the CloudFront origin."
  value       = aws_s3_bucket.this.arn
}

output "mediaconvert_role_arn" {
  description = "Role MediaConvertTranscoder passes to each job."
  value       = aws_iam_role.mediaconvert.arn
}

output "queue_arn" {
  description = "Queue MediaConvertTranscoder submits the jobs to."
  value       = aws_media_convert_queue.this.arn
}

output "service_policy_json" {
  description = "Policy for the role of the service that uploads, transcodes and runs live channels."
  value       = data.aws_iam_policy_document.service.json
}
