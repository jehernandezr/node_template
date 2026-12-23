import { EventBatchWriter } from './event-batch-writer.ts';

/** The batch files of a lake kept in memory, for `local` and tests. */
export class InMemoryEventLake extends EventBatchWriter {
  private readonly files = new Map<string, string>();

  override async write(key: string, body: string): Promise<void> {
    this.files.set(key, body);
  }

  /**
   * The stored files.
   * @returns Key to body.
   */
  contents(): ReadonlyMap<string, string> {
    return new Map(this.files);
  }
}
