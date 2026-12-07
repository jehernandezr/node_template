import type { SagaDirectoryEntry } from './saga-directory-entry.ts';

/** Saga directory in the catalog: finds a saga's shard by its id without walking every shard. */
export abstract class SagaDirectory {
  /**
   * Records where a saga lives and who requested it; recording it again changes nothing.
   * @param entry Saga id, type, tenant and requester.
   */
  abstract record(entry: SagaDirectoryEntry): Promise<void>;

  /**
   * Reads the entry of a saga.
   * @param sagaId Saga to read.
   * @returns The entry, or `undefined`.
   */
  abstract find(sagaId: string): Promise<SagaDirectoryEntry | undefined>;
}
