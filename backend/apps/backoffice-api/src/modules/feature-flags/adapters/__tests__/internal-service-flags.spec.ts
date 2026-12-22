import { AgreementsFeatureFlagRpcs } from '@contracts/agreements';
import { BackofficeApiFeatureFlagRpcs } from '@contracts/backoffice-api';
import { BillingFeatureFlagRpcs } from '@contracts/billing';
import { FilesFeatureFlagRpcs } from '@contracts/files';
import { IdentityFeatureFlagRpcs } from '@contracts/identity';
import { NotificationsFeatureFlagRpcs } from '@contracts/notifications';
import {
  FeatureFlagChange,
  FeatureFlagSource,
  PlatformErrorCode,
  type FeatureFlagChangeResult,
  type FeatureFlagList,
  type FeatureFlagRef,
  type FeatureFlagRpcs,
  type FeatureFlagRule,
} from '@contracts/platform';
import { ReportsFeatureFlagRpcs } from '@contracts/reports';
import { SagasFeatureFlagRpcs } from '@contracts/sagas';
import { TasksFeatureFlagRpcs } from '@contracts/tasks';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalServiceFlags } from '../internal-service-flags.ts';

const ALL: readonly FeatureFlagRpcs[] = [
  IdentityFeatureFlagRpcs,
  BillingFeatureFlagRpcs,
  NotificationsFeatureFlagRpcs,
  ReportsFeatureFlagRpcs,
  TasksFeatureFlagRpcs,
  SagasFeatureFlagRpcs,
  FilesFeatureFlagRpcs,
  BackofficeApiFeatureFlagRpcs,
  AgreementsFeatureFlagRpcs,
];

const LOG_LEVEL: FeatureFlagRule = {
  flag: 'log-level',
  enabled: true,
  rolloutPercent: 0,
  users: [],
  tenants: ['tenant-a'],
  plans: [],
  groups: [],
  variant: 'debug',
};

/** A service with one stored rule. */
class OneRule extends RpcHandler<typeof FilesFeatureFlagRpcs.featureFlagsList> {
  override async handle(): Promise<HandlerResult<FeatureFlagList>> {
    return {
      outcome: RpcOutcome.success({
        editable: true,
        flags: [{ ...LOG_LEVEL, source: FeatureFlagSource.Stored }],
      }),
    };
  }
}

/** A service that stores every rule it is given. */
class StoresRules extends RpcHandler<
  typeof FilesFeatureFlagRpcs.featureFlagPut
> {
  readonly stored: FeatureFlagRule[] = [];

  override async handle(
    input: FeatureFlagRule,
  ): Promise<HandlerResult<FeatureFlagChangeResult>> {
    this.stored.push(input);
    return {
      outcome: RpcOutcome.success({
        flag: input.flag,
        change: FeatureFlagChange.Saved,
      }),
    };
  }
}

/** A service that has no stored rule to remove. */
class RemovesNothing extends RpcHandler<
  typeof FilesFeatureFlagRpcs.featureFlagRemove
> {
  override async handle(
    input: FeatureFlagRef,
  ): Promise<HandlerResult<FeatureFlagChangeResult>> {
    return {
      outcome: RpcOutcome.success({
        flag: input.flag,
        change: FeatureFlagChange.NotFound,
      }),
    };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: ALL.flatMap((rpcs) => Object.values(rpcs)),
  });
  return { api, flags: new InternalServiceFlags(api.client, ids) };
};

describe('InternalServiceFlags', () => {
  it('reads the rules of the service it names', async () => {
    const { api, flags } = setup();
    api.router.register(FilesFeatureFlagRpcs.featureFlagsList, new OneRule());

    await expect(flags.flags('files')).resolves.toEqual({
      service: 'files',
      editable: true,
      flags: [{ ...LOG_LEVEL, source: FeatureFlagSource.Stored }],
    });
  });

  it('sends the rule to store and the flag to remove to that service', async () => {
    const { api, flags } = setup();
    const store = new StoresRules();
    api.router.register(FilesFeatureFlagRpcs.featureFlagPut, store);
    api.router.register(
      FilesFeatureFlagRpcs.featureFlagRemove,
      new RemovesNothing(),
    );

    const saved = await flags.put('files', LOG_LEVEL);
    const removed = await flags.remove('files', 'log-level');

    expect(saved.change).toBe(FeatureFlagChange.Saved);
    expect(store.stored).toEqual([LOG_LEVEL]);
    expect(removed.change).toBe(FeatureFlagChange.NotFound);
  });

  it('rejects a service the backoffice does not reach', async () => {
    const { flags } = setup();

    await expect(flags.flags('nope')).rejects.toMatchObject({
      code: PlatformErrorCode.ResourceNotFound,
    });
  });

  it('fails when the service does not answer', async () => {
    const { flags } = setup();

    await expect(flags.flags('files')).rejects.toThrow();
  });
});
