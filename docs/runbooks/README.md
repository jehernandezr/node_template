# Runbooks

Procedures for operating the platform. Each one says when to use it, what to check first, the steps, and how to know it is done.

| Runbook                                                | When                                                                    |
| ------------------------------------------------------ | ----------------------------------------------------------------------- |
| [First deploy of an account](first-deploy.md)          | Create the state bucket and apply the `global` stack of a new account   |
| [Deploy and rollback](deploy-and-rollback.md)          | Deploy, promote or roll back an environment and read its preview        |
| [Operating the services](service-operations.md)        | Check health, telemetry, alarms, jobs, queues, DLQs and configuration   |
| [Restore drill](restore-drill.md)                      | Restore a shard to a point in time and check the RPO and RTO            |
| [Moving a tenant](tenant-move.md)                      | Move a tenant to another shard group or another region                  |
| [Rotating the identity keys](identity-key-rotation.md) | Rotate the signing keys for access tokens                               |
| [Rotating service secrets](secret-rotation.md)         | Rotate the internal API secret, the peppers or the database credentials |
| [Configuration](configuration.md)                      | Find where a variable of a deployed service is set, in each environment |
| [AWS emulator](emulator.md)                            | Run the emulator stack for tests and demos, and the simulated deploy    |
