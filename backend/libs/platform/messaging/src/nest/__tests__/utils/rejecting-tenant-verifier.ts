import { TenantVerifier } from '../../../dispatch/tenant-verifier.ts';

/** Verifier that rejects every tenant, to test the path to the DLQ. */
export class RejectingTenantVerifier extends TenantVerifier {
  override verify(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
