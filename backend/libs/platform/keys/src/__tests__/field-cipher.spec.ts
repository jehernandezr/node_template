import { randomBytes } from 'node:crypto';
import { FixedClock } from '@platform/kernel/test-utils';
import { KeysErrorCode } from '../errors/keys-error-code.enum.ts';
import { FieldCipher } from '../field-cipher.ts';
import { LocalKeyManagement } from '../local-key-management.ts';
import { CountingKeyManagement } from './utils/doubles/counting-key-management.ts';

describe('FieldCipher', () => {
  const tenantA = { tenant: 'tenant-a', purpose: 'identity-number' };
  const tenantB = { tenant: 'tenant-b', purpose: 'identity-number' };
  const unreadable = expect.objectContaining({
    code: KeysErrorCode.UnreadableSealedValue,
  });

  const setup = () => {
    const clock = new FixedClock();
    const keys = new CountingKeyManagement(
      new LocalKeyManagement(randomBytes(32).toString('base64')),
    );
    return { clock, keys, cipher: new FieldCipher(keys, clock) };
  };

  it('opens what it sealed under the same context, with the pairs in any order', async () => {
    const { cipher } = setup();

    const sealed = await cipher.seal('1.234.567.890', tenantA);

    expect(sealed).toMatch(/^k1\.[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(sealed).not.toContain('1.234.567.890');
    await expect(
      cipher.open(sealed, { purpose: 'identity-number', tenant: 'tenant-a' }),
    ).resolves.toBe('1.234.567.890');
  });

  it('gives a different sealed value each time', async () => {
    const { cipher } = setup();

    expect(await cipher.seal('same', tenantA)).not.toBe(
      await cipher.seal('same', tenantA),
    );
  });

  it('does not open a value under another context, even with the other key cached', async () => {
    const { cipher } = setup();
    const sealed = await cipher.seal('secret-of-a', tenantA);
    await cipher.open(await cipher.seal('of-b', tenantB), tenantB);

    await expect(cipher.open(sealed, tenantB)).rejects.toEqual(unreadable);
  });

  it('does not open an altered or malformed value', async () => {
    const { cipher } = setup();
    const [version, wrapped, iv, body] = (
      await cipher.seal('value', tenantA)
    ).split('.');
    const flipped = Buffer.from(body, 'base64url');
    flipped[0] ^= 1;

    for (const sealed of [
      [version, wrapped, iv, flipped.toString('base64url')].join('.'),
      [version, Buffer.alloc(60).toString('base64url'), iv, body].join('.'),
      ['k0', wrapped, iv, body].join('.'),
      [version, wrapped, iv].join('.'),
      [version, wrapped, iv, body, body].join('.'),
    ]) {
      await expect(cipher.open(sealed, tenantA)).rejects.toEqual(unreadable);
    }
  });

  it('reuses a data key and an unwrapped key for REUSE_MS', async () => {
    const { clock, keys, cipher } = setup();

    const first = await cipher.seal('one', tenantA);
    await cipher.seal('two', tenantA);
    await cipher.open(first, tenantA);
    await cipher.open(first, tenantA);

    expect([keys.generated, keys.unwrapped]).toEqual([1, 1]);

    clock.advance(FieldCipher.REUSE_MS);
    await cipher.seal('three', tenantA);
    await cipher.open(first, tenantA);

    expect([keys.generated, keys.unwrapped]).toEqual([2, 2]);
  });

  it('asks once for a key that concurrent calls need', async () => {
    const { keys, cipher } = setup();

    await Promise.all([cipher.seal('a', tenantA), cipher.seal('b', tenantA)]);

    expect(keys.generated).toBe(1);
  });

  it('keeps at most MAX_CACHED keys', async () => {
    const { keys, cipher } = setup();

    for (let tenant = 0; tenant <= FieldCipher.MAX_CACHED; tenant += 1) {
      await cipher.seal('v', { tenant: `t${tenant}` });
    }
    await cipher.seal('v', { tenant: `t${FieldCipher.MAX_CACHED}` });
    await cipher.seal('v', { tenant: 't0' });

    expect(keys.generated).toBe(FieldCipher.MAX_CACHED + 2);
  });
});
