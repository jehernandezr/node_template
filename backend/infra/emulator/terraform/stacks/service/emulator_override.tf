# Emulator only (coverage.json): Moto does not implement GetRule or RegisterTargets for VPC Lattice. The Lattice
# service, its target group, listener and auth policy are still applied.

resource "aws_vpclattice_listener_rule" "internal_api" {
  count = 0
}

resource "aws_vpclattice_target_group_attachment" "internal_api" {
  count = 0
}

# The Lambda functions run in LocalStack on the emulator network, so their environment gets the same emulator
# settings as the containers of the service (backend/infra/emulator/runtime.json), from emulator_variables.tf: the
# variables it sets and those it removes.

locals {
  lambda_environment = {
    for key, c in local.component : key => {
      for name, value in merge(local.base.lambda_environment, c.environment, var.emulator_lambda_environment) :
      name => value if !contains(var.emulator_lambda_removed, name)
    }
  }
}
