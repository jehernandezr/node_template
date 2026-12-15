import { FixedClock } from '@platform/kernel/test-utils';
import { RpcOutcome, type RpcOutcome as Outcome } from '@platform/primitives';
import type { RpcMeta } from '../rpc-meta.ts';
import { RuntimeRoutedTransport } from '../runtime-routed-transport.ts';
import { ServiceFunctionNames } from '../service-function-names.ts';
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

describe('RuntimeRoutedTransport', () => {
  const transport = new RuntimeRoutedTransport(
    new ServiceFunctionNames({ tasks: 'acme-dev-tasks-api' }),
    new NamedTransport('function'),
    new NamedTransport('server'),
  );

  it('invokes the function of a service that runs on functions', async () => {
    await expect(
      transport.invoke('tasks.tasks.create.v1', {}, meta),
    ).resolves.toEqual(
      RpcOutcome.success({ via: 'function', callId: 'tasks.tasks.create.v1' }),
    );
  });

  it('calls the server of any other service', async () => {
    await expect(
      transport.invoke('billing.accounts.open.v1', {}, meta),
    ).resolves.toEqual(
      RpcOutcome.success({ via: 'server', callId: 'billing.accounts.open.v1' }),
    );
  });
});
