import { Injectable } from '@nestjs/common';
import type { TenantErasure, TenantMoveRef } from '@contracts/platform';
import { TenantMoveListener } from '@platform/tenant-move';
import { RelocateTenantFilesUseCase } from '../application/relocate-tenant-files.use-case.ts';

/**
 * What files does besides moving its rows: takes the bytes of a tenant that changes region along with them, and deletes
 * them when the tenant is erased.
 */
@Injectable()
export class FilesTenantMoveListener extends TenantMoveListener {
  constructor(private readonly files: RelocateTenantFilesUseCase) {
    super();
  }

  override async copying(move: TenantMoveRef): Promise<void> {
    await this.files.copy(move);
  }

  override async cleanedUp(move: TenantMoveRef): Promise<void> {
    await this.files.discardSource(move);
  }

  override async erased(erasure: TenantErasure): Promise<void> {
    await this.files.discardTenant(erasure.tenantId);
  }

  override async switched(): Promise<void> {}

  override async aborted(move: TenantMoveRef): Promise<void> {
    await this.files.discardCopy(move);
  }
}
