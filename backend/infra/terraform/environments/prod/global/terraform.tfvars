region       = "us-east-1"
state_bucket = "node-template-prod-tfstate"

github_repository = "jehernandezr/node_template"

# One ECR repository per directory under environments/prod/services.
services = ["agreements", "backoffice-api", "billing", "files", "identity", "notifications", "reports", "sagas", "tasks", "webhooks"]

# Services whose service stack runs real time: the pull request plan role may not read their service state.
realtime_services = ["notifications"]
