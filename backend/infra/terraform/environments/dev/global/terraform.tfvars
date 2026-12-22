region       = "us-east-1"
state_bucket = "node-template-dev-tfstate"

github_repository = "jehernandezr/node_template"

# One ECR repository per directory under environments/dev/services.
services = ["agreements", "backoffice-api", "billing", "files", "identity", "notifications", "reports", "sagas", "tasks", "webhooks"]

# Services whose service stack runs real time: the pull request plan role may not read their service state.
realtime_services = ["notifications"]

# Accounts that promote from dev. Add each one after its global stack exists (first-deploy.md).
# promotion_account_ids = { staging = "222222222222", prod = "333333333333" }
promotion_account_ids = {}

# dev is disposable: allows deleting the artifacts bucket and the repositories with content.
force_destroy_artifacts = true
