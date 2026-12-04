region       = "us-east-1"
state_bucket = "node-template-dev-tfstate"

# CloudFront with WAF in front of the web app and the API (ADR 0045). The certificate and the hosted zone come from
# the global stack state, and the aliases are app and api in the environment zone; set cloudfront_certificate_arn,
# web_aliases, api_aliases or route53_zone_id only to override them.
# waf_block_mode = false # Count only while you tune the rules.

force_destroy_buckets = true
