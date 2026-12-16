import type { RequestContextStore } from '@platform/observability';
import { OptimisticLockError } from '@platform/persistence';
import { FileRecord } from '../../../domain/file-record.ts';
import type { FileRecordState } from '../../../domain/file-record-state.ts';
import { FileRecordRepository } from '../../../ports/file-record.repository.ts';

/** File records in memory, separated by the request context tenant and versioned like the database. */
export class InMemoryFileRecordRepository extends FileRecordRepository {
  private readonly rows = new Map<
    string,
    FileRecordState & { tenantId: string }
  >();

  constructor(private readonly context: RequestContextStore) {
    super();
  }

  override async find(fileId: string): Promise<FileRecord | null> {
    const row = this.visible(fileId);
    return row === undefined ? null : FileRecord.rehydrate(row);
  }

  override async insert(record: FileRecord): Promise<FileRecord> {
    const state = { ...record.snapshot(), version: 1, tenantId: this.tenant() };
    this.rows.set(state.id, state);
    return FileRecord.rehydrate(state);
  }

  override async update(record: FileRecord): Promise<FileRecord> {
    const state = record.snapshot();
    const stored = this.current(state);
    const next = {
      ...state,
      version: (state.version ?? 0) + 1,
      tenantId: stored.tenantId,
    };
    this.rows.set(state.id, next);
    return FileRecord.rehydrate(next);
  }

  override async remove(record: FileRecord): Promise<void> {
    this.rows.delete(this.current(record.snapshot()).id);
  }

  private current(
    state: FileRecordState,
  ): FileRecordState & { tenantId: string } {
    const stored = this.visible(state.id);
    if (stored === undefined || stored.version !== state.version) {
      throw new OptimisticLockError('files', state.version ?? 0);
    }
    return stored;
  }

  private visible(
    fileId: string,
  ): (FileRecordState & { tenantId: string }) | undefined {
    const row = this.rows.get(fileId);
    return row?.tenantId === this.tenant() ? row : undefined;
  }

  private tenant(): string {
    const tenantId = this.context.current()?.tenantId;
    if (tenantId === undefined) {
      throw new Error('a tenant in the request context is required');
    }
    return tenantId;
  }
}
