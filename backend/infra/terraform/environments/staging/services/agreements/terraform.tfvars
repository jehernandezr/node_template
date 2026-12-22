region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "agreements"

# API on Fargate behind the internal ALB, with the listener priority of the service in
# listener-priorities.json. Its runtime is set in base/terraform.tfvars.
api = {
  route_prefixes    = ["/v1/agreements"]
  desired_count     = 1
  min_capacity      = 1
  max_capacity      = 2
  spot              = true
  health_check_path = "/health/ready"
}

# Sizes of the workers that service-base defines, under the same keys.
workers = {
  evidence = {}
}
