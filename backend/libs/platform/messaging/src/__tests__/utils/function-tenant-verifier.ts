import { TenantVerifier } from '../../dispatch/tenant-verifier.ts';
import type { MessageEnvelope } from '../../envelope/message-envelope.ts';

/** Test tenant verifier whose decision comes from a function. */
export class FunctionTenantVerifier extends TenantVerifier {
  constructor(
    private readonly decide: (
      tenantId: string | undefined,
      envelope: MessageEnvelope,
    ) => boolean | Promise<boolean>,
  ) {
    super();
  }

  override async verify(
    tenantId: string | undefined,
    envelope: MessageEnvelope,
  ): Promise<boolean> {
    return this.decide(tenantId, envelope);
  }
}
