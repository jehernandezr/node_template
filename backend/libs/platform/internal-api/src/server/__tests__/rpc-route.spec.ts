import { Compensation, defineRpc } from '@contracts/platform';
import { z } from 'zod';
import { RpcResolver } from '../../contract/rpc-resolver.ts';
import { RpcMetadata } from '../../contract/rpc-metadata.ts';
import { RpcRoute } from '../rpc-route.ts';
import { ScriptedHandler } from './utils/scripted-handler.ts';
import { ServerHarness } from './utils/server-harness.ts';

const Reserve = defineRpc({
  id: 'stock.reserve.v1',
  input: z.object({ sku: z.string() }),
  output: z.object({ reservationId: z.string() }),
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason: 'Reservation with no external effects to undo',
  errors: [ServerHarness.OUT_OF_STOCK],
  description: 'Reserves stock.',
});

describe('RpcRoute', () => {
  describe('bind', () => {
    it('bind, descriptor and handler, keeps both', () => {
      const descriptor = new RpcResolver().resolve(Reserve);
      const handler = new ScriptedHandler();

      const route = RpcRoute.bind(descriptor, handler);

      expect(route.descriptor).toBe(descriptor);
      expect(route.handler).toBe(handler);
    });

    it('bind, declared errors, allows them and the invalid input code', () => {
      const descriptor = new RpcResolver().resolve(Reserve);

      const route = RpcRoute.bind(descriptor, new ScriptedHandler());

      expect([...route.allowedCodes].sort()).toEqual(
        [ServerHarness.OUT_OF_STOCK, RpcMetadata.INVALID_INPUT_CODE].sort(),
      );
    });
  });
});
