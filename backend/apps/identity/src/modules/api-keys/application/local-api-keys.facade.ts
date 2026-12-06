import { Injectable } from '@nestjs/common';
import { ServiceAccountStatus, type Permission } from '@contracts/identity';
import { ApiKeyDirectory } from '../ports/api-key-directory.ts';
import { ApiKeyRepository } from '../ports/api-key.repository.ts';
import { ApiKeysFacade } from './api-keys.facade.ts';

/** `ApiKeysFacade` inside the process. */
@Injectable()
export class LocalApiKeysFacade extends ApiKeysFacade {
  constructor(
    private readonly directory: ApiKeyDirectory,
    private readonly repository: ApiKeyRepository,
  ) {
    super();
  }

  /** {@inheritDoc ApiKeysFacade.relocateTenant} */
  override relocateTenant(tenantId: string, region: string): Promise<void> {
    return this.directory.relocateTenant(tenantId, region);
  }

  /** {@inheritDoc ApiKeysFacade.activeServicePermissions} */
  override async activeServicePermissions(
    tenantId: string,
    serviceAccountId: string,
  ): Promise<readonly Permission[] | undefined> {
    const account = await this.repository
      .forTenant(tenantId)
      .findServiceAccount(serviceAccountId);
    return account?.status === ServiceAccountStatus.Active
      ? account.permissions
      : undefined;
  }
}
