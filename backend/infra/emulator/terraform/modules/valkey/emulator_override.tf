# Emulator only (coverage.json): Moto does not implement serverless caches or user groups, so the cache is the
# three-node Valkey cluster of the full profile and the outputs point at its first node, the one seed a cluster client
# needs, as the cache endpoint is. The cluster serves TLS only, as the serverless cache does. The users, the security
# group and the memory alarm are still applied.

resource "aws_elasticache_serverless_cache" "this" {
  count         = 0
  user_group_id = null
}

resource "aws_elasticache_user_group" "this" {
  count = 0
}

locals {
  cache_arn = "arn:${data.aws_partition.current.partition}:elasticache:${data.aws_region.current.region}:${data.aws_caller_identity.current.account_id}:serverlesscache:${var.name_prefix}-valkey"
}

resource "aws_cloudwatch_metric_alarm" "memory" {
  dimensions = {
    clusterId = "${var.name_prefix}-valkey"
  }
}

output "endpoint" {
  value = "valkey-cluster-1"
}

output "cache_name" {
  value = "${var.name_prefix}-valkey"
}

output "port" {
  value = 6379
}

output "tls" {
  value = true
}

output "cache_arn" {
  value = local.cache_arn
}
