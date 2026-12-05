import { Injectable } from '@nestjs/common';
import { CatalogDataSource } from '@platform/persistence';
import { CatalogTableRepository } from '../../../../shared/persistence/catalog-table-repository.js';
import { TenantDirectory } from '../../domain/ports/tenant-directory.js';
import { TenantLookupEntity } from './entities/tenant-lookup.entity.js';

/** `TenantDirectory` over `tenant_lookup` in the catalog. */
@Injectable()
export class TypeOrmTenantDirectory
  extends CatalogTableRepository
  implements TenantDirectory
{
  constructor(catalog: CatalogDataSource) {
    super(catalog);
  }

  /**
   * The same tenant can repeat the reservation: the creation operation is idempotent.
   */
  async reserve(
    slug: string,
    tenantId: string,
    region: string,
  ): Promise<boolean> {
    const inserted: unknown[] = await this.write((manager) =>
      manager.query(
        'INSERT INTO "tenant_lookup" ("slug", "tenant_id", "region") VALUES ($1, $2, $3) ' +
          'ON CONFLICT DO NOTHING RETURNING "tenant_id"',
        [slug, tenantId, region],
      ),
    );
    if (inserted.length > 0) {
      return true;
    }
    return (await this.slugOf(tenantId)) === slug;
  }

  async release(slug: string, tenantId: string): Promise<void> {
    await this.write((manager) =>
      manager.delete(TenantLookupEntity, { slug, tenantId }),
    );
  }

  isTaken(slug: string): Promise<boolean> {
    return this.read((manager) =>
      manager.existsBy(TenantLookupEntity, { slug }),
    );
  }

  async slugOf(tenantId: string): Promise<string | undefined> {
    const row = await this.read((manager) =>
      manager.findOneBy(TenantLookupEntity, { tenantId }),
    );
    return row?.slug;
  }

  async relocate(tenantId: string, region: string): Promise<void> {
    await this.write((manager) =>
      manager.update(TenantLookupEntity, { tenantId }, { region }),
    );
  }
}
