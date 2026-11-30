# Internal routing (ADR 0040): the API joins the VPC Lattice service of the platform stack with a rule for
# /internal/operations/* that forwards to its target group, IP for a Fargate API and LAMBDA for a Lambda API. The auth
# policy admits only the task and function roles of the services whose callees in topology.json name this one, by the
# role name pattern <prefix>-<caller>-*, so a callee can be applied before its callers exist.

data "aws_caller_identity" "current" {}

data "aws_partition" "current" {}

data "aws_ec2_managed_prefix_list" "lattice" {
  count = local.api_fargate ? 1 : 0

  name = "com.amazonaws.${var.region}.vpc-lattice"
}

locals {
  name           = replace(local.svc, "_", "-")
  topology_file  = startswith(var.topology_file, "/") ? var.topology_file : abspath("${path.root}/${var.topology_file}")
  topology       = jsondecode(file(local.topology_file))
  callers        = sort([for caller, called in try(local.topology.callees, {}) : caller if contains(called, local.name)])
  internal_api   = var.api != null
  lattice        = try(local.platform.internal_services[local.name], null)
  lattice_target = local.api_fargate ? "IP" : "LAMBDA"
  lattice_target_config = {
    port                           = local.api_fargate ? var.api.lattice_port : null
    protocol                       = local.api_fargate ? "HTTP" : null
    vpc_identifier                 = local.api_fargate ? local.network.vpc_id : null
    lambda_event_structure_version = local.api_lambda ? "V2" : null
  }
  lattice_target_suffix = substr(sha1(jsonencode([local.lattice_target, local.lattice_target_config])), 0, 8)

  internal_operations_prefix = "/internal/operations/"
  caller_role_patterns = [
    for caller in local.callers : "arn:${data.aws_partition.current.partition}:iam::${data.aws_caller_identity.current.account_id}:role/${var.name_prefix}-${caller}-*"
  ]
}

resource "aws_vpclattice_target_group" "internal_api" {
  count = local.internal_api ? 1 : 0

  name = "${var.name_prefix}-${local.name}-api-${lower(local.lattice_target)}-${local.lattice_target_suffix}"
  type = local.lattice_target

  config {
    port                           = local.lattice_target_config.port
    protocol                       = local.lattice_target_config.protocol
    vpc_identifier                 = local.lattice_target_config.vpc_identifier
    lambda_event_structure_version = local.lattice_target_config.lambda_event_structure_version

    dynamic "health_check" {
      for_each = local.api_fargate ? [var.api.health_check_path] : []

      content {
        enabled = true
        path    = health_check.value
        matcher {
          value = "200-399"
        }
      }
    }
  }

  # A runtime switch, a new container port or a new VPC replaces the group, and Lattice refuses to delete one a listener
  # rule still forwards to: the name ends in the target type and a hash of the settings that force the replacement, so
  # the new group exists beside the old one and takes the rule before the old one goes.
  lifecycle {
    create_before_destroy = true
  }

  depends_on = [terraform_data.service_check]
}

resource "aws_vpclattice_target_group_attachment" "internal_api" {
  count = local.api_lambda ? 1 : 0

  target_group_identifier = aws_vpclattice_target_group.internal_api[0].id

  target {
    id = module.api_lambda[0].function_arn
  }
}

resource "aws_lambda_permission" "internal_api" {
  count = local.api_lambda ? 1 : 0

  statement_id  = "AllowVpcLattice"
  action        = "lambda:InvokeFunction"
  function_name = module.api_lambda[0].function_name
  principal     = "vpc-lattice.amazonaws.com"
  source_arn    = aws_vpclattice_target_group.internal_api[0].arn
}

# Only Lattice reaches the Lattice target port of a Fargate API, a port of its own beside the container port the
# internal ALB uses, which is why the API trusts the caller identity header Lattice adds on that port alone.
resource "aws_vpc_security_group_ingress_rule" "api_from_lattice" {
  count = local.api_fargate ? 1 : 0

  security_group_id = local.component["api"].security_group_id
  prefix_list_id    = data.aws_ec2_managed_prefix_list.lattice[0].id
  from_port         = var.api.lattice_port
  to_port           = var.api.lattice_port
  ip_protocol       = "tcp"
  description       = "Internal calls through VPC Lattice"
}

resource "aws_vpclattice_listener_rule" "internal_api" {
  count = local.internal_api ? 1 : 0

  name                = "internal-operations"
  service_identifier  = try(local.lattice.id, "")
  listener_identifier = try(local.lattice.listener_id, "")
  priority            = 1

  match {
    http_match {
      path_match {
        case_sensitive = true
        match {
          prefix = local.internal_operations_prefix
        }
      }
    }
  }

  action {
    forward {
      target_groups {
        target_group_identifier = aws_vpclattice_target_group.internal_api[0].id
        weight                  = 100
      }
    }
  }
}

resource "aws_vpclattice_auth_policy" "internal_api" {
  count = local.internal_api && length(local.callers) > 0 ? 1 : 0

  resource_identifier = try(local.lattice.arn, "")
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "InvokeFromCallers"
      Effect    = "Allow"
      Principal = "*"
      Action    = "vpc-lattice-svcs:Invoke"
      Resource  = "${try(local.lattice.arn, "")}/*"
      Condition = {
        ArnLike = { "aws:PrincipalArn" = local.caller_role_patterns }
      }
    }]
  })
}
