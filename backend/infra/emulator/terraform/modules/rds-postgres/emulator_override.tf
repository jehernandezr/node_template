# Emulator only (coverage.json): the bootstrap function would have to run inside the VPC against the instance, and
# the rotation function comes from the Serverless Application Repository, which no emulator serves. The simulated
# deploy creates the databases and roles in the emulator PostgreSQL instead.

resource "aws_lambda_invocation" "bootstrap" {
  count = 0
}

locals {
  rotation_enabled = false
}

# Moto looks the key of the managed master secret up in its own KMS, which does not hold the LocalStack keys, and
# fails to answer the create. The master secret uses the default key; the storage keeps its key.

resource "aws_db_instance" "this" {
  master_user_secret_kms_key_id = null
}

# Moto gives a read replica the resource id of its source instance, so the provider finds two instances when it reads
# the replica back and fails the create. The replica is not applied; its security group, log group and lag alarm are.
# The outputs name a host per replica, which the simulated deploy maps to the streaming replica of the emulator
# (hosts.reader_endpoints in runtime.json), and a resource id per replica for the rds-db:connect ARNs.

resource "aws_db_instance" "replica" {
  count = 0
}

resource "aws_cloudwatch_metric_alarm" "replica_lag" {
  dimensions = { DBInstanceIdentifier = local.replica_identifiers[count.index] }
}

output "reader_endpoint" {
  value = try("${local.replica_identifiers[0]}.emulator.internal", null)
}

output "reader_endpoints" {
  value = [for identifier in local.replica_identifiers : "${identifier}.emulator.internal"]
}

output "replica_resource_ids" {
  value = [for identifier in local.replica_identifiers : "db-${upper(substr(sha1(identifier), 0, 26))}"]
}
