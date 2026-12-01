import type { Cluster, Valkey } from 'iovalkey';

/** The iovalkey client `ValkeyClientFactory` opens: standalone, or a cluster client with `VALKEY_CLUSTER=true`. */
export type ValkeyClient = Valkey | Cluster;
