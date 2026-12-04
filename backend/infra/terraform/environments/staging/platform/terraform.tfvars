region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

# One VPC Lattice service per directory under environments/staging/services, for its internal API (ADR 0040).
services = ["billing", "identity", "notifications", "reports", "tasks"]

# Alarms and costs: a destination is required in staging. The mailbox is not committed: the deploy passes it
# as TF_VAR_alarm_email, and the plan fails without it. Example values (REEMPLAZAR, example.com) are rejected.
# An existing SNS topic can replace it with alarm_topic_arn.
monthly_budget = 400

# Real time (ADR 0045): the ALB behind CloudFront, its regional certificate and its origin record
# realtime-us.staging.example.com are created in the environment zone of the global stack, with no value here.

# Inside the VPC (ADR 0045): the internal API ALB and the OpenObserve ALB serve HTTPS with regional certificates
# for api-internal-us.<zone> and observability-us.<zone>, which this stack issues; the plan fails without it.
internal_alb_tls = true

# Email of notifications: SES sends from the environment zone and publishes its DKIM, SPF and DMARC records there.
ses_domain = "staging.example.com"

# Files. Not created without a value.
# files_cors_allowed_origins    = ["https://app.staging.example.com"]

# OpenObserve runs with compute (ADR 0046); its root login is observability@<domain> unless set here.
# observability_root_user_email = "observability@example.com"

secret_recovery_window_days = 7
log_retention_days          = 30
