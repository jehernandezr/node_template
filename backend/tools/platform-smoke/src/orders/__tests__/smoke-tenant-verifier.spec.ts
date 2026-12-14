import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { TenantStatus } from '@platform/sharding';
import { InMemoryDirectoryStore } from '@platform/sharding/test-utils';
import { SmokeTenantVerifier } from '../smoke-tenant-verifier.ts';

const ids = new SequentialIdGenerator();

const TENANT = ids.next().toString();

function verifierWith(known: readonly string[]): SmokeTenantVerifier {
  const directory = new InMemoryDirectoryStore();
  for (const tenantId of known) {
    directory.setPlacement({
      tenantId,
      region: 'eu',
      shardGroup: ['shard'],
      status: TenantStatus.Active,
      version: 1,
      dedicated: false,
    });
  }
  return new SmokeTenantVerifier(directory);
}

describe('SmokeTenantVerifier', () => {
  it('accepts a tenant the directory places', async () => {
    await expect(verifierWith([TENANT]).verify(TENANT)).resolves.toBe(true);
  });

  it('rejects a tenant the directory does not know', async () => {
    await expect(verifierWith([]).verify(TENANT)).resolves.toBe(false);
  });

  it('rejects an envelope without tenant', async () => {
    await expect(verifierWith([TENANT]).verify(undefined)).resolves.toBe(false);
  });
});
