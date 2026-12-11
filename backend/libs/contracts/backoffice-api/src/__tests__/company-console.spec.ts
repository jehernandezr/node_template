import {
  TenantPlacementStatus,
  TenantSagaDirection,
  TenantSagaStatus,
} from '@contracts/platform';
import {
  BackofficeApiTenantDirectoryCalls,
  BackofficeApiTenantDirectoryDescribeCall,
  BackofficeApiTenantMoveCalls,
  BackofficeApiTenantSagasCall,
  backofficeApiContract,
} from '../contract.ts';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';
import { GetCompanyConsoleRoute } from '../http/company.routes.ts';
import {
  CompanyConsoleSchema,
  GetCompanyConsoleRequestSchema,
} from '../schemas/company-console.schema.ts';

const TENANT = '0193f1c2-0000-7000-8000-00000000aaaa';

describe('company console contract', () => {
  it('declares every BackofficeApiRoute value exactly once', () => {
    expect(
      Object.values(backofficeApiContract.routes)
        .map((route) => route.id)
        .sort(),
    ).toEqual(Object.values(BackofficeApiRoute).sort());
  });

  it('reads the console of the company in the path with any platform role', () => {
    expect(GetCompanyConsoleRoute.path).toBe('/v1/companies/{tenantId}');
    expect(GetCompanyConsoleRoute.access.platformRoles).toHaveLength(4);
  });

  it('registers the tenant calls every service answers', () => {
    expect(
      [
        ...Object.values(BackofficeApiTenantMoveCalls),
        ...Object.values(BackofficeApiTenantDirectoryCalls),
        BackofficeApiTenantDirectoryDescribeCall,
        BackofficeApiTenantSagasCall,
      ].every((call) => call.id.startsWith('backoffice-api.')),
    ).toBe(true);
  });

  it('rejects a company that is not an id', () => {
    expect(
      GetCompanyConsoleRequestSchema.safeParse({ tenantId: 'acme' }).success,
    ).toBe(false);
  });

  it('accepts a console with hidden and unavailable panels', () => {
    const console = {
      tenantId: TENANT,
      placements: [
        {
          service: 'identity',
          available: true,
          placement: {
            region: 'eu',
            status: TenantPlacementStatus.Active,
            dedicated: false,
            version: 2,
            shards: [{ logicalShard: 'shard_0', instance: null }],
          },
        },
        { service: 'tasks', available: false, placement: null },
      ],
      sagas: [
        {
          service: 'identity',
          available: true,
          sagas: [
            {
              sagaId: '0193f1c2-0000-7000-8000-000000000001',
              type: 'tenant.move',
              status: TenantSagaStatus.CompensationFailed,
              direction: TenantSagaDirection.Compensate,
              currentStep: 3,
              attempts: 5,
              lastErrorCode: 'PLATFORM.SHARDING.UNKNOWN_SHARD',
              startedAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:10:00.000Z',
            },
          ],
        },
      ],
      billing: null,
    };

    expect(CompanyConsoleSchema.parse(console)).toEqual(console);
  });
});
