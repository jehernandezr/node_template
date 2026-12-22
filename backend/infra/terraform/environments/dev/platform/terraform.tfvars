region       = "us-east-1"
state_bucket = "node-template-dev-tfstate"

# One VPC Lattice service per directory under environments/dev/services, for its internal API.
services = ["agreements", "backoffice-api", "billing", "files", "identity", "notifications", "reports", "sagas", "tasks", "webhooks"]

# The services whose API runs on Lambda: their callers invoke the function directly.
lambda_api_services = ["tasks"]

# Alarms and costs. Optional in dev; the budget needs an alarm destination. The mailbox is not committed: the
# deploy passes it as TF_VAR_alarm_email.
# monthly_budget = 150

# Real time: the ALB behind CloudFront, its regional certificate and its origin record
# realtime-us.dev.example.com are created in the environment zone of the global stack, with no value here.

# Email of notifications: SES sends from the environment zone and publishes its DKIM, SPF and DMARC records there.
ses_domain = "dev.example.com"

# Files: the bucket of the files service, which the web app uploads to with presigned URLs.
files_cors_allowed_origins = ["https://app.dev.example.com"]

# OpenObserve runs with compute; its root login is observability@<domain> unless set here.
# observability_root_user_email = "observability@example.com"

# Dev is disposable: allows deleting buckets, ALB and secrets immediately.
force_destroy_buckets       = true
alb_deletion_protection     = false
secret_recovery_window_days = 0
log_retention_days          = 14
