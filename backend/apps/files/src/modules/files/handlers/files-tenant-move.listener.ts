import { Injectable } from '@nestjs/common';
import type { TenantErasure, TenantMoveRef } from '@contracts/platform';
import { TenantMoveListener } from '@platform/tenant-move';
import { EraseTenantFilesUseCase } from '../application/erase-tenant-files.use-case.ts';
import { RelocateTenantFilesUseCase } from '../application/relocate-tenant-files.use-case.ts';

/**
 * What files does besides moving its rows: takes the bytes of a tenant that changes region along with them, and deletes
 * them, except the legally locked ones, when the tenant is erased.
 */
@Injectable()
export class FilesTenantMoveListener extends TenantMoveListener {
  constructor(
    private readonly files: RelocateTenantFilesUseCase,
    private readonly erasure: EraseTenantFilesUseCase,
  ) {
    super();
  }

  override async copying(move: TenantMoveRef): Promise<void> {
    await this.files.copy(move);
  }

  override async cleanedUp(move: TenantMoveRef): Promise<void> {
    await this.files.discardSource(move);
  }

  override async erasing(erasure: TenantErasure): Promise<void> {
    await this.erasure.execute(erasure.tenantId);
  }

  override async switched(): Promise<void> {}

  override async aborted(move: TenantMoveRef): Promise<void> {
    await this.files.discardCopy(move);
  }
}
