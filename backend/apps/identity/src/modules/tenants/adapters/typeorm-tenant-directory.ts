import { Injectable } from '@nestjs/common';
import { CatalogDataSource, EntityQueries } from '@platform/persistence';
import { TenantDirectory } from '../ports/tenant-directory.ts';
import { TenantLookupEntity } from './entities/tenant-lookup.entity.ts';

/** `TenantDirectory` over `tenant_lookup` in the catalog. */
@Injectable()
export class TypeOrmTenantDirectory extends TenantDirectory {
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  /**
   * The same tenant can repeat the reservation: the creation call is idempotent.
   */
  override async reserve(
    slug: string,
    tenantId: string,
    region: string,
  ): Promise<boolean> {
    const inserted = await this.catalog.write((manager) =>
      EntityQueries.insertIfAbsent(manager, TenantLookupEntity, {
        slug,
        tenantId,
        region,
      }),
    );
    if (inserted) {
      return true;
    }
    return (await this.slugOf(tenantId)) === slug;
  }

  override async release(slug: string, tenantId: string): Promise<void> {
    await this.catalog.write((manager) =>
      manager.delete(TenantLookupEntity, { slug, tenantId }),
    );
  }

  override isTaken(slug: string): Promise<boolean> {
    return this.catalog.read((manager) =>
      manager.existsBy(TenantLookupEntity, { slug }),
    );
  }

  override async slugOf(tenantId: string): Promise<string | null> {
    const row = await this.catalog.read((manager) =>
      manager.findOneBy(TenantLookupEntity, { tenantId }),
    );
    return row?.slug ?? null;
  }

  override async tenantOf(slug: string): Promise<string | null> {
    const row = await this.catalog.read((manager) =>
      manager.findOneBy(TenantLookupEntity, { slug }),
    );
    return row?.tenantId ?? null;
  }

  override async relocate(tenantId: string, region: string): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(TenantLookupEntity, { tenantId }, { region }),
    );
  }
}
