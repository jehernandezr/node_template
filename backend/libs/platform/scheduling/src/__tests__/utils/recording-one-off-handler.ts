import { OneOffJobHandler } from '../../one-off-job-handler.ts';

/** Handler that records the payloads it receives and fails the first `failures` times. */
export class RecordingOneOffHandler extends OneOffJobHandler {
  readonly payloads: unknown[] = [];

  constructor(
    readonly kind: string,
    private failures = 0,
  ) {
    super();
  }

  override async handle(payload: unknown): Promise<void> {
    this.payloads.push(payload);
    if (this.failures > 0) {
      this.failures -= 1;
      throw new Error('handler failed');
    }
  }
}
