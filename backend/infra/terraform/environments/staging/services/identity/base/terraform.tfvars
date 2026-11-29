region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "identity"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

# One worker per contract queue: each polls only the queue of its QUEUE_URL.
workers = {
  access-projection = { queue = "identity-access-projection" }
  auth-state        = { queue = "identity-auth-state" }
  billing           = { queue = "identity-billing" }
  password-resets   = { queue = "identity-password-resets" }
}

# Non-secret values. The domains belong to the environment and are adjusted at deploy time.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice (ADR 0040).
environment_variables = {
  AUTH_JWKS_URL               = "https://api.staging.example.com/v1/auth/jwks"
  IDENTITY_AUDIENCES          = "api"
  IDENTITY_DEFAULT_TENANT_ID  = "018f0000-0000-7000-8000-0000000000a1"
  IDENTITY_MAILER             = "notifications"
  IDENTITY_PLATFORM_TENANT_ID = "018f0000-0000-7000-8000-0000000000a2"
  TRUST_PROXY_HOPS            = "2"
  WEBAUTHN_ORIGINS            = "https://app.staging.example.com"
  WEBAUTHN_RP_ID              = "app.staging.example.com"
  WEBAUTHN_RP_NAME            = "Node template staging"
}

# Secrets this stack generates once, without their values reaching the state (ADR 0041). It also creates the
# IDENTITY_SIGNING_KEYS container, which the signing-keys task fills, and, outside prod, the SMOKE_ACCOUNT one.
generated_secrets = [
  "IDENTITY_EMAIL_PEPPER",
  "IDENTITY_TOKEN_PEPPER",
  "IDENTITY_API_KEY_PEPPER",
  "IDENTITY_DEVICE_ID_KEY",
  "IDENTITY_DATA_KEY",
]

# Secrets created outside this stack (variable name to ARN, with an optional JSON key).
secrets = {}

database_access = true
