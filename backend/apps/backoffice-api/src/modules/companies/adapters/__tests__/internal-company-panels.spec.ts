import {
  BillingErrorCode,
  BillingTenantDirectoryDescribeRpc,
  SummarizeUsageRpc,
} from '@contracts/billing';
import {
  CustomerGuestMode,
  CustomerSignUpMode,
  GetTenantRpc,
  IdentityErrorCode,
  IdentityTenantDirectoryDescribeRpc,
  ListTenantsRpc,
  TenantKind,
  TenantLifecycle,
  type ListTenantsInput,
  type TenantListPage,
  type TenantSummary,
} from '@contracts/identity';
import { NotificationsTenantDirectoryDescribeRpc } from '@contracts/notifications';
import { ReportsTenantDirectoryDescribeRpc } from '@contracts/reports';
import { TasksTenantDirectoryDescribeRpc } from '@contracts/tasks';
import {
  TenantPlacementStatus,
  TenantSagaDirection,
  TenantSagaStatus,
  type TenantDirectoryDescription,
  type TenantDirectoryRef,
  type TenantSagas,
} from '@contracts/platform';
import {
  SagasTenantDirectoryDescribeRpc,
  SagasTenantSagasRpc,
} from '@contracts/sagas';
import { RpcHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { RpcOutcome } from '@platform/primitives';
import { InternalCompanyPanels } from '../internal-company-panels.ts';

const testIds = new SequentialIdGenerator();

const TENANT = testIds.next().toString();
const DESCRIBES = [
  IdentityTenantDirectoryDescribeRpc,
  BillingTenantDirectoryDescribeRpc,
  NotificationsTenantDirectoryDescribeRpc,
  ReportsTenantDirectoryDescribeRpc,
  TasksTenantDirectoryDescribeRpc,
  SagasTenantDirectoryDescribeRpc,
];

/** A directory that holds the tenant on one shard. */
class PlacedDirectory extends RpcHandler<
  typeof IdentityTenantDirectoryDescribeRpc
> {
  override async handle(
    input: TenantDirectoryRef,
  ): Promise<HandlerResult<TenantDirectoryDescription>> {
    return {
      outcome: RpcOutcome.success({
        tenantId: input.tenantId,
        placement: {
          region: 'eu',
          status: TenantPlacementStatus.Active,
          dedicated: false,
          version: 1,
          shards: [{ logicalShard: 'shard_0', instance: 'main' }],
        },
      }),
    };
  }
}

/** The sagas service with one saga of the tenant awaiting a person. */
class StuckSagas extends RpcHandler<typeof SagasTenantSagasRpc> {
  override async handle(
    input: TenantDirectoryRef,
  ): Promise<HandlerResult<TenantSagas>> {
    return {
      outcome: RpcOutcome.success({
        tenantId: input.tenantId,
        sagas: [
          {
            sagaId: testIds.next().toString(),
            type: 'tenant.onboarding',
            status: TenantSagaStatus.RequiresIntervention,
            direction: TenantSagaDirection.Forward,
            currentStep: 1,
            attempts: 3,
            lastErrorCode: null,
            startedAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:05:00.000Z',
          },
        ],
      }),
    };
  }
}

/** Identity with one tenant, echoing the search it received as the cursor. */
class OneTenant extends RpcHandler<typeof ListTenantsRpc> {
  override async handle(
    input: ListTenantsInput,
  ): Promise<HandlerResult<TenantListPage>> {
    return {
      outcome: RpcOutcome.success({
        items: [
          {
            id: TENANT,
            slug: 'acme',
            name: 'Acme',
            region: 'eu',
            kind: TenantKind.Organization,
            status: TenantLifecycle.Active,
            customerSignUp: CustomerSignUpMode.Closed,
            customerGuests: CustomerGuestMode.Closed,
            customerGuestRetentionDays: null,
            createdAt: '2026-12-01T00:00:00.000Z',
          },
        ],
        nextCursor: input.search ?? null,
        partial: false,
      }),
    };
  }
}

/** Billing without a subscription for the tenant. */
class NoSubscription extends RpcHandler<typeof SummarizeUsageRpc> {
  override async handle(): Promise<HandlerResult<never>> {
    return {
      outcome: RpcOutcome.businessError(BillingErrorCode.SubscriptionNotFound),
    };
  }
}

const setup = () => {
  const ids = new SequentialIdGenerator();
  const api = new InProcessInternalApi({
    clock: new FixedClock(),
    ids,
    calls: [
      ...DESCRIBES,
      SagasTenantSagasRpc,
      SummarizeUsageRpc,
      ListTenantsRpc,
      GetTenantRpc,
    ],
  });
  return { api, panels: new InternalCompanyPanels(api.client, ids) };
};

/** Identity that answers one company for every tenant, or not found when it does not know it. */
class OneCompany extends RpcHandler<typeof GetTenantRpc> {
  constructor(private readonly known: boolean) {
    super();
  }

  override async handle(): Promise<HandlerResult<TenantSummary>> {
    return {
      outcome: this.known
        ? RpcOutcome.success({
            id: TENANT,
            slug: 'acme',
            name: 'Acme',
            region: 'eu',
            kind: TenantKind.Organization,
            status: TenantLifecycle.Active,
            customerSignUp: CustomerSignUpMode.Closed,
            customerGuests: CustomerGuestMode.Closed,
            customerGuestRetentionDays: null,
          })
        : RpcOutcome.businessError(IdentityErrorCode.TenantNotFound),
    };
  }
}

describe('InternalCompanyPanels', () => {
  it('reads the company from identity', async () => {
    const { api, panels } = setup();
    api.router.register(GetTenantRpc, new OneCompany(true));

    const profile = await panels.company(TENANT);

    expect(profile.available).toBe(true);
    expect(profile.tenant?.slug).toBe('acme');
  });

  it('answers not found for a company identity does not have', async () => {
    const { api, panels } = setup();
    api.router.register(GetTenantRpc, new OneCompany(false));

    await expect(panels.company(TENANT)).rejects.toMatchObject({
      code: 'PLATFORM.RESOURCE.NOT_FOUND',
    });
  });

  it('marks the company unavailable when identity does not answer', async () => {
    const { panels } = setup();

    await expect(panels.company(TENANT)).resolves.toEqual({
      available: false,
      tenant: null,
    });
  });

  it('pages the companies with the tenants identity lists', async () => {
    const { api, panels } = setup();
    api.router.register(ListTenantsRpc, new OneTenant());

    const page = await panels.companies({ search: 'acme', limit: 5 });

    expect(page.items.map((item) => item.slug)).toEqual(['acme']);
    expect(page.nextCursor).toBe('acme');
  });

  it('fails the company list when identity does not answer', async () => {
    const { panels } = setup();

    await expect(panels.companies({})).rejects.toMatchObject({
      code: 'PLATFORM.DEPENDENCY.UNAVAILABLE',
    });
  });

  it('marks the sagas unavailable when the sagas service does not answer', async () => {
    const { panels } = setup();

    expect(await panels.sagas(TENANT)).toEqual([
      { service: 'sagas', available: false, sagas: [] },
    ]);
  });

  it('reads the placement of every service and marks the silent ones unavailable', async () => {
    const { api, panels } = setup();
    for (const call of DESCRIBES.slice(1)) {
      api.router.register(call, new PlacedDirectory());
    }

    const placements = await panels.placements(TENANT);

    expect(placements.map((entry) => [entry.service, entry.available])).toEqual(
      [
        ['identity', false],
        ['billing', true],
        ['notifications', true],
        ['reports', true],
        ['tasks', true],
        ['sagas', true],
      ],
    );
    expect(placements[0]?.placement).toBeNull();
    expect(placements[1]?.placement?.shards).toEqual([
      { logicalShard: 'shard_0', instance: 'main' },
    ]);
  });

  it('lists the unfinished sagas of the tenant from the sagas service', async () => {
    const { api, panels } = setup();
    api.router.register(SagasTenantSagasRpc, new StuckSagas());

    const sagas = await panels.sagas(TENANT);

    expect(sagas.map((entry) => [entry.service, entry.available])).toEqual([
      ['sagas', true],
    ]);
    expect(sagas[0]?.sagas[0]?.status).toBe(
      TenantSagaStatus.RequiresIntervention,
    );
  });

  it('answers an empty billing panel for a company without a subscription', async () => {
    const { api, panels } = setup();
    api.router.register(SummarizeUsageRpc, new NoSubscription());

    expect(await panels.billing(TENANT)).toEqual({
      available: true,
      summary: null,
    });
  });

  it('marks billing unavailable when it does not answer', async () => {
    const { panels } = setup();

    expect(await panels.billing(TENANT)).toEqual({
      available: false,
      summary: null,
    });
  });
});
