region       = "us-east-1"
state_bucket = "node-template-dev-tfstate"

service_name = "billing"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

workers = {
  usage    = { queue = "billing-usage" }
  identity = { queue = "billing-identity" }
}

# Non-secret values. Trial and grace days, the trial plan and the plan catalog are a business decision: the
# service does not start without the first three, and these are the template defaults.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice.
environment_variables = {
  BILLING_TRIAL_DAYS           = "14"
  BILLING_GRACE_DAYS           = "7"
  BILLING_INVOICE_SERIES       = "FAC"
  BILLING_TRIAL_PLAN           = "inicio"
  BILLING_PLAN_CATALOG         = <<-EOT
    [
      {
        "code": "inicio",
        "name": "Inicio",
        "priceMinor": 49900,
        "currency": "COP",
        "periodicity": "monthly",
        "quotas": [
          {
            "metric": "users",
            "limit": 5
          },
          {
            "metric": "api_calls",
            "limit": 10000
          }
        ],
        "features": [
          "billing"
        ]
      },
      {
        "code": "pro",
        "name": "Pro",
        "priceMinor": 189000,
        "currency": "COP",
        "periodicity": "monthly",
        "quotas": [
          {
            "metric": "users",
            "limit": 25
          },
          {
            "metric": "api_calls",
            "limit": 100000
          },
          {
            "metric": "storage_gb",
            "limit": 50
          }
        ],
        "features": [
          "billing",
          "webhooks",
          "advanced_reports"
        ]
      },
      {
        "code": "empresa",
        "name": "Empresa",
        "priceMinor": 110000,
        "currency": "USD",
        "periodicity": "annual",
        "quotas": [
          {
            "metric": "users",
            "limit": 200
          },
          {
            "metric": "api_calls",
            "limit": 1000000
          },
          {
            "metric": "storage_gb",
            "limit": 500
          }
        ],
        "features": [
          "ai_assistant",
          "webhooks",
          "billing",
          "advanced_reports"
        ]
      }
    ]
  EOT
  BILLING_PAYMENT_PROVIDER     = "fake"
  BILLING_FAKE_PAYMENT_OUTCOME = "approved"
}

# One-off tasks besides migrate: seed runs after the last service.
one_off_tasks = {
  seed = { phase = "after_services" }
}

# Secrets created outside this stack (variable name to ARN, with an optional JSON key).
secrets = {}

database_access = true
