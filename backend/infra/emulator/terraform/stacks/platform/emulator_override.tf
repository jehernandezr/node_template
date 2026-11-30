# Emulator only (coverage.json): Moto does not implement GetServiceNetworkVpcAssociation, which the provider reads
# after the create. The service network and its services are still applied.

resource "aws_vpclattice_service_network_vpc_association" "internal" {
  count = 0
}
