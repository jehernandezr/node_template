import {
  AuthMethodReference,
  PlatformRole,
  TokenAudience,
} from '@contracts/identity';
import type { ServiceFeatureFlags } from '@contracts/backoffice-api';
import {
  FeatureFlagChange,
  type FeatureFlagChangeResult,
  type FeatureFlagRule,
} from '@contracts/platform';
import type { UserActor } from '@platform/auth';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ActorType } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';
import { FeatureFlagsUseCase } from '../../application/feature-flags.use-case.ts';
import { ServiceFlags } from '../../ports/service-flags.ts';
import { FeatureFlagsController } from '../feature-flags.controller.ts';

const ids = new SequentialIdGenerator();
const OPERATOR = ids.next().toString();

const ADMIN: UserActor = {
  kind: ActorType.User,
  userId: OPERATOR,
  tenantId: ids.next().toString(),
  homeTenantId: ids.next().toString(),
  sessionId: ids.next().toString(),
  audience: TokenAudience.Backoffice,
  authMethods: [AuthMethodReference.Passkey],
  authTime: 1_767_225_600,
  roles: [],
  platformRoles: [PlatformRole.SuperAdmin],
  permissionVersion: '1.1',
  region: 'eu',
  sessionExpiresAt: 1_767_229_200,
  tokenId: 'jti-1',
};

/** Records each change and answers the one a service with a database store makes. */
class RecordingServiceFlags extends ServiceFlags {
  readonly calls: [string, string, FeatureFlagRule | null][] = [];

  override async flags(service: string): Promise<ServiceFeatureFlags> {
    return { service, editable: true, flags: [] };
  }

  override async put(
    service: string,
    rule: FeatureFlagRule,
  ): Promise<FeatureFlagChangeResult> {
    this.calls.push(['put', service, rule]);
    return { flag: rule.flag, change: FeatureFlagChange.Saved };
  }

  override async remove(
    service: string,
    flag: string,
  ): Promise<FeatureFlagChangeResult> {
    this.calls.push(['remove', service, null]);
    return { flag, change: FeatureFlagChange.Removed };
  }
}

describe('FeatureFlagsController', () => {
  const setup = () => {
    const services = new RecordingServiceFlags();
    const logger = new RecordingLogger();
    const controller = new FeatureFlagsController(
      new FeatureFlagsUseCase(services, logger),
    );
    return { services, logger, controller };
  };

  it('reads the rules of a service', async () => {
    const { controller } = setup();

    await expect(
      controller.listServiceFlags({ service: 'identity' }),
    ).resolves.toEqual({ service: 'identity', editable: true, flags: [] });
  });

  it('stores a rule without the reason and logs the operator with it', async () => {
    const { services, logger, controller } = setup();

    const result = await controller.putServiceFlag(
      {
        service: 'identity',
        flag: 'log-level',
        enabled: true,
        rolloutPercent: 0,
        users: [],
        tenants: ['t-1'],
        plans: [],
        groups: [],
        variant: 'debug',
        reason: 'Incident 42',
      },
      ADMIN,
    );

    expect(result.change).toBe(FeatureFlagChange.Saved);
    expect(services.calls[0]?.[2]).not.toHaveProperty('reason');
    expect(logger.entries.at(-1)?.fields).toMatchObject({
      service: 'identity',
      flag: 'log-level',
      targets: 1,
      operatorId: OPERATOR,
      reason: 'Incident 42',
      change: FeatureFlagChange.Saved,
    });
  });

  it('removes a stored rule and logs the operator with the reason', async () => {
    const { services, logger, controller } = setup();

    const result = await controller.removeServiceFlag(
      { service: 'identity', flag: 'log-level', reason: 'Done' },
      ADMIN,
    );

    expect(result.change).toBe(FeatureFlagChange.Removed);
    expect(services.calls).toEqual([['remove', 'identity', null]]);
    expect(logger.entries.at(-1)?.fields).toMatchObject({
      operatorId: OPERATOR,
      reason: 'Done',
    });
  });
});
