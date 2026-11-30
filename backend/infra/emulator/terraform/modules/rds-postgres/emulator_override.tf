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
