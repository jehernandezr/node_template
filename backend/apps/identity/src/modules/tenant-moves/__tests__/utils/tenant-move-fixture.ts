import { TenantKind, TenantLifecycle } from '@contracts/identity';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { regionsConfigSchema, ServiceRegions } from '@platform/service';
import {
  TenantMoveTargets,
  tenantMoveConfigSchema,
} from '@platform/tenant-move';
import { IdentitySettings } from '../../../../identity.settings.ts';
import {
  RecordingSagaRequests,
  StaticAppConfig,
} from '../../../../__tests__/utils/index.ts';
import { InMemoryTenantsFacade } from '../../../tenants/__tests__/utils/index.ts';
import { StartTenantMoveUseCase } from '../../application/start-tenant-move.use-case.ts';
import { TenantMoveOptions } from '../../application/tenant-move-options.ts';
import { InMemoryTenantMoveLog } from './in-memory-tenant-move-log.ts';
import { StaticTenantMoveOrigins } from './static-tenant-move-origins.ts';

/**
 * A move launcher over in-memory doubles: an organization in `us-group-1`, the shared customers tenant, an organization
 * outside every group, and the targets `sa-group-1` (a region of the deployment) and `eu-group-1` (not one).
 */
export class TenantMoveFixture {
  private static readonly ids = new SequentialIdGenerator();
  static readonly PLATFORM = TenantMoveFixture.ids.next().toString();
  static readonly ACME = TenantMoveFixture.ids.next().toString();
  static readonly SHARED = TenantMoveFixture.ids.next().toString();
  static readonly LOOSE = TenantMoveFixture.ids.next().toString();

  readonly sagas = new RecordingSagaRequests();
  readonly log = new InMemoryTenantMoveLog();
  readonly start = new StartTenantMoveUseCase(
    new InMemoryTenantsFacade()
      .add(
        TenantMoveFixture.tenantOf(
          TenantMoveFixture.ACME,
          TenantKind.Organization,
        ),
      )
      .add(
        TenantMoveFixture.tenantOf(
          TenantMoveFixture.SHARED,
          TenantKind.SharedCustomers,
        ),
      )
      .add(
        TenantMoveFixture.tenantOf(
          TenantMoveFixture.LOOSE,
          TenantKind.Organization,
        ),
      ),
    new TenantMoveTargets({
      'sa-group-1': { region: 'sa-east-1', shard: 'identity_shard_b0' },
      'eu-group-1': { region: 'eu-west-1', shard: 'identity_shard_e0' },
    }),
    new ServiceRegions(
      regionsConfigSchema.parse({
        REGIONS: JSON.stringify(
          ['us-east-1', 'sa-east-1'].map((code) => ({
            code,
            apiBaseUrl: `https://${code}.api.test`,
            issuer: `https://${code}.id.test`,
          })),
        ),
        SERVICE_REGION: 'us-east-1',
      }),
    ),
    this.log,
    this.sagas,
    new SequentialIdGenerator(),
    new FixedClock(),
    new IdentitySettings(
      new StaticAppConfig({
        IDENTITY_PLATFORM_TENANT_ID: TenantMoveFixture.PLATFORM,
      }),
    ),
    new TenantMoveOptions(
      tenantMoveConfigSchema.parse({ TENANT_MOVE_DEADLINE_MS: '3600000' }),
    ),
    new StaticTenantMoveOrigins()
      .place(TenantMoveFixture.ACME, {
        group: 'us-group-1',
        region: 'us-east-1',
      })
      .place(TenantMoveFixture.SHARED, {
        group: 'us-group-1',
        region: 'us-east-1',
      }),
  );

  private static tenantOf(id: string, kind: TenantKind) {
    return {
      id,
      slug: id,
      name: id,
      region: 'us-east-1',
      kind,
      status: TenantLifecycle.Active,
    };
  }
}
