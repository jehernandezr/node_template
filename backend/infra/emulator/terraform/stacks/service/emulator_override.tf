# Emulator only (coverage.json): Moto does not implement GetRule or RegisterTargets for VPC Lattice. The Lattice
# service, its target group, listener and auth policy are still applied.

resource "aws_vpclattice_listener_rule" "internal_api" {
  count = 0
}

resource "aws_vpclattice_target_group_attachment" "internal_api" {
  count = 0
}
