import type { SqsDelivery } from './sqs-delivery.ts';

/**
 * The deliveries of one batch that `SqsVisibilityExtender` keeps invisible: those the processor has not settled yet.
 * Settling waits for the extension under way, so a visibility the processor sets afterwards is never overwritten.
 */
export class SqsVisibilityLease {
  private readonly unsettled: Set<SqsDelivery>;
  private extending: Promise<void> = Promise.resolve();

  constructor(deliveries: readonly SqsDelivery[]) {
    this.unsettled = new Set(deliveries);
  }

  /**
   * The deliveries still kept invisible.
   * @returns They, in batch order.
   */
  pending(): SqsDelivery[] {
    return [...this.unsettled];
  }

  /**
   * Records the extension under way, so `settle` can wait for it.
   * @param extension The extension request.
   * @returns The same extension.
   */
  track(extension: Promise<void>): Promise<void> {
    this.extending = extension;
    return extension;
  }

  /**
   * Stops extending a delivery once the extension under way, if any, has finished.
   * @param delivery A delivery of the batch whose outcome is known.
   * @returns Resolves when no extension can change its visibility any more.
   */
  async settle(delivery: SqsDelivery): Promise<void> {
    this.unsettled.delete(delivery);
    await this.extending;
  }
}
