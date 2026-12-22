import { Injectable } from '@nestjs/common';
import type { FileStatus, StorageObjectCreatedPayload } from '@contracts/files';
import { IdSchema } from '@contracts/platform';
import { TenantFanOut } from '@platform/persistence';
import { CompleteUploadUseCase } from './complete-upload.use-case.ts';

/**
 * Completes an upload when the storage reports its object, the second trigger next to the client's own call: a
 * client that dies after uploading still gets its file checked, scanned and made ready. The key names the tenant and
 * the file (`<tenantId>/<fileId>`); an object under any other key is not an upload of files and is ignored.
 */
@Injectable()
export class CompleteStoredObjectUseCase {
  private static readonly SEPARATOR = '/';

  constructor(
    private readonly completion: CompleteUploadUseCase,
    private readonly tenants: TenantFanOut,
  ) {}

  /**
   * Completes the upload the object belongs to, in its tenant.
   * @param object Key and size the storage reported.
   * @returns The status of the file, or `null` when the key names no file of files or the file no longer exists.
   */
  async execute(
    object: StorageObjectCreatedPayload,
  ): Promise<FileStatus | null> {
    const segments = object.key.split(CompleteStoredObjectUseCase.SEPARATOR);
    if (
      segments.length !== 2 ||
      !segments.every((segment) => IdSchema.safeParse(segment).success)
    ) {
      return null;
    }
    const [tenantId, fileId] = segments as [string, string];
    return this.tenants.inTenant(tenantId, () =>
      this.completion.completeStored(tenantId, fileId),
    );
  }
}
