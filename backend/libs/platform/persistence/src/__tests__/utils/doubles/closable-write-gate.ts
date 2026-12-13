import { TenantWriteGate } from '@platform/sharding';

/** In-memory tenant write gate that a test closes and opens by hand. */
export class ClosableWriteGate extends TenantWriteGate {
  private readonly closed = new Set<string>();

  override async isClosed(tenantId: string): Promise<boolean> {
    return this.closed.has(tenantId);
  }

  override async close(tenantId: string): Promise<boolean> {
    this.closed.add(tenantId);
    return true;
  }

  override async open(tenantId: string): Promise<void> {
    this.closed.delete(tenantId);
  }
}
