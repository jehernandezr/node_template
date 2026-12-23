/** Port to the lake that keeps event batches: object storage in the cloud, memory or a folder locally. */
export abstract class EventBatchWriter {
  /**
   * Stores one batch file. Writing the same key again replaces it with the same content.
   * @param key Key from `EventBatches.keyOf`.
   * @param body The batch, newline-delimited JSON.
   * @throws AnalyticsError `STORE_UNAVAILABLE` when the lake does not take it.
   */
  abstract write(key: string, body: string): Promise<void>;
}
