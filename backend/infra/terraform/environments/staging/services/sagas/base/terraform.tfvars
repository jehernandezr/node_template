region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "sagas"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

# One worker runs the outbox relay and the saga log jobs. It polls the retired sagas-start queue, whose commands
# have no handler and go to its dead-letter queue, until the queue leaves the contract.
workers = {
  jobs = { queue = "sagas-start" }
}

# Non-secret values.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice.
environment_variables = {}

# Secrets in Secrets Manager (variable name to ARN).
secrets = {}

database_access = true
