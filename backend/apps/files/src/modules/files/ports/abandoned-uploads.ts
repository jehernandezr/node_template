/** The upload intents nobody completed, across every tenant of the service. */
export abstract class AbandonedUploads {
  /**
   * Deletes the records still waiting for their bytes that were created before a moment.
   * @param before Records created before this moment are deleted.
   * @returns The storage key of each deleted record, for deleting any bytes it got.
   */
  abstract expire(before: Date): Promise<readonly string[]>;
}
