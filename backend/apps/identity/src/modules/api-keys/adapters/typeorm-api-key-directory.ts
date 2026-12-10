import { Injectable } from '@nestjs/common';
import { CatalogDataSource, CatalogRepository } from '@platform/persistence';
import { ApiKeyDirectory } from '../ports/api-key-directory.ts';
import { ApiKeyLookupEntity } from './entities/api-key-lookup.entity.ts';

/** `ApiKeyDirectory` over `api_key_lookup` in the catalog. */
@Injectable()
export class TypeOrmApiKeyDirectory
  extends CatalogRepository
  implements ApiKeyDirectory
{
  constructor(catalog: CatalogDataSource) {
    super(catalog);
  }

  async register(
    prefix: string,
    tenantId: string,
    region: string,
  ): Promise<void> {
    await this.write((manager) =>
      manager.insert(ApiKeyLookupEntity, { prefix, tenantId, region }),
    );
  }

  async tenantOf(prefix: string): Promise<string | null> {
    const row = await this.read((manager) =>
      manager.findOneBy(ApiKeyLookupEntity, { prefix }),
    );
    return row?.tenantId ?? null;
  }

  async relocateTenant(tenantId: string, region: string): Promise<void> {
    await this.write((manager) =>
      manager.update(ApiKeyLookupEntity, { tenantId }, { region }),
    );
  }
}
