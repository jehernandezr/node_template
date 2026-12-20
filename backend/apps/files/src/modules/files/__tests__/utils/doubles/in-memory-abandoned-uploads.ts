import { AbandonedUploads } from '../../../ports/abandoned-uploads.ts';
import type { InMemoryFileRecordRepository } from './in-memory-file-record.repository.ts';

/** The abandoned intents over the in-memory records of every tenant. */
export class InMemoryAbandonedUploads extends AbandonedUploads {
  constructor(private readonly records: InMemoryFileRecordRepository) {
    super();
  }

  override async expire(before: Date): Promise<readonly string[]> {
    return this.records.expirePending(before);
  }
}
