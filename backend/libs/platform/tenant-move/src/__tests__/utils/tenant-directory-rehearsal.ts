import type { TenantDirectoryRpcs } from '@contracts/platform';
import type { IdGenerator } from '@platform/kernel';
import type { RpcOutcome } from '@platform/primitives';
import {
  ProvisionedService,
  type InternalRpcsClient,
  type ServiceTestServers,
} from '@platform/service/test-utils';

/** A tenant row in the catalog shard directory. */
export interface DirectoryRow {
  readonly region: string;
  readonly shard_group: readonly string[];
  readonly status: string;
}

/** What a rehearsal leaves: two identical sign-ups, the resulting row and two identical removals. */
export interface TenantDirectoryReport {
  readonly tenantId: string;
  readonly placements: readonly RpcOutcome<unknown>[];
  readonly placedRows: readonly DirectoryRow[];
  readonly removals: readonly RpcOutcome<unknown>[];
  readonly rowsAfterRemoval: readonly DirectoryRow[];
  /** What the sign-up of a group the service does not have returns. */
  readonly unknownGroup: RpcOutcome<unknown>;
}

/**
 * Calls the tenant directory RPCs of a running service, as the sign-up saga does: places a new
 * tenant twice in the second group and removes it twice, like a repeated compensation.
 */
export class TenantDirectoryRehearsal {
  /**
   * @param calls The tenant directory RPCs of the service.
   * @param internal Signed client for the service's internal API.
   * @param servers The databases of the service.
   * @param ids The id generator of the running service, so the rehearsal tenants never repeat a tenant the tests
   *   already placed.
   */
  constructor(
    private readonly calls: TenantDirectoryRpcs,
    private readonly internal: InternalRpcsClient,
    private readonly servers: ServiceTestServers,
    private readonly ids: IdGenerator,
  ) {}

  /** The service logical shard in the rehearsal group. */
  expectedShard(): string {
    return this.servers.shards()[1].database;
  }

  async rehearse(): Promise<TenantDirectoryReport> {
    const tenantId = this.ids.next().toString();
    const entry = {
      tenantId,
      region: ProvisionedService.REGION,
      groups: [ProvisionedService.GROUPS[1]],
      dedicated: false,
    };
    const place = this.calls.tenantDirectoryPlace;
    const remove = this.calls.tenantDirectoryRemove;
    const placements = [
      await this.internal.invoke(place, entry, tenantId),
      await this.internal.invoke(place, entry, tenantId),
    ];
    const placedRows = await this.rowsOf(tenantId);
    const removals = [
      await this.internal.invoke(remove, { tenantId }, tenantId),
      await this.internal.invoke(remove, { tenantId }, tenantId),
    ];
    const unknownGroup = await this.internal.invoke(place, {
      ...entry,
      tenantId: this.ids.next().toString(),
      groups: ['group-9'],
    });
    return {
      tenantId,
      placements,
      placedRows,
      removals,
      rowsAfterRemoval: await this.rowsOf(tenantId),
      unknownGroup,
    };
  }

  private rowsOf(tenantId: string): Promise<readonly DirectoryRow[]> {
    return this.servers
      .catalog()
      .rows<DirectoryRow>(
        `SELECT region, shard_group, status FROM shard_directory WHERE tenant_id = '${tenantId}'`,
      );
  }
}
