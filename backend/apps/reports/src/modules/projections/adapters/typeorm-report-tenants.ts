import { Injectable } from '@nestjs/common';
import { ShardDirectoryEntity } from '@platform/adapters-postgres';
import { CatalogDataSource } from '@platform/persistence';
import { TenantStatus } from '@platform/sharding';
import { ReportTenants } from '../ports/report-tenants.ts';

/** The active tenants in the shard directory of the service catalog. */
@Injectable()
export class TypeOrmReportTenants extends ReportTenants {
  constructor(private readonly catalog: CatalogDataSource) {
    super();
  }

  override async active(): Promise<readonly string[]> {
    const dataSource = await this.catalog.get();
    const rows = await dataSource.manager.find(ShardDirectoryEntity, {
      select: { tenantId: true },
      where: { status: TenantStatus.Active },
      order: { tenantId: 'ASC' },
    });
    return rows.map((row) => row.tenantId);
  }
}
