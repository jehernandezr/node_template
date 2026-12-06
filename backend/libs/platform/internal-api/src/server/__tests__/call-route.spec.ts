import { Compensation, defineCall } from '@contracts/platform';
import { z } from 'zod';
import { CallResolver } from '../../contract/call-resolver.js';
import { CallMetadata } from '../../contract/call-metadata.js';
import { CallRoute } from '../call-route.js';
import { ScriptedHandler } from './utils/scripted-handler.js';
import { ServerHarness } from './utils/server-harness.js';

const Reserve = defineCall({
  id: 'stock.reserve.v1',
  input: z.object({ sku: z.string() }),
  output: z.object({ reservationId: z.string() }),
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason: 'Reservation with no external effects to undo',
  errors: [ServerHarness.OUT_OF_STOCK],
  description: 'Reserves stock.',
});

describe('CallRoute', () => {
  describe('bind', () => {
    it('bind, descriptor and handler, keeps both', () => {
      const descriptor = new CallResolver().resolve(Reserve);
      const handler = new ScriptedHandler();

      const route = CallRoute.bind(descriptor, handler);

      expect(route.descriptor).toBe(descriptor);
      expect(route.handler).toBe(handler);
    });

    it('bind, declared errors, allows them and the invalid input code', () => {
      const descriptor = new CallResolver().resolve(Reserve);

      const route = CallRoute.bind(descriptor, new ScriptedHandler());

      expect([...route.allowedCodes].sort()).toEqual(
        [ServerHarness.OUT_OF_STOCK, CallMetadata.INVALID_INPUT_CODE].sort(),
      );
    });
  });
});
