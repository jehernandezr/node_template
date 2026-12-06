import { EnvelopeBuilder } from '@platform/messaging/test-utils';
import {
  Redactor,
  RequestContextStore,
  TenantContext,
  Tracing,
} from '@platform/observability';
import { TestTenants } from '@platform/sharding/test-utils';
import { TenantDeliveryContext } from '../tenant-delivery-context.ts';

class DeliveryHarness {
  readonly context = new RequestContextStore(new Tracing(new Redactor()));
  readonly delivery = new TenantDeliveryContext(
    new TenantContext(this.context),
  );

  /**
   * What the handler sees while it runs: the tenant and actor of the request context.
   * @param tenantid Tenant of the envelope.
   * @param actorid Actor of the envelope.
   * @returns The tenant and actor the handler saw.
   */
  async observe(
    tenantid?: string,
    actorid?: string,
  ): Promise<{ tenantId?: string; actorId?: string } | undefined> {
    let seen: { tenantId?: string; actorId?: string } | undefined;
    await this.delivery.run(
      EnvelopeBuilder.anEnvelope({
        ...(tenantid === undefined ? {} : { tenantid }),
        ...(actorid === undefined ? {} : { actorid }),
      }),
      async () => {
        const current = this.context.current();
        seen = {
          ...(current?.tenantId === undefined
            ? {}
            : { tenantId: current.tenantId }),
          ...(current?.actorId === undefined
            ? {}
            : { actorId: current.actorId }),
        };
      },
    );
    return seen;
  }
}

describe('TenantDeliveryContext', () => {
  describe('when the envelope names a tenant', () => {
    it('runs the delivery with the tenant and actor in the request context', async () => {
      const seen = await new DeliveryHarness().observe(
        TestTenants.One,
        TestTenants.Two,
      );

      expect(seen).toEqual({
        tenantId: TestTenants.One,
        actorId: TestTenants.Two,
      });
    });
  });

  describe('when the envelope has no tenant', () => {
    it('runs the delivery in the context as it is', async () => {
      await expect(new DeliveryHarness().observe()).resolves.toEqual({});
    });
  });
});
