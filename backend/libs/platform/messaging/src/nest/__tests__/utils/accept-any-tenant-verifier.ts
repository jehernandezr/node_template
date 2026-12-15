import { TenantVerifier } from '../../../dispatch/tenant-verifier.ts';

/** Verifier that accepts every tenant, for a module that must deliver any envelope. */
export class AcceptAnyTenantVerifier extends TenantVerifier {
  override verify(): Promise<boolean> {
    return Promise.resolve(true);
  }
}
