import { FixedClock } from '@platform/kernel/test-utils';
import { RpcOutcome, type RpcOutcome as Outcome } from '@platform/primitives';
import type { RpcMeta } from '../rpc-meta.ts';
import { LocalFirstTransport } from '../local-first-transport.ts';
import { Transport } from '../transport.ts';

/** Transport that responds with its name, to see which way each RPC went out. */
class NamedTransport extends Transport {
  constructor(private readonly name: string) {
    super();
  }

  override async invoke(callId: string): Promise<Outcome<unknown>> {
    return RpcOutcome.success({ via: this.name, callId });
  }
}

const meta: RpcMeta = {
  idempotencyKey: 'key-1',
  deadline: new FixedClock().now().getTime() + 1000,
};

describe('LocalFirstTransport', () => {
  const transport = new LocalFirstTransport(
    new Set(['identity.tenants.create.v1']),
    new NamedTransport('local'),
    new NamedTransport('remote'),
  );

  it('calls an RPC of the service itself through the local router', async () => {
    await expect(
      transport.invoke('identity.tenants.create.v1', {}, meta),
    ).resolves.toEqual(
      RpcOutcome.success({
        via: 'local',
        callId: 'identity.tenants.create.v1',
      }),
    );
  });

  it('calls an RPC of another service through the network', async () => {
    await expect(
      transport.invoke('billing.accounts.open.v1', {}, meta),
    ).resolves.toEqual(
      RpcOutcome.success({
        via: 'remote',
        callId: 'billing.accounts.open.v1',
      }),
    );
  });
});
