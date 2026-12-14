import {
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { IdentityCommand } from '@contracts/identity';
import {
  RecordingMessageBus,
  StaticAppConfig,
} from '../../../../__tests__/utils/index.ts';
import { IdentitySettings } from '../../../../identity.settings.ts';
import { RequestPasswordResetUseCase } from '../request-password-reset.use-case.ts';

const ids = new SequentialIdGenerator();

const DEFAULT_TENANT = ids.next().toString();

/** The use case over a recording bus, with the default tenant of the region. */
class RequestHarness {
  readonly bus = new RecordingMessageBus();
  readonly request = new RequestPasswordResetUseCase(
    new IdentitySettings(
      new StaticAppConfig({ IDENTITY_DEFAULT_TENANT_ID: DEFAULT_TENANT }),
    ),
    new InMemoryTransactionManager(),
    this.bus,
  );
}

describe('RequestPasswordReset', () => {
  describe('a request for any email', () => {
    it('only queues the request for the worker, in the default tenant', async () => {
      const harness = new RequestHarness();

      await harness.request.execute('ana@example.com');

      expect(harness.bus.sent).toEqual([
        {
          type: IdentityCommand.SendPasswordReset,
          data: { email: 'ana@example.com' },
          tenantId: DEFAULT_TENANT,
        },
      ]);
      expect(harness.bus.published).toEqual([]);
    });
  });
});
