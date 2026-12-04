/**
 * Write gate of a tenant during its move. Closing it makes new writes wait and,
 * if it does not open in time, fail with `PLATFORM.SHARDING.TENANT_MIGRATING`. It is the signal to wait: the guarantee
 * that no write reaches the source after the cutover comes from the shard fence (`TenantWriteFence`
 * from `@platform/persistence`), because `isClosed` may read from a cache.
 */
export abstract class TenantWriteGate {
  /**
   * Tells whether the tenant's writes are paused by a move.
   * @param tenantId Tenant to check.
   * @returns `true` when closed.
   */
  abstract isClosed(tenantId: string): Promise<boolean>;

  /**
   * Closes the gate for a move. Idempotent: closing a closed gate changes nothing and keeps the move that closed it.
   * @param tenantId Tenant to pause.
   * @param moveId Move that owns the closed gate.
   * @returns `true` when the gate is closed for this move; `false` when another move already holds it, so this move
   *   must not count on opening it.
   */
  abstract close(tenantId: string, moveId: string): Promise<boolean>;

  /**
   * Opens the gate the given move closed. Idempotent: opening an open gate changes nothing, and a gate another
   * move closed stays closed.
   * @param tenantId Tenant to resume.
   * @param moveId Move that closed the gate.
   */
  abstract open(tenantId: string, moveId: string): Promise<void>;
}
