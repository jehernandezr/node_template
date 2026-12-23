# media-pipeline module

The AWS side of `@platform/media`: the bucket of the videos, the MediaConvert role and queue `MediaConvertTranscoder` uses, and the permissions of the service that also runs `IvsLiveIngest` channels.

## What it creates

- Bucket `<name_prefix>-media-<aws_region>-<account>` with two prefixes:
  - `uploads/` for the originals, which expire after `upload_retention_days`.
  - `videos/` for the CMAF renditions and manifests MediaConvert writes, moved to Intelligent-Tiering after 30 days.
- The bucket blocks public access, uses SSE-S3 so CloudFront reads it with origin access control and no key policy, and denies traffic without TLS. With `cloudfront_distribution_arn` it lets that distribution read `videos/`.
- An on-demand MediaConvert queue `<name_prefix>-transcode`.
- A role `<name_prefix>-mediaconvert` that MediaConvert assumes to read `uploads/` and write `videos/`, limited to this account.

## Main inputs

| Variable                      | Description                                      |
| ----------------------------- | ------------------------------------------------ |
| `name_prefix`                 | Prefix of the bucket, role and queue.            |
| `upload_retention_days`       | Days the originals are kept.                     |
| `cloudfront_distribution_arn` | Distribution that serves `videos/`, if any.      |
| `force_destroy`               | Lets a disposable environment delete the bucket. |
| `permissions_boundary`        | Boundary of the MediaConvert role.               |

## Outputs

`bucket_id`, `bucket_arn`, `mediaconvert_role_arn`, `queue_arn` and `service_policy_json`.

## Permissions

The module grants access to no service role. The service that uploads, transcodes and runs live channels attaches `service_policy_json`: it writes `uploads/`, submits jobs to the queue, reads jobs, passes the MediaConvert role only to MediaConvert, and manages the IVS channels and stream keys of the account.
