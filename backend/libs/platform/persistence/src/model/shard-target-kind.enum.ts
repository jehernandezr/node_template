/** What a `ShardTarget` routes by. */
export enum ShardTargetKind {
  /** A tenant: its shard group, keyed by the tenant. */
  Tenant = 'tenant',
  /** A user: the shard group of their home tenant, keyed by the user. */
  User = 'user',
}
