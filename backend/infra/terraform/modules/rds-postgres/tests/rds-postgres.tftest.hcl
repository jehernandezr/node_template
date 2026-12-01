# Tests for the rds-postgres module with mocked providers: they touch neither AWS nor a backend.
# Run: terraform init -backend=false && terraform test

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
  mock_resource "aws_db_instance" {
    defaults = {
      master_user_secret = [{ secret_arn = "arn:aws:secretsmanager:us-east-1:123456789012:secret:rds-master-AbCdEf", kms_key_id = "k", secret_status = "active" }]
    }
  }
  mock_data "aws_serverlessapplicationrepository_application" {
    defaults = { application_id = "arn:aws:serverlessrepo:us-east-1:297356786788:applications/SecretsManagerRDSPostgreSQLRotationSingleUser", semantic_version = "1.1.0", required_capabilities = [] }
  }
}

variables {
  name_prefix                = "nt-test"
  vpc_id                     = "vpc-0123456789abcdef0"
  data_subnet_ids            = ["subnet-0123456789abcdef0", "subnet-0123456789abcdef1"]
  endpoint_security_group_id = "sg-0endpoints"
  allowed_security_group_ids = ["sg-0clients"]
  service_users = [
    { name = "tasks_owner" },
    { name = "tasks_app" },
    { name = "tasks_reader", rds_iam = true },
  ]
  databases = [
    { name = "tasks_catalog", owner = "tasks_owner", writers = ["tasks_app"], readers = ["tasks_reader"] },
  ]
  read_replica_count = 1
}

run "every_connection_needs_tls" {
  command = plan

  override_resource {
    target          = aws_db_parameter_group.this
    override_during = plan
    values          = { name = "nt-test-pg-20261201" }
  }

  assert {
    condition     = one([for p in aws_db_parameter_group.this.parameter : p.value if p.name == "rds.force_ssl"]) == "1"
    error_message = "The parameter group sets rds.force_ssl=1, so the instance refuses a client without TLS."
  }

  assert {
    condition     = aws_db_instance.this.parameter_group_name == aws_db_parameter_group.this.name && alltrue([for replica in aws_db_instance.replica : replica.parameter_group_name == aws_db_parameter_group.this.name])
    error_message = "The instance and every replica use the parameter group that forces TLS."
  }

  assert {
    condition     = aws_db_proxy.this.require_tls
    error_message = "RDS Proxy refuses a client without TLS."
  }

  assert {
    condition     = output.transport_security == { force_ssl = "1", proxy_require_tls = true }
    error_message = "The module reports the TLS settings the data stack tests assert."
  }
}

run "clients_reach_the_proxy_with_iam_only" {
  command = plan

  assert {
    condition     = length(output.proxy_auth) == 2 && alltrue([for auth in output.proxy_auth : auth.iam_auth == "REQUIRED" && auth.auth_scheme == "SECRETS"])
    error_message = "Each password user has a proxy auth entry that requires IAM from clients; the IAM reader has none."
  }

  assert {
    condition     = toset(keys(output.service_secret_arns)) == toset(["tasks_owner", "tasks_app"])
    error_message = "Only the password users get a rotated secret."
  }
}

run "deletion_protection_covers_the_instance_and_the_replicas" {
  command = plan

  assert {
    condition     = output.deletion_protection && aws_db_instance.this.deletion_protection && alltrue([for replica in aws_db_instance.replica : replica.deletion_protection])
    error_message = "With deletion_protection, neither the instance nor a replica can be deleted."
  }
}

run "a_disposable_instance_may_be_deleted" {
  command = plan

  variables {
    deletion_protection = false
  }

  assert {
    condition     = !output.deletion_protection
    error_message = "Without deletion_protection, the instance and its replicas can be deleted."
  }
}

run "a_database_owner_must_be_a_declared_role" {
  command = plan

  variables {
    databases = [
      { name = "tasks_catalog", owner = "someone_else" },
    ]
  }

  expect_failures = [terraform_data.input_check]
}
