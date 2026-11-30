# Emulator only (coverage.json): the bootstrap function would have to run inside the VPC against the instance, and
# the rotation function comes from the Serverless Application Repository, which no emulator serves. The simulated
# deploy creates the databases and roles in the emulator PostgreSQL instead.

resource "aws_lambda_invocation" "bootstrap" {
  count = 0
}

locals {
  rotation_enabled = false
}
