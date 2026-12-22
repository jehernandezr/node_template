# Every object created in the bucket goes to EventBridge, where the messaging stack routes it to the files-storage
# queue: the storage event is the second trigger of an upload's completion, after the client's own call.
resource "aws_s3_bucket_notification" "this" {
  bucket      = aws_s3_bucket.this.id
  eventbridge = true
}
