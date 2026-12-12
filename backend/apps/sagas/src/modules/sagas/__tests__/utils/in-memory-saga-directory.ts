import { SagaDirectory } from '../../application/saga-directory.ts';
import type { SagaDirectoryEntry } from '../../application/saga-directory.ts';

/** In-memory saga directory: recording an entry again keeps the first one, like the real one. */
export class InMemorySagaDirectory extends SagaDirectory {
  readonly entries = new Map<string, SagaDirectoryEntry>();

  override async record(entry: SagaDirectoryEntry): Promise<void> {
    if (!this.entries.has(entry.sagaId)) {
      this.entries.set(entry.sagaId, entry);
    }
  }

  override async find(sagaId: string): Promise<SagaDirectoryEntry | null> {
    return this.entries.get(sagaId) ?? null;
  }
}
