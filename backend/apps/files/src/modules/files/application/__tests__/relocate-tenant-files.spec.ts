import type { TenantMoveRef } from '@contracts/platform';
import {
  InMemoryFileStorage,
  InMemoryRegionFileCopier,
  ServedLinks,
} from '@platform/files';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { ServiceRegions } from '@platform/service';
import { RelocateTenantFilesUseCase } from '../relocate-tenant-files.use-case.ts';

const ids = new SequentialIdGenerator();
const tenant = ids.next().toString();
const neighbour = ids.next().toString();
const bytes = new TextEncoder().encode('%PDF-1.7 statement');

/** The files service of the `us` region, with the bucket of `co` next to its own. */
class TwoRegions {
  private readonly clock = new FixedClock();
  private readonly links = new ServedLinks(
    's'.repeat(32),
    'http://files.local',
    this.clock,
  );
  readonly us = new InMemoryFileStorage(this.links, this.clock);
  readonly co = new InMemoryFileStorage(this.links, this.clock);
  readonly relocation: RelocateTenantFilesUseCase;

  constructor(serviceRegion: string | null = 'us') {
    this.relocation = new RelocateTenantFilesUseCase(
      new InMemoryRegionFileCopier(
        'us',
        new Map([
          ['us', this.us],
          ['co', this.co],
        ]),
      ),
      new ServiceRegions({
        REGIONS: [],
        ...(serviceRegion === null ? {} : { SERVICE_REGION: serviceRegion }),
      }),
    );
  }

  /**
   * Stores a file of each tenant in this region.
   * @returns The same regions.
   */
  async withFiles(): Promise<this> {
    await this.us.put(`${tenant}/a`, bytes, 'application/pdf');
    await this.us.put(`${tenant}/b`, bytes, 'application/pdf');
    await this.us.put(`${neighbour}/c`, bytes, 'application/pdf');
    return this;
  }
}

describe('RelocateTenantFilesUseCase', () => {
  const move = (targetRegion: string): TenantMoveRef => ({
    moveId: ids.next().toString(),
    tenantId: tenant,
    targetGroup: 'main',
    targetRegion,
  });

  it('copies the bytes of a tenant that changes region, and only its own', async () => {
    const regions = await new TwoRegions().withFiles();

    const copied = await regions.relocation.copy(move('co'));

    expect(copied).toBe(2);
    expect(regions.co.keys('')).toEqual([`${tenant}/a`, `${tenant}/b`]);
    expect(regions.us.keys(`${tenant}/`)).toHaveLength(2);
  });

  it('leaves the bytes alone when the move stays in the region or the deployment has none', async () => {
    const regions = await new TwoRegions().withFiles();
    const regionless = await new TwoRegions(null).withFiles();

    const counts = [
      await regions.relocation.copy(move('us')),
      await regions.relocation.discardSource(move('us')),
      await regionless.relocation.copy(move('co')),
    ];

    expect(counts).toEqual([0, 0, 0]);
    expect(regions.us.keys('')).toHaveLength(3);
    expect(regionless.co.keys('')).toEqual([]);
  });

  it('drops the copy when the move aborts and the source when it cleans up', async () => {
    const aborted = await new TwoRegions().withFiles();
    const done = await new TwoRegions().withFiles();
    const abortedMove = move('co');
    const doneMove = move('co');
    await aborted.relocation.copy(abortedMove);
    await done.relocation.copy(doneMove);

    await aborted.relocation.discardCopy(abortedMove);
    await done.relocation.discardSource(doneMove);

    expect(aborted.co.keys('')).toEqual([]);
    expect(aborted.us.keys('')).toHaveLength(3);
    expect(done.us.keys('')).toEqual([`${neighbour}/c`]);
    expect(done.co.keys('')).toHaveLength(2);
  });

  it('deletes the bytes of an erased tenant in this region, and only its own', async () => {
    const regions = await new TwoRegions().withFiles();

    const deleted = await regions.relocation.discardTenant(tenant);

    expect(deleted).toBe(2);
    expect(regions.us.keys('')).toEqual([`${neighbour}/c`]);
  });
});
