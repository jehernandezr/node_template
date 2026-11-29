region       = "us-east-1"
state_bucket = "node-template-dev-tfstate"

# One VPC Lattice service per directory under environments/dev/services, for its internal API (ADR 0040).
services = ["billing", "identity", "notifications", "reports", "tasks"]

# Alarms and costs. Optional in dev; the budget needs an alarm destination. The mailbox is not committed: the
# deploy passes it as TF_VAR_alarm_email.
# monthly_budget = 150

# Real time (ADR 0045): the ALB behind CloudFront, its regional certificate and its origin record
# realtime-us.dev.example.com are created in the environment zone of the global stack, with no value here.

# Email of notifications: SES sends from the environment zone and publishes its DKIM, SPF and DMARC records there.
ses_domain = "dev.example.com"

# Files and observability. Not created without a value.
# files_cors_allowed_origins    = ["https://app.dev.example.com"]
# observability_root_user_email = "observability-dev@your-domain"

# Dev is disposable: allows deleting buckets, ALB and secrets immediately.
force_destroy_buckets       = true
alb_deletion_protection     = false
secret_recovery_window_days = 0
log_retention_days          = 14
