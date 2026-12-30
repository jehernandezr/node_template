import {
  CustomerGuestMode,
  CustomerSignUpMode,
  TenantKind,
  TenantLifecycle,
  type TenantCount,
  type TenantListItem,
} from '@contracts/identity';
import { Pagination } from '@contracts/platform';
import {
  TenantCatalog,
  type TenantListing,
  type TenantListingFilter,
} from '../../ports/tenant-catalog.ts';
import { ListTenantsUseCase } from '../list-tenants.use-case.ts';

class FixedTenantCatalog extends TenantCatalog {
  override guestRetentions(): never {
    throw new Error('not used');
  }

  readonly filters: TenantListingFilter[] = [];

  constructor(
    private readonly tenants: readonly TenantListItem[],
    private readonly partial = false,
  ) {
    super();
  }

  override count(): Promise<TenantCount> {
    return Promise.resolve({
      tenants: this.tenants.length,
      partial: this.partial,
    });
  }

  override list(filter: TenantListingFilter): Promise<TenantListing> {
    this.filters.push(filter);
    return Promise.resolve({
      tenants: this.tenants.slice(0, filter.limit),
      partial: this.partial,
    });
  }
}

function tenant(slug: string): TenantListItem {
  return {
    id: `id-${slug}`,
    slug,
    name: slug,
    region: 'eu',
    kind: TenantKind.Organization,
    status: TenantLifecycle.Active,
    customerSignUp: CustomerSignUpMode.Closed,
    customerGuests: CustomerGuestMode.Closed,
    customerGuestRetentionDays: null,
    createdAt: '2026-12-01T00:00:00.000Z',
  };
}

describe('ListTenantsUseCase', () => {
  it('asks for one tenant more than the page and returns the last slug as the cursor when there are more', async () => {
    const catalog = new FixedTenantCatalog([
      tenant('acme'),
      tenant('beta'),
      tenant('gamma'),
    ]);

    const page = await new ListTenantsUseCase(catalog).execute({
      search: 'a',
      status: TenantLifecycle.Active,
      after: 'aaa',
      limit: 2,
    });

    expect(catalog.filters).toEqual([
      {
        search: 'a',
        status: TenantLifecycle.Active,
        afterSlug: 'aaa',
        limit: 3,
      },
    ]);
    expect(page.items.map((item) => item.slug)).toEqual(['acme', 'beta']);
    expect(page.nextCursor).toBe('beta');
    expect(page.partial).toBe(false);
  });

  it('ends the list without a cursor and passes on that a shard was missing', async () => {
    const catalog = new FixedTenantCatalog([tenant('acme')], true);

    const page = await new ListTenantsUseCase(catalog).execute({});

    expect(catalog.filters).toEqual([
      {
        search: null,
        status: null,
        afterSlug: null,
        limit: Pagination.defaultLimit + 1,
      },
    ]);
    expect(page).toEqual({
      items: [tenant('acme')],
      nextCursor: null,
      partial: true,
    });
  });

  it('counts the tenants and passes on that a shard was missing', async () => {
    const catalog = new FixedTenantCatalog(
      [tenant('acme'), tenant('beta')],
      true,
    );

    await expect(new ListTenantsUseCase(catalog).count()).resolves.toEqual({
      tenants: 2,
      partial: true,
    });
  });
});
