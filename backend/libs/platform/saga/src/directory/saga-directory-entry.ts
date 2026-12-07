/** Where a tracked saga lives and who requested it. */
export interface SagaDirectoryEntry {
  readonly sagaId: string;
  /** Type of the saga, as its definition declares it. */
  readonly type: string;
  /** Tenant in whose shard the saga's log lives. */
  readonly tenantId: string;
  /** Who requested the saga: only they can read its status. */
  readonly requestedBy: string;
}
