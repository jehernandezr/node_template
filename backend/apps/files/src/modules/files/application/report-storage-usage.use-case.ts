import { Injectable } from '@nestjs/common';
import { UsageMetric } from '@contracts/billing';
import { UsageRecorder } from '@platform/metering';
import { FilesDefaults } from '../../../shared/constants/files-defaults.constants.ts';
import { FileMaintenance } from '../ports/file-maintenance.ts';

/**
 * Reports to billing the `storage_gb` the ready files of each tenant take, rounded up. Billing keeps the highest value
 * of the period, so one report per tenant and run is enough; a tenant without ready files reports nothing.
 */
@Injectable()
export class ReportStorageUsageUseCase {
  constructor(
    private readonly maintenance: FileMaintenance,
    private readonly usage: UsageRecorder,
  ) {}

  /**
   * Reports the storage of every tenant with ready files.
   * @returns How many tenants were reported.
   */
  async execute(): Promise<number> {
    const totals = await this.maintenance.readyBytesByTenant();
    for (const [tenantId, bytes] of totals) {
      await this.usage.record(
        tenantId,
        UsageMetric.StorageGb,
        Math.ceil(bytes / FilesDefaults.bytesPerStorageGb),
      );
    }
    return totals.size;
  }
}
