region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "reports"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

workers = {
  runs                = { queue = "reports-runs" }
  projections         = { queue = "reports-projections" }
  finance-projections = { queue = "reports-finance-projections" }
}

# Non-secret values.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice (ADR 0040).
environment_variables = {
  REPORTS_MAX_RESULT_BYTES = "1000000"
  REPORTS_RESULT_STORE     = "row"
  REPORTS_RESULT_TTL_DAYS  = "30"
  TRUST_PROXY_HOPS         = "2"
}

# Secrets created outside this stack (variable name to ARN, with an optional JSON key).
secrets = {}

database_access = true
