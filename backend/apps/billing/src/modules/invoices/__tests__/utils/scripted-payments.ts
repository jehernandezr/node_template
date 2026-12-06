import { PaymentsFacade } from '../../../payments/index.ts';
import type {
  ChargeRequest,
  PaymentResult,
  RecordedNotice,
} from '../../../payments/index.ts';
import { PaymentStatus } from '../../../payments/index.ts';

/** Payments that answer each charge with the next scripted status and record every request. */
export class ScriptedPayments extends PaymentsFacade {
  readonly charges: ChargeRequest[] = [];

  constructor(private readonly statuses: PaymentStatus[] = []) {
    super();
  }

  override async charge(request: ChargeRequest): Promise<PaymentResult> {
    this.charges.push(request);
    return { status: this.statuses.shift() ?? PaymentStatus.Approved };
  }

  override async record(): Promise<RecordedNotice> {
    return { attempt: 0, unmatched: false };
  }
}
