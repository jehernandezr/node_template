import {
  SagaDirectory,
  type SagaEntry,
} from '../../domain/ports/saga-directory.js';

/** In-memory saga directory: registering the same saga twice changes nothing, as in the catalog. */
export class InMemorySagaDirectory extends SagaDirectory {
  private readonly entries = new Map<string, SagaEntry>();

  override async record(entry: SagaEntry): Promise<void> {
    if (!this.entries.has(entry.sagaId)) {
      this.entries.set(entry.sagaId, entry);
    }
  }

  override async find(sagaId: string): Promise<SagaEntry | undefined> {
    return this.entries.get(sagaId);
  }
}
