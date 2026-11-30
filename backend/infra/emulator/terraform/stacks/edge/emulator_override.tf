# Emulator only (coverage.json): Moto does not implement the CloudFront cache, origin request and response headers
# policy APIs the distributions use, so the edge stack applies as without a certificate: no CloudFront, WAF or DNS
# records. The simulated deploy reaches the APIs through the emulator gateway instead.

locals {
  cloudfront_enabled = false
}
