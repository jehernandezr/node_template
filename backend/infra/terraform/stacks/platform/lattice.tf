# Internal routing: one VPC Lattice service network per environment, associated with the VPC, and one
# Lattice service per service of the environment. Each service stack adds the listener rule for
# /internal/calls/*, its target group and the auth policy that names its callers. Lattice verifies the SigV4
# signature of every call with IAM: the network policy admits only principals of this account, and each service
# policy only the roles of its callers.

locals {
  lattice_services = toset(var.services)
}

resource "aws_vpclattice_service_network" "internal" {
  name      = "${var.name_prefix}-internal"
  auth_type = "AWS_IAM"
}

data "aws_iam_policy_document" "lattice_network" {
  statement {
    sid       = "InvokeFromThisAccount"
    actions   = ["vpc-lattice-svcs:Invoke"]
    resources = ["*"]

    principals {
      type        = "AWS"
      identifiers = ["*"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:PrincipalAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_vpclattice_auth_policy" "network" {
  resource_identifier = aws_vpclattice_service_network.internal.arn
  policy              = data.aws_iam_policy_document.lattice_network.json
}

# Who in the VPC may send to the service network: every component reaches it on 443, its only egress.
resource "aws_security_group" "lattice_clients" {
  name        = "${var.name_prefix}-lattice-clients"
  description = "Traffic from the VPC to the internal service network"
  vpc_id      = local.network.vpc_id
}

resource "aws_vpc_security_group_ingress_rule" "lattice_clients_https" {
  security_group_id = aws_security_group.lattice_clients.id
  cidr_ipv4         = local.network.vpc_cidr
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
  description       = "HTTPS from the VPC to the internal services"
}

resource "aws_vpclattice_service_network_vpc_association" "internal" {
  vpc_identifier             = local.network.vpc_id
  service_network_identifier = aws_vpclattice_service_network.internal.id
  security_group_ids         = [aws_security_group.lattice_clients.id]
}

resource "aws_vpclattice_service" "internal" {
  for_each = local.lattice_services

  name      = "${var.name_prefix}-${each.key}"
  auth_type = "AWS_IAM"
}

resource "aws_vpclattice_service_network_service_association" "internal" {
  for_each = local.lattice_services

  service_identifier         = aws_vpclattice_service.internal[each.key].id
  service_network_identifier = aws_vpclattice_service_network.internal.id
}

# HTTPS on the Lattice-generated name, with a certificate Lattice manages. Only the rules of the service stacks
# forward: any other path answers 404.
resource "aws_vpclattice_listener" "internal" {
  for_each = local.lattice_services

  name               = "internal"
  protocol           = "HTTPS"
  port               = 443
  service_identifier = aws_vpclattice_service.internal[each.key].id

  default_action {
    fixed_response {
      status_code = 404
    }
  }
}

# ECS registers the tasks of a Fargate API in its Lattice target group with this role.
data "aws_iam_policy_document" "ecs_lattice_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_iam_role" "ecs_lattice" {
  name                 = "${var.name_prefix}-ecs-lattice"
  assume_role_policy   = data.aws_iam_policy_document.ecs_lattice_assume.json
  permissions_boundary = local.pipeline_boundary_arn
}

resource "aws_iam_role_policy_attachment" "ecs_lattice" {
  role       = aws_iam_role.ecs_lattice.name
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/AmazonECSInfrastructureRolePolicyForVpcLattice"
}
