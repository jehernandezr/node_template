import {
  BillingErrorCode,
  BillingTenantDirectoryDescribeCall,
  SummarizeUsageCall,
} from '@contracts/billing';
import {
  IdentityTenantDirectoryDescribeCall,
  ListTenantsCall,
  TenantKind,
  TenantLifecycle,
  type ListTenantsInput,
  type TenantListPage,
} from '@contracts/identity';
import { NotificationsTenantDirectoryDescribeCall } from '@contracts/notifications';
import { ReportsTenantDirectoryDescribeCall } from '@contracts/reports';
import { TasksTenantDirectoryDescribeCall } from '@contracts/tasks';
import {
  TenantPlacementStatus,
  TenantSagaDirection,
  TenantSagaStatus,
  type TenantDirectoryDescription,
  type TenantDirectoryRef,
  type TenantSagas,
} from '@contracts/platform';
import {
  SagasTenantDirectoryDescribeCall,
  SagasTenantSagasCall,
} from '@contracts/sagas';
import { CallHandler, type HandlerResult } from '@platform/internal-api';
import { InProcessInternalApi } from '@platform/internal-api/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { CallOutcome } from '@platform/primitives';
import { InternalCompanyPanels } from '../internal-company-panels.ts';

const TENANT = '0193f1c2-0000-7000-8000-00000000aaaa';
const DESCRIBES = [
  IdentityTenantDirectoryDescribeCall,
  BillingTenantDirectoryDescribeCall,
  NotificationsTenantDirectoryDescribeCall,
  ReportsTenantDirectoryDescribeCall,
  TasksTenantDirectoryDescribeCall,
  SagasTenantDirectoryDescribeCall,
];

/** A directory that holds the tenant on one shard. */
class PlacedDirectory extends CallHandler<
  typeof IdentityTenantDirectoryDescribeCall
> {
  override async handle(
    input: TenantDirectoryRef,
  ): Promise<HandlerResult<TenantDirectoryDescription>> {
    return {
      outcome: CallOutcome.success({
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
class StuckSagas extends CallHandler<typeof SagasTenantSagasCall> {
  override async handle(
    input: TenantDirectoryRef,
  ): Promise<HandlerResult<TenantSagas>> {
    return {
      outcome: CallOutcome.success({
        tenantId: input.tenantId,
        sagas: [
          {
            sagaId: '0193f1c2-0000-7000-8000-000000000001',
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
class OneTenant extends CallHandler<typeof ListTenantsCall> {
  override async handle(
    input: ListTenantsInput,
  ): Promise<HandlerResult<TenantListPage>> {
    return {
      outcome: CallOutcome.success({
        items: [
          {
            id: TENANT,
            slug: 'acme',
            name: 'Acme',
            region: 'eu',
            kind: TenantKind.Organization,
            status: TenantLifecycle.Active,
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
class NoSubscription extends CallHandler<typeof SummarizeUsageCall> {
  override async handle(): Promise<HandlerResult<never>> {
    return {
      outcome: CallOutcome.businessError(BillingErrorCode.SubscriptionNotFound),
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
      SagasTenantSagasCall,
      SummarizeUsageCall,
      ListTenantsCall,
    ],
  });
  return { api, panels: new InternalCompanyPanels(api.client, ids) };
};

describe('InternalCompanyPanels', () => {
  it('pages the companies with the tenants identity lists', async () => {
    const { api, panels } = setup();
    api.router.register(ListTenantsCall, new OneTenant());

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
    api.router.register(SagasTenantSagasCall, new StuckSagas());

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
    api.router.register(SummarizeUsageCall, new NoSubscription());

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
