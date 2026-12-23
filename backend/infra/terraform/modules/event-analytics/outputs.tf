output "events_bucket_id" {
  description = "Bucket S3EventBatchWriter writes the event batches to."
  value       = aws_s3_bucket.this["events"].id
}

output "database" {
  description = "Glue database of the event table."
  value       = aws_glue_catalog_database.this.name
}

output "table" {
  description = "Name of the event table AthenaAnalyticsQueries reads."
  value       = aws_glue_catalog_table.events.name
}

output "workgroup" {
  description = "Athena workgroup the queries run in, with its result location and scan limit enforced."
  value       = aws_athena_workgroup.this.name
}

output "writer_policy_json" {
  description = "Policy for the role of a service that records events."
  value       = data.aws_iam_policy_document.writer.json
}

output "reader_policy_json" {
  description = "Policy for the role of a service that queries the events."
  value       = data.aws_iam_policy_document.reader.json
}
