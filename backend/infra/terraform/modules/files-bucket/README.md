# files-bucket module

Private S3 bucket for user files. Clients upload and download with presigned URLs.

## What it creates

- Bucket `<name_prefix>-files-<aws_region>-<account>` (one per region, so service-base derives the other regions' names) with full public access block and `BucketOwnerEnforced` ownership.
- SSE-KMS encryption with bucket key. The KMS key belongs to the module (yearly rotation) or is the one you pass in `kms_key_arn`.
- Versioning, with expiration of noncurrent versions (90 days by default).
- Object lock enabled, with no default retention: only the objects written with a retention are locked. The `files` service writes the documents other services store (`files.documents.store.v1`) in compliance mode, so nobody, not even the account's root, deletes or overwrites them before their lock ends, and `force_destroy` cannot empty a bucket that still holds one.
- Lifecycle: aborts multipart uploads after 7 days, expires the `tmp/` prefix after 1 day (unconfirmed uploads) and moves to Intelligent-Tiering after 30 days.
- CORS for presigned PUT, GET and HEAD only from the given origins.
- Bucket policy that denies all traffic without TLS and with TLS below 1.2.
- With `malware_protection`, a GuardDuty Malware Protection plan for the bucket with tagging on, and the role it scans with: each new object gets the `GuardDutyMalwareScanStatus` tag the `files` service reads.

## Main inputs

| Variable                   | Description                                                       |
| -------------------------- | ----------------------------------------------------------------- |
| `name_prefix`              | Prefix of the bucket and the key.                                 |
| `cors_allowed_origins`     | Explicit origins; `*` is not allowed.                             |
| `versioning_enabled`       | Versioning on by default; object lock needs it on.                |
| `temporary_prefix`         | Prefix of pending uploads that expires (`tmp/`).                  |
| `intelligent_tiering_days` | Days before moving to Intelligent-Tiering; null disables it.      |
| `kms_key_arn`              | Optional existing key.                                            |
| `force_destroy`            | Only for disposable environments.                                 |
| `malware_protection`       | GuardDuty Malware Protection with object tagging; off by default. |
| `permissions_boundary`     | Boundary of the role GuardDuty scans with.                        |

## Outputs

`bucket_id`, `bucket_arn`, `bucket_regional_domain_name`, `kms_key_arn`, `read_write_policy_json`, `malware_protection`.

## Permissions

The module grants access to no role. The `files` service attaches `read_write_policy_json` to its task or function role, and signs the URLs with that role.
