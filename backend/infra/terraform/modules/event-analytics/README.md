# event-analytics module

The event lake for high-volume analytics: events are buffered in the service, written to S3 in batches, and queried with Athena.

## What it creates

- Bucket `<name_prefix>-events-<aws_region>-<account>` for the batches that `S3EventBatchWriter` writes under `events/name=<event>/dt=<yyyy-mm-dd>/`.
  - Batches move to Intelligent-Tiering after 30 days and expire after `event_retention_days`.
- Bucket `<name_prefix>-athena-<aws_region>-<account>` for query results, which expire after `result_retention_days`.
- Both buckets block public access, use SSE-KMS with the module's key, keep versioning, and deny traffic without TLS.
- A Glue database `<name_prefix>_analytics` with the `events` table: one JSON line per event (`id`, `tenant_id`, `occurred_at`, `attributes` as `map<string,string>`).
  - Partition projection on `name` (the `event_names`) and `dt` (from `first_day` to today), so no crawler runs and a query reads only the days it asks for.
- An Athena workgroup with its result location, encryption and a per-query scan limit (`bytes_scanned_cutoff`) enforced.

## Main inputs

| Variable                | Description                                    |
| ----------------------- | ---------------------------------------------- |
| `name_prefix`           | Prefix of buckets, database, workgroup, key.   |
| `event_names`           | Event names the table projects.                |
| `first_day`             | First day of the `dt` projection.              |
| `event_retention_days`  | Days the raw batches are kept.                 |
| `result_retention_days` | Days query results are kept.                   |
| `bytes_scanned_cutoff`  | Bytes one query may scan before it is stopped. |

## Outputs

`events_bucket_id`, `database`, `table`, `workgroup`, `writer_policy_json` and `reader_policy_json`.

## Permissions

The module grants access to no role. A service that records events attaches `writer_policy_json`, and one that queries attaches `reader_policy_json`. A new event name is added to `event_names` before Athena can read it.
