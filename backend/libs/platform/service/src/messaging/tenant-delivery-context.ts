import { DeliveryContext, type MessageEnvelope } from '@platform/messaging';
import type { TenantContext } from '@platform/observability';

/**
 * Runs each delivery with the envelope's tenant, and its actor, in the request context: the `processed_messages`
 * claim and the handler's repositories route by that tenant. It does not open a transaction: the handler may touch
 * other shards (for example a user's), so it commits its effects on its own and must be idempotent.
 */
export class TenantDeliveryContext extends DeliveryContext {
  constructor(private readonly tenants: TenantContext) {
    super();
  }

  override run(
    envelope: MessageEnvelope,
    fn: () => Promise<void>,
  ): Promise<void> {
    const tenantId = envelope.tenantid;
    if (tenantId === undefined) {
      return fn();
    }
    return this.tenants.run(
      {
        tenantId,
        ...(envelope.actorid === undefined
          ? {}
          : { actorId: envelope.actorid }),
      },
      fn,
    );
  }
}
