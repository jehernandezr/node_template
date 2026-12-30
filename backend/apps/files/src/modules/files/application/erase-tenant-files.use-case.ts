import { Injectable } from '@nestjs/common';
import { FileKeys, FileStorage, RegionFileCopier } from '@platform/files';
import { Clock } from '@platform/kernel';
import type { FileRecord } from '../domain/file-record.ts';
import { FileMaintenance } from '../ports/file-maintenance.ts';

/** One locked file in the index an erased tenant leaves behind. */
interface RetainedFile {
  readonly key: string;
  readonly fileName: string;
  readonly contentType: string;
  readonly size: number;
  readonly sha256: string | null;
  readonly recordClass: string | null;
  readonly lockedUntil: string;
}

/**
 * Deletes the bytes of an erased tenant in this region, except the files a compliance lock keeps for their legal
 * retention. Before deleting, it writes `<tenantId>/retained-records.json`, locked as long as the longest lock, with
 * the name, type, checksum, class and lock of each kept file: once the tenant's rows are gone, that index is what
 * finds them. It runs before the rows are deleted; a repeated run reads the index it wrote, so the files it lists stay
 * even when their rows are already gone.
 */
@Injectable()
export class EraseTenantFilesUseCase {
  constructor(
    private readonly maintenance: FileMaintenance,
    private readonly storage: FileStorage,
    private readonly copier: RegionFileCopier,
    private readonly clock: Clock,
  ) {}

  /**
   * Indexes the locked files of the tenant and deletes the rest of its bytes.
   * @param tenantId The erased tenant.
   * @returns How many objects were deleted.
   */
  async execute(tenantId: string): Promise<number> {
    const kept = await this.retain(tenantId);
    return this.copier.remove(`${tenantId}/`, null, kept);
  }

  private async retain(tenantId: string): Promise<ReadonlySet<string>> {
    const indexKey = `${tenantId}/retained-records.json`;
    const stored = await this.storage.get(indexKey);
    if (stored !== null) {
      const index = JSON.parse(
        Buffer.concat(await stored.body.toArray()).toString('utf8'),
      ) as { files: readonly RetainedFile[] };
      return new Set([indexKey, ...index.files.map((file) => file.key)]);
    }
    const locked = await this.maintenance.lockedOf(tenantId, this.clock.now());
    if (locked.length === 0) {
      return new Set();
    }
    const files = locked.map((record) =>
      EraseTenantFilesUseCase.retained(tenantId, record),
    );
    const body = new TextEncoder().encode(
      JSON.stringify({ tenantId, files }, null, 2),
    );
    const until = Math.max(
      ...locked.map((record) => record.lockedUntil?.getTime() ?? 0),
    );
    await this.storage.putLocked(
      indexKey,
      body,
      'application/json',
      FileKeys.sha256Of(body),
      new Date(until),
    );
    return new Set([indexKey, ...files.map((file) => file.key)]);
  }

  private static retained(tenantId: string, record: FileRecord): RetainedFile {
    const state = record.snapshot();
    return {
      key: record.storageKey(tenantId),
      fileName: state.fileName,
      contentType: state.contentType,
      size: state.size,
      sha256: state.sha256 ?? null,
      recordClass: state.recordClass ?? null,
      lockedUntil: (state.lockedUntil ?? new Date(0)).toISOString(),
    };
  }
}
