# Restore drill

Restores one shard database of an environment to a point in time, on a new RDS instance, and checks that it fits the recovery targets of [ADR 0043](../adr/0043-deploy-migrations-and-rollback.md): RPO 5 minutes, RTO 4 hours. It runs in `staging` once an environment is deployed and then each quarter. Until then, the staging rehearsal of [AWS emulator](emulator.md) follows these steps on the emulated `staging` account, with a dump and restore standing for the point-in-time restore, and the simulated deploy of `dev` dumps, drops and restores every service database with the services stopped. "Where each step is proven" at the end says which steps the emulator rehearses. The same steps recover a shard after a bad write or a lost table in any environment; only the last section differs.

The drill never touches the running instance: it creates `<name_prefix>-postgres-restore`, reads it, and deletes it.

## Before

1. A session with the admin profile of the account (`aws sso login --profile staging-admin`, then `export AWS_PROFILE=staging-admin`) and the region of the environment in `AWS_REGION`.
2. The names of the environment: `name_prefix` from `environments/staging/common.tfvars`, so the instance is `<name_prefix>-postgres`, and the shard to restore, for example `tasks_shard_0` (the `service_databases` output of the `data` stack lists every shard).
3. A marker to recover. Write a row you will look for in the restore, through the API (a task created by an account you sign up, for example), and note its id and the UTC time right after it was written. The restore time `T` is that time plus one minute.
4. The latest restorable time is later than `T`:

   ```bash
   aws rds describe-db-instances --db-instance-identifier <name_prefix>-postgres \
     --query 'DBInstances[0].[LatestRestorableTime,BackupRetentionPeriod]'
   ```

   `LatestRestorableTime` trails the present by up to 5 minutes, which is the RPO.

## Steps

Note the start time: the RTO counts from here.

1. Restore to a new instance in the same subnet group, security groups, parameter group and KMS key as the source, with IAM authentication on:

   ```bash
   aws rds restore-db-instance-to-point-in-time \
     --source-db-instance-identifier <name_prefix>-postgres \
     --target-db-instance-identifier <name_prefix>-postgres-restore \
     --restore-time <T in ISO 8601, UTC> \
     --db-subnet-group-name <name_prefix>-db \
     --vpc-security-group-ids <security group ids of the source instance> \
     --db-parameter-group-name <parameter group of the source instance> \
     --enable-iam-database-authentication \
     --no-multi-az --no-publicly-accessible \
     --deletion-protection --copy-tags-to-snapshot
   aws rds wait db-instance-available --db-instance-identifier <name_prefix>-postgres-restore
   ```

   `aws rds describe-db-instances --db-instance-identifier <name_prefix>-postgres` gives the subnet group, the security groups and the parameter group. The restore keeps the KMS key of the source.

2. Give the restored instance a master secret of its own. The restore keeps the master password the source had at `T`, which the rotated secret of the source may no longer hold, so let RDS set a new password and manage it:

   ```bash
   aws rds modify-db-instance --db-instance-identifier <name_prefix>-postgres-restore \
     --manage-master-user-password --apply-immediately
   aws rds wait db-instance-available --db-instance-identifier <name_prefix>-postgres-restore
   aws rds describe-db-instances --db-instance-identifier <name_prefix>-postgres-restore \
     --query 'DBInstances[0].MasterUserSecret.SecretArn'
   ```

   Read that secret only for the next steps; it is deleted with the instance.

3. Reach the restored instance from inside the VPC. Open a shell in a running task of the service with ECS Exec, or forward a local port through it:

   ```bash
   aws ecs execute-command --cluster <name_prefix> --task <task id of the service API> \
     --container <service>-api --interactive --command /bin/sh
   ```

4. Check the shard: connect to the shard database on the restore endpoint as the master user, and confirm that the marker row exists, that no row written after `T` is there, and that the migrations table has the same last migration as the running shard:

   ```sql
   SELECT id, created_at FROM tasks WHERE id = '<marker id>';
   SELECT max(created_at) FROM tasks;
   SELECT name FROM migrations ORDER BY id DESC LIMIT 1;
   ```

   Use the table of the service you restore; the queries above are for `tasks`.

5. Note the end time. The drill passes when the marker is there, nothing after `T` is, and the time from the start to this step is under 4 hours.

6. Delete the restored instance:

   ```bash
   aws rds modify-db-instance --db-instance-identifier <name_prefix>-postgres-restore \
     --no-deletion-protection --apply-immediately
   aws rds delete-db-instance --db-instance-identifier <name_prefix>-postgres-restore \
     --skip-final-snapshot --delete-automated-backups
   ```

## Recovering a shard for real

When the restore is to repair a shard and not a drill, after step 4 copy the shard from the restored instance into the running one instead of deleting it right away:

1. Stop the writes to the shard: scale the API, the workers and the consumers of the service to zero (ECS desired count 0, Lambda reserved concurrency 0). The other services keep running, and their calls to this one fail and retry.
2. `pg_dump --format=custom` the shard database from the restore endpoint, and `pg_restore --clean --if-exists` it into the same database on the running instance, through RDS Proxy as the owner role of the service.
3. Run `node migrate.mjs shards` in the migrate task of the service, so the shard has every migration the running code expects.
4. Scale the service back, check it with `GET /health/ready`, and delete the restored instance as in step 6.

## Where each step is proven

| Step                                      | Rehearsed on the emulator (staging rehearsal)                                                                    | Checked only in a real account                                                   |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Before 1. Admin session                   | No                                                                                                               | Yes                                                                              |
| Before 2. Names of the instance and shard | Yes, from `service_databases` of the `data` stack                                                                |                                                                                  |
| Before 3. Marker                          | Yes: the newest row of `tasks` after the deploy and its suite                                                    | A marker written through the API at a noted time                                 |
| Before 4. Latest restorable time          | No                                                                                                               | Yes, with the RPO                                                                |
| 1. Point-in-time restore                  | A stand-in: each `tasks` database dumped and restored into a new database next to the running one                | `restore-db-instance-to-point-in-time` to a new instance                         |
| 2. Master secret of the restored instance | No                                                                                                               | Yes                                                                              |
| 3. Reaching it from inside the VPC        | No                                                                                                               | Yes, with ECS Exec                                                               |
| 4. Check the shard                        | Yes: the marker is there, no row written after the dump, the same last migration as the running database         |                                                                                  |
| 5. End time and RTO                       | No: the emulator measures nothing                                                                                | Yes                                                                              |
| 6. Delete the restored instance           | Yes: the restored databases are dropped, and the suite runs on the untouched running databases                   |                                                                                  |
| Recovering a shard for real               | The `dev` restore drill of the simulated deploy: services stopped, each database dropped and restored, the suite | Scaling to zero, `pg_restore --clean` through RDS Proxy and `migrate.mjs shards` |

## Done when

- The drill record (date, environment, shard, `T`, start and end times, result) is in the PR or issue that scheduled it.
- No instance named `<name_prefix>-postgres-restore` remains: `aws rds describe-db-instances --db-instance-identifier <name_prefix>-postgres-restore` answers `DBInstanceNotFound`.
