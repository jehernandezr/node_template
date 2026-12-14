import { Injectable } from '@nestjs/common';
import { CatalogDataSource } from '@platform/persistence';
import { ApiKeyDirectory } from '../ports/api-key-directory.ts';
import { ApiKeyLookupEntity } from './entities/api-key-lookup.entity.ts';

/** `ApiKeyDirectory` over `api_key_lookup` in the catalog. */
@Injectable()
export class TypeOrmApiKeyDirectory extends ApiKeyDirectory {
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  override async register(
    prefix: string,
    tenantId: string,
    region: string,
  ): Promise<void> {
    await this.catalog.write((manager) =>
      manager.insert(ApiKeyLookupEntity, { prefix, tenantId, region }),
    );
  }

  override async tenantOf(prefix: string): Promise<string | null> {
    const row = await this.catalog.read((manager) =>
      manager.findOneBy(ApiKeyLookupEntity, { prefix }),
    );
    return row?.tenantId ?? null;
  }

  override async relocateTenant(
    tenantId: string,
    region: string,
  ): Promise<void> {
    await this.catalog.write((manager) =>
      manager.update(ApiKeyLookupEntity, { tenantId }, { region }),
    );
  }
}
