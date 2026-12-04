# Routes of a service on the shared HTTP API. The runtime only changes the integration:
# Lambda (AWS_PROXY) or Fargate behind the internal ALB (HTTP_PROXY through the VPC link).

locals {
  is_lambda = var.target.type == "lambda"

  # Each prefix serves its root and everything under it.
  route_keys = toset(flatten([
    for prefix in var.route_prefixes : ["ANY ${prefix}", "ANY ${prefix}/{proxy+}"]
  ]))
}

resource "terraform_data" "input_check" {
  input = var.name

  lifecycle {
    precondition {
      condition     = !local.is_lambda || (var.target.lambda_function_name != null && var.target.lambda_invoke_arn != null)
      error_message = "A lambda target requires lambda_function_name and lambda_invoke_arn."
    }

    precondition {
      condition     = local.is_lambda || (var.target.vpc_link_id != null && var.target.listener_arn != null)
      error_message = "A vpc_link target requires vpc_link_id and the internal ALB listener_arn."
    }
  }
}

resource "aws_apigatewayv2_integration" "this" {
  api_id      = var.api_id
  description = "API of ${var.name}"

  integration_type       = local.is_lambda ? "AWS_PROXY" : "HTTP_PROXY"
  integration_method     = local.is_lambda ? "POST" : "ANY"
  integration_uri        = local.is_lambda ? var.target.lambda_invoke_arn : var.target.listener_arn
  connection_type        = local.is_lambda ? "INTERNET" : "VPC_LINK"
  connection_id          = local.is_lambda ? null : var.target.vpc_link_id
  payload_format_version = local.is_lambda ? "2.0" : "1.0"
  timeout_milliseconds   = var.timeout_milliseconds

  dynamic "tls_config" {
    for_each = !local.is_lambda && var.target.tls_server_name != null ? [var.target.tls_server_name] : []

    content {
      server_name_to_verify = tls_config.value
    }
  }

  depends_on = [terraform_data.input_check]
}

resource "aws_apigatewayv2_route" "this" {
  for_each = local.route_keys

  api_id             = var.api_id
  route_key          = each.value
  target             = "integrations/${aws_apigatewayv2_integration.this.id}"
  authorization_type = var.authorizer_id == null ? "NONE" : "CUSTOM"
  authorizer_id      = var.authorizer_id
}

resource "aws_lambda_permission" "this" {
  count = local.is_lambda ? 1 : 0

  statement_id  = "AllowHttpApi"
  action        = "lambda:InvokeFunction"
  function_name = var.target.lambda_function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${var.api_execution_arn}/*/*"
}
