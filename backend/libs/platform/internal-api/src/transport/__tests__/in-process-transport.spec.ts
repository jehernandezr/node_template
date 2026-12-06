import { CallOutcome, CallOutcomeKind } from '@platform/primitives';
import { InternalApiReason } from '../../contract/internal-api-reason.enum.ts';
import { ScriptedHandler } from '../../server/__tests__/utils/scripted-handler.ts';
import { ServerHarness } from '../../server/__tests__/utils/server-harness.ts';
import { InProcessTransport } from '../in-process-transport.ts';
import { defineCall } from '@contracts/platform';
import { z } from 'zod';

const Reserve = defineCall({
  id: 'stock.reserve.v1',
  input: z.object({ sku: z.string(), qty: z.number().int().positive() }),
  output: z.object({ reservationId: z.string() }),
  idempotent: true,
  compensatedBy: 'stock.release.v1',
  errors: [ServerHarness.OUT_OF_STOCK],
  description: 'Reserves stock.',
});

describe('InProcessTransport', () => {
  it('invoke, registered call, delivers the input and the call metadata and returns the handler result', async () => {
    const harness = new ServerHarness();
    const handler = new ScriptedHandler<typeof Reserve>().thenReturn({
      outcome: CallOutcome.success({ reservationId: 'r-1' }),
    });
    harness.router.register(Reserve, handler);
    const transport = new InProcessTransport(harness.router);
    const meta = harness.meta('k', { tenantId: 't-1' });

    const outcome = await transport.invoke(
      'stock.reserve.v1',
      { sku: 'A', qty: 1 },
      meta,
    );

    expect(outcome).toEqual(CallOutcome.success({ reservationId: 'r-1' }));
    expect(handler.inputs).toEqual([{ sku: 'A', qty: 1 }]);
    expect(handler.contexts).toEqual([
      { ...meta, signal: expect.any(AbortSignal) },
    ]);
  });

  it('invoke, unknown call, answers unknown-call', async () => {
    const harness = new ServerHarness();
    const transport = new InProcessTransport(harness.router);

    const outcome = await transport.invoke(
      'stock.nope.v1',
      {},
      harness.meta('k'),
    );

    expect(outcome).toMatchObject({
      kind: CallOutcomeKind.ProtocolViolation,
      reason: InternalApiReason.UnknownCall,
    });
  });
});
