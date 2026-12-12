import { Compensation, defineCall } from '@contracts/platform';
import { z } from 'zod';
import { SmokeErrorCode } from './smoke-error-code.enum.ts';
import { SmokeCallId } from './smoke-call-id.enum.ts';

/** Internal calls the smoke app serves in process. Each one has its handler in `SmokeStockHandlers`. */
export class SmokeCalls {
  static readonly Reserve = defineCall({
    id: SmokeCallId.ReserveStock,
    input: z.object({ orderId: z.string() }),
    output: z.object({ reserved: z.boolean() }),
    idempotent: true,
    compensatedBy: SmokeCallId.ReleaseStock,
    description: 'Reserves stock for an order.',
    timeoutMs: 10_000,
    retry: { maxAttempts: 2, baseMs: 10, maxMs: 50 },
  });

  static readonly Release = defineCall({
    id: SmokeCallId.ReleaseStock,
    input: z.object({ orderId: z.string() }),
    output: z.object({ released: z.boolean() }),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason:
      'Releasing an already released reservation has nothing to undo.',
    description: 'Releases the reservation of an order.',
    timeoutMs: 10_000,
    retry: { maxAttempts: 2, baseMs: 10, maxMs: 50 },
  });

  static readonly Verify = defineCall({
    id: SmokeCallId.VerifyPayment,
    input: z.object({ orderId: z.string(), fail: z.boolean() }),
    output: z.object({ verified: z.boolean() }),
    idempotent: true,
    mutating: false,
    errors: [SmokeErrorCode.PaymentDeclined],
    description: 'Verifies the order payment; may fail on purpose in the test.',
    timeoutMs: 10_000,
    retry: { maxAttempts: 1, baseMs: 10, maxMs: 10 },
  });

  /** All the calls this service publishes. */
  static readonly all = [
    SmokeCalls.Reserve,
    SmokeCalls.Release,
    SmokeCalls.Verify,
  ];
}
