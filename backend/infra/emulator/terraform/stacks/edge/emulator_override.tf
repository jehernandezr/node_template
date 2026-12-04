# Emulator only (coverage.json): Moto does not implement the CloudFront cache, origin request and response headers
# policy APIs the distributions use, so the edge stack applies as without a certificate: no CloudFront, WAF or DNS
# records, and the plan does not require them. The simulated deploy reaches the APIs through the emulator gateway
# instead.

locals {
  cloudfront_enabled  = false
  cloudfront_required = false
}
