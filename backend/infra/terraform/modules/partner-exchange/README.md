# partner-exchange module

SFTP endpoint for partners (banks, payroll operators, tax authorities) that exchange flat files, on AWS Transfer Family over a private S3 bucket.

## What it creates

- A service-managed SFTP server with the `TransferSecurityPolicy-2024-01` ciphers. Without `vpc` it uses the public service endpoint. With `vpc` it uses a VPC endpoint with one Elastic IP per subnet, which partners can allow-list, and a security group that only admits `allowed_cidrs` on port 22.
- Bucket `<name_prefix>-partners-<aws_region>-<account>`. It blocks all public access, uses `BucketOwnerEnforced` ownership, SSE-KMS with the module's own key, versioning, and a policy that denies traffic without TLS 1.2.
- Lifecycle rules:
  - abort multipart uploads after 7 days;
  - expire noncurrent versions after 30 days;
  - expire `partners/<name>/processed/` after `processed_expiration_days`.
- One user per partner. The user signs in only with the public SSH keys it declares and gets a logical home directory: its root is `partners/<name>/` and it sees nothing else. Each user has its own role, limited to that prefix and the key.
- A session log in a CloudWatch log group, encrypted with the same key.

## Main inputs

| Variable                    | Description                                                        |
| --------------------------- | ------------------------------------------------------------------ |
| `name_prefix`               | Prefix of the server, bucket, roles and key.                       |
| `partners`                  | Partner name to its public SSH keys. Public keys are not secrets.  |
| `vpc`                       | VPC, subnets and Elastic IP allocations; null for public endpoint. |
| `allowed_cidrs`             | Partner source addresses; needs `vpc`.                             |
| `processed_expiration_days` | Days before files under `processed/` expire.                       |
| `permissions_boundary`      | Boundary of the logging and partner roles.                         |

## Outputs

`server_id`, `endpoint`, `bucket_id`, `bucket_arn`, `kms_key_arn` and `read_write_policy_json`.

## Permissions

The module grants no access to the services. The service that runs a partner's exchange jobs attaches `read_write_policy_json` to its role. It reads and writes the bucket through `S3FileExchange` (`@platform/adapters-aws`), with the prefix `partners/<name>/`. Locally, the same jobs use `LocalDirectoryFileExchange` or `InMemoryFileExchange` from `@platform/integrations`, so no partner sandbox is needed to run them.
