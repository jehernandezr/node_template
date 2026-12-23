import { randomBytes } from 'node:crypto';
import { BlindIndex } from '../blind-index.ts';
import { KeysErrorCode } from '../errors/keys-error-code.enum.ts';
import { LocalKeyManagement } from '../local-key-management.ts';

describe('BlindIndex', () => {
  const context = { purpose: 'blind-index' };

  it('gives one index to a value however it is written, per field and tenant', () => {
    const index = BlindIndex.fromKey(randomBytes(32));

    const email = index.of('ana@x.co', 'email', 'tenant-a');

    expect(email).toMatch(/^[\w-]{22}$/);
    expect(index.of('  ANA@X.CO ', 'email', 'tenant-a')).toBe(email);
    expect(index.of('ana@x.co', 'email', 'tenant-b')).not.toBe(email);
    expect(index.of('ana@x.co', 'recovery-email', 'tenant-a')).not.toBe(email);
    expect(index.of('ana@x.com', 'email', 'tenant-a')).not.toBe(email);
    expect(
      BlindIndex.fromKey(randomBytes(32)).of('ana@x.co', 'email', 'tenant-a'),
    ).not.toBe(email);
  });

  it('opens the same index from the wrapped key in config', async () => {
    const keys = new LocalKeyManagement(randomBytes(32).toString('base64'));
    const wrapped = await BlindIndex.newWrappedKey(keys, context);

    const first = await BlindIndex.open(keys, wrapped, context);
    const second = await BlindIndex.open(keys, wrapped, context);

    expect(second.of('Ana  María', 'name', 'tenant-a')).toBe(
      first.of('ana maría', 'name', 'tenant-a'),
    );
    await expect(
      BlindIndex.open(keys, wrapped, { purpose: 'other' }),
    ).rejects.toMatchObject({ code: KeysErrorCode.UnreadableSealedValue });
  });

  it('refuses a short key', () => {
    expect(() => BlindIndex.fromKey(randomBytes(16))).toThrow(
      'at least 32 bytes',
    );
  });
});
