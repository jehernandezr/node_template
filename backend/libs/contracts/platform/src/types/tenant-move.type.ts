/** Move of a tenant: what each service needs to copy, verify or cancel. */
export interface TenantMoveRef {
  moveId: string;
  tenantId: string;
  /** Target shard group. */
  targetGroup: string;
  /** Destination region. */
  targetRegion: string;
}

/** A move together with where the tenant lived before it, so pointing to the target can be undone. */
export interface TenantMoveReturn extends TenantMoveRef {
  /** Shard group the tenant lived in before the move. */
  sourceGroup: string;
  /** Region the tenant lived in before the move. */
  sourceRegion: string;
}

/** Copy progress of a table. */
export interface TenantMoveTableProgress {
  table: string;
  copiedRows: number;
  pendingRows: number;
}

/** Result of a copy round. `caughtUp` is true when the lag dropped below the threshold. */
export interface TenantMoveProgress {
  tables: TenantMoveTableProgress[];
  caughtUp: boolean;
}

/** Comparison of a table between source and destination. */
export interface TenantMoveTableCheck {
  table: string;
  sourceRows: number;
  targetRows: number;
  sourceChecksum: string;
  targetChecksum: string;
}

/** Result of the final round and the verification. */
export interface TenantMoveVerification {
  verified: boolean;
  tables: TenantMoveTableCheck[];
}

/** Acknowledgment of a cancellation or a cleanup. */
export interface TenantMoveAck {
  moveId: string;
}

/** Erasure of a tenant in a service when its company closes for good. */
export interface TenantErasure {
  erasureId: string;
  tenantId: string;
}
