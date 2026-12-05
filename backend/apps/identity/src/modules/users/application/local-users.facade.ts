import { Injectable } from '@nestjs/common';
import type { UserRef } from '../../../shared/types/user-ref.type.js';
import type { UserSnapshot } from '../domain/user-snapshot.js';
import { SetLastTenantUseCase } from './use-cases/set-last-tenant.use-case.js';
import { UserDirectory } from '../domain/ports/user-directory.js';
import { UserReader } from './user-reader.js';
import { UsersFacade } from './users.facade.js';

/** Lets sign-in, registration and tenant moves find and relocate users, and remember their last tenant. */
@Injectable()
export class LocalUsersFacade extends UsersFacade {
  constructor(
    private readonly reader: UserReader,
    private readonly lastTenant: SetLastTenantUseCase,
    private readonly directory: UserDirectory,
  ) {
    super();
  }

  override findByEmail(email: string): Promise<UserSnapshot | undefined> {
    return this.reader.findByEmail(email);
  }

  override getByRef(ref: UserRef): Promise<UserSnapshot> {
    return this.reader.getByRef(ref);
  }

  override refOf(userId: string): Promise<UserRef | undefined> {
    return this.reader.refOf(userId);
  }

  override setLastTenant(ref: UserRef, tenantId: string): Promise<void> {
    return this.lastTenant.execute(ref, tenantId);
  }

  override relocateHomeTenant(
    homeTenantId: string,
    region: string,
  ): Promise<void> {
    return this.directory.relocateHomeTenant(homeTenantId, region);
  }
}
