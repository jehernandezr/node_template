region       = "us-east-1"
state_bucket = "node-template-dev-tfstate"

service_name = "notifications"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate", ses_send = true }

# Realtime runs on Fargate; it neither publishes nor consumes.
realtime = {}

# The workers turn events into notices (which send email) and close connections of revoked sessions.
workers = {
  triggers         = { queue = "notifications-triggers", ses_send = true }
  realtime-control = { queue = "notifications-realtime-control" }
}

# Non-secret values.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice (ADR 0040).
environment_variables = {
  NOTIFICATIONS_EMAIL_SENDER         = "ses"
  NOTIFICATIONS_PUSH_SENDER          = "memory"
  NOTIFICATIONS_FROM_ADDRESS         = "no-reply@dev.node-template.dev"
  NOTIFICATIONS_INBOX_RETENTION_DAYS = "90"
  REALTIME_HOST                      = "service"
  REALTIME_TRANSPORTS                = "sse,socketio"
  REALTIME_AUTH                      = "bearer"
  TRUST_PROXY_HOPS                   = "2"
}

# Secrets this stack generates once, without their values reaching the state (ADR 0041).
generated_secrets = ["NOTIFICATIONS_EMAIL_PEPPER"]

# Secrets created outside this stack (variable name to ARN, with an optional JSON key).
secrets = {}

database_access = true
