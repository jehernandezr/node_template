import { Injectable } from '@nestjs/common';
import { TenantVerifier } from '@platform/messaging';
import { DirectoryStore } from '@platform/sharding';

/** Accepts only the tenants the directory knows: an envelope from another tenant is rejected. */
@Injectable()
export class SmokeTenantVerifier extends TenantVerifier {
  constructor(private readonly directory: DirectoryStore) {
    super();
  }

  override async verify(tenantId: string | undefined): Promise<boolean> {
    if (tenantId === undefined) {
      return false;
    }
    return (await this.directory.getPlacement(tenantId)) !== null;
  }
}
