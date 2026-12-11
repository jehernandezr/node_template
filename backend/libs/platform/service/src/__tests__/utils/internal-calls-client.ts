import { randomUUID } from 'node:crypto';
import type { CallDefinition } from '@contracts/platform';
import {
  HmacSigner,
  HttpOutcomeReader,
  HttpTransport,
  ServiceBaseUrls,
} from '@platform/internal-api';
import { SystemClock } from '@platform/kernel';
import { RetryAfterParser, type CallOutcome } from '@platform/primitives';

/** Calls a service's internal calls over HTTP, signed with the test environment secret. */
export class InternalCallsClient {
  private static readonly BUDGET_MS = 20_000;
  private readonly transport: HttpTransport;

  constructor(service: string, baseUrl: string, secret: string) {
    const clock = new SystemClock();
    this.transport = new HttpTransport(
      new ServiceBaseUrls({ [service]: baseUrl }),
      new HmacSigner(secret, clock),
      new HttpOutcomeReader(new RetryAfterParser(clock)),
      globalThis.fetch,
    );
  }

  invoke(
    call: CallDefinition,
    input: unknown,
    tenantId?: string,
    actorId?: string,
  ): Promise<CallOutcome<unknown>> {
    return this.transport.invoke(call.id, input, {
      idempotencyKey: randomUUID(),
      deadline: Date.now() + InternalCallsClient.BUDGET_MS,
      ...(tenantId === undefined ? {} : { tenantId }),
      ...(actorId === undefined ? {} : { actorId }),
    });
  }
}
