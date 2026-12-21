import type { LogLevel } from './log-level.enum.ts';

/**
 * Levels set while the process runs, over `LOG_LEVEL`: one for the whole service and one per tenant. The logger reads
 * it on every log, so a change applies at once without a restart. A tenant level wins over the service level.
 */
export class LogLevelOverride {
  private service: LogLevel | null = null;
  private tenants: ReadonlyMap<string, LogLevel> = new Map();

  /**
   * Replaces both levels at once.
   * @param service Level of the whole service, or `null` to use `LOG_LEVEL`.
   * @param tenants Level of each tenant that has its own.
   */
  set(service: LogLevel | null, tenants: ReadonlyMap<string, LogLevel>): void {
    this.service = service;
    this.tenants = new Map(tenants);
  }

  /** Drops every override, back to `LOG_LEVEL`. */
  clear(): void {
    this.set(null, new Map());
  }

  /**
   * Returns the level that applies to a log.
   * @param tenantId Tenant of the request that logs, if any.
   * @returns The overriding level, or `null` to use `LOG_LEVEL`.
   */
  levelFor(tenantId: string | undefined): LogLevel | null {
    return (
      (tenantId === undefined ? undefined : this.tenants.get(tenantId)) ??
      this.service
    );
  }
}
