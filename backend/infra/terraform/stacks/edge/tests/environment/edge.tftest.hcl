# Plans the edge stack with the real values of an environment and mocked providers. tf-validate.mjs runs it once
# per environment with -var-file common.tfvars and -var-file the stack's terraform.tfvars.

mock_provider "aws" {
  mock_data "aws_region" {
    defaults = { region = "us-east-1", name = "us-east-1" }
  }
  mock_data "aws_partition" {
    defaults = { partition = "aws" }
  }
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
}

mock_provider "aws" {
  alias = "us_east_1"
}

override_data {
  target = data.terraform_remote_state.platform
  values = {
    outputs = {
      alarm_topic_arn = "arn:aws:sns:us-east-1:123456789012:alarms"
      http_api = {
        id                       = "abc123"
        execution_arn            = "arn:aws:execute-api:us-east-1:123456789012:abc123"
        endpoint_host            = "abc123.execute-api.us-east-1.amazonaws.com"
        authorizer_id            = "auth01"
        origin_verify_secret_arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:api/origin-verify-AbCdEf"
        origin_verify_kms_arn    = "arn:aws:kms:us-east-1:123456789012:key/api"
        vpc_link_id              = "vl-0123"
      }
      realtime_alb = {
        listener_arn      = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/rt/1/3"
        security_group_id = "sg-0rt"
        dns_name          = "rt-1.us-east-1.elb.amazonaws.com"
        zone_id           = "Z35SXDOTRQ7X7K"
        origin_host       = "realtime-us.env.example.test"
      }
    }
  }
}

override_data {
  target = data.terraform_remote_state.global
  values = {
    outputs = {
      cloudfront_certificate_arn = "arn:aws:acm:us-east-1:123456789012:certificate/global"
      hosted_zone                = { id = "ZENVIRONMENT", name = "env.example.test", name_servers = [] }
    }
  }
}

run "plans_with_the_environment_values" {
  command = plan

  assert {
    condition     = length(module.cloudfront_waf) == 1 && length(aws_route53_record.web) == 2 && length(aws_route53_record.api) == 2 && output.api_base_url == "https://${var.environment == "prod" ? "api.${var.domain}" : "api.${var.environment}.${var.domain}"}"
    error_message = "The environment values plan the distributions, their WAF and the A and AAAA records of app and api, with the certificate and the zone of the global stack and no hand-set value (ADR 0045)."
  }

  assert {
    condition     = length(aws_s3_bucket.logs) == length(module.cloudfront_waf) && (length(module.cloudfront_waf) == 0 || output.api_realtime_paths == tolist(["/v1/notifications/stream", "/socket.io/*"]))
    error_message = "With CloudFront, both distributions log to the edge log bucket and real time goes through the API distribution (ADR 0045)."
  }

  assert {
    condition     = output.api_base_url == (length(module.cloudfront_waf) == 0 ? null : "https://${try(var.api_aliases[0], local.api_aliases[0])}")
    error_message = "The deploy-smoke suite runs against the first API alias of the environment, set or derived from the zone."
  }

  assert {
    condition     = length(module.cloudfront_waf) == 0 || contains([for rule in module.cloudfront_waf[0].web_bucket_lifecycle_rules : rule.id], "expire-stale-release-files")
    error_message = "With CloudFront, the web bucket expires the files publish-web.sh tags stale (ADR 0045)."
  }

  assert {
    condition     = !contains(["staging", "prod"], var.environment) || (!var.force_destroy_buckets && alltrue([for bucket in aws_s3_bucket.logs : !bucket.force_destroy]))
    error_message = "Staging and prod never delete the web or the access log bucket with its content."
  }
}
