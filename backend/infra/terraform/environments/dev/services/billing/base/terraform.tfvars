region       = "us-east-1"
state_bucket = "node-template-dev-tfstate"

service_name = "billing"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

workers = {
  usage    = { queue = "billing-usage" }
  identity = { queue = "billing-identity" }
}

# Non-secret values. Trial and grace days are a business decision: the service does not start without
# them, and these are the template defaults.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice (ADR 0040).
environment_variables = {
  BILLING_TRIAL_DAYS           = "14"
  BILLING_GRACE_DAYS           = "7"
  BILLING_INVOICE_SERIES       = "FAC"
  BILLING_TRIAL_PLAN           = "inicio"
  BILLING_PAYMENT_PROVIDER     = "fake"
  BILLING_FAKE_PAYMENT_OUTCOME = "approved"
  TRUST_PROXY_HOPS             = "2"
}

# Secrets created outside this stack (variable name to ARN, with an optional JSON key).
secrets = {}

database_access = true
