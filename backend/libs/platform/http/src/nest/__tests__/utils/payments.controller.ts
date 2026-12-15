import type { RouteRequest } from '@contracts/platform';
import { IdempotencyKeyPolicy } from '../../../idempotency-key-policy.enum.ts';
import { Endpoint } from '../../endpoint.decorator.ts';
import { Input } from '../../input.decorator.ts';
import { Resource } from '../../resource.decorator.ts';
import { DemoConflictError } from './demo-conflict.error.ts';
import { CreatePaymentRoute, CreateTransferRoute } from './demo-contract.ts';
import { DemoResource } from './demo-resource.enum.ts';

/** Idempotent routes: each run gets a new sequence number, so a replay is visible. */
@Resource(DemoResource.Items)
export class PaymentsController {
  private runs = 0;

  @Endpoint(CreatePaymentRoute, {
    idempotencyKey: IdempotencyKeyPolicy.Required,
  })
  createPayment(@Input() input: RouteRequest<typeof CreatePaymentRoute>) {
    if (input.amount < 0) {
      throw new DemoConflictError('negative amount');
    }
    this.runs += 1;
    return { run: this.runs, amount: input.amount };
  }

  @Endpoint(CreateTransferRoute, {
    idempotencyKey: IdempotencyKeyPolicy.Optional,
  })
  createTransfer(@Input() input: RouteRequest<typeof CreateTransferRoute>) {
    this.runs += 1;
    return { run: this.runs, amount: input.amount };
  }
}
