import { Injectable } from '@nestjs/common';
import type { TenantMoveRef } from '@contracts/platform';
import { TenantMoveListener } from '@platform/tenant-move';
import { RelocateTenantFilesUseCase } from '../application/relocate-tenant-files.use-case.ts';

/** What files does besides moving its rows: takes the bytes of a tenant that changes region along with them. */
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

  override async switched(): Promise<void> {}

  override async aborted(move: TenantMoveRef): Promise<void> {
    await this.files.discardCopy(move);
  }
}
