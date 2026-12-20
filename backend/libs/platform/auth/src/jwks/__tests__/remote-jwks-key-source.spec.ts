import { generateKeyPairSync } from 'node:crypto';
import { FixedClock } from '@platform/kernel/test-utils';
import { AuthErrorCode } from '../../errors/auth-error-code.enum.ts';
import { JwksUnavailableError } from '../../errors/jwks-unavailable.error.ts';
import { TestKeyPair } from '../../__tests__/utils/test-key-pair.ts';
import { JwkCodec } from '../jwk-codec.ts';
import { RemoteJwksKeySource } from '../remote-jwks-key-source.ts';
import { ScriptedJwksFetcher } from './utils/scripted-jwks-fetcher.ts';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

const startAt = (): FixedClock => new FixedClock();

describe('RemoteJwksKeySource', () => {
  const pair = TestKeyPair.generate('k1');
  const other = TestKeyPair.generate('k2');

  it('reads the keys with the decoder it is given', async () => {
    const rsa = {
      ...generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({
        format: 'jwk',
      }),
      kid: 'r1',
    };
    const source = new RemoteJwksKeySource(
      new ScriptedJwksFetcher({ keys: [rsa, pair.jwk()] }),
      startAt(),
      (jwk) => JwkCodec.publicKeyFromRsaJwk(jwk),
    );

    expect((await source.keyFor('r1'))?.asymmetricKeyType).toBe('rsa');
    await expect(source.keyFor('k1')).resolves.toBeNull();
  });

  describe('caching', () => {
    it('downloads once and returns the key on the first call', async () => {
      const fetcher = new ScriptedJwksFetcher({ keys: [pair.jwk()] });
      const source = new RemoteJwksKeySource(fetcher, startAt());

      const key = await source.keyFor('k1');

      expect(key?.export({ format: 'jwk' }).x).toBe(pair.jwk().x);
      expect(fetcher.fetchCount).toBe(1);
    });

    it('does not download again within five minutes', async () => {
      const fetcher = new ScriptedJwksFetcher({ keys: [pair.jwk()] });
      const clock = startAt();
      const source = new RemoteJwksKeySource(fetcher, clock);
      await source.keyFor('k1');

      clock.advance(4 * MINUTE);
      await source.keyFor('k1');

      expect(fetcher.fetchCount).toBe(1);
    });

    it('reloads after an unknown kid once thirty seconds have passed', async () => {
      const fetcher = new ScriptedJwksFetcher(
        { keys: [pair.jwk()] },
        { keys: [pair.jwk(), other.jwk()] },
      );
      const clock = startAt();
      const source = new RemoteJwksKeySource(fetcher, clock);
      await source.keyFor('k1');

      clock.advance(30 * SECOND);
      await source.keyFor('k2');

      expect(fetcher.fetchCount).toBe(2);
    });

    it('does not reload for a second unknown kid within thirty seconds', async () => {
      const fetcher = new ScriptedJwksFetcher({ keys: [pair.jwk()] });
      const clock = startAt();
      const source = new RemoteJwksKeySource(fetcher, clock);
      await source.keyFor('k1');
      clock.advance(30 * SECOND);
      await source.keyFor('unknown-1');

      clock.advance(29 * SECOND);
      const key = await source.keyFor('unknown-2');

      expect(key).toBeNull();
      expect(fetcher.fetchCount).toBe(2);
    });

    it('reloads after five minutes even when the kid is known', async () => {
      const fetcher = new ScriptedJwksFetcher(
        { keys: [pair.jwk()] },
        { keys: [pair.jwk()] },
      );
      const clock = startAt();
      const source = new RemoteJwksKeySource(fetcher, clock);
      await source.keyFor('k1');

      clock.advance(5 * MINUTE);
      await source.keyFor('k1');

      expect(fetcher.fetchCount).toBe(2);
    });

    it('shares one download between concurrent calls', async () => {
      const fetcher = new ScriptedJwksFetcher({ keys: [pair.jwk()] });
      const source = new RemoteJwksKeySource(fetcher, startAt());
      fetcher.hold();

      const pending = Promise.all(
        Array.from({ length: 10 }, () => source.keyFor('k1')),
      );
      fetcher.release();
      const keys = await pending;

      expect(keys.every((key) => key !== null)).toBe(true);
      expect(fetcher.fetchCount).toBe(1);
    });
  });

  describe('rotation and failures', () => {
    it('stops serving a rotated-out key after the next download', async () => {
      const fetcher = new ScriptedJwksFetcher(
        { keys: [pair.jwk()] },
        { keys: [other.jwk()] },
      );
      const clock = startAt();
      const source = new RemoteJwksKeySource(fetcher, clock);
      await source.keyFor('k1');

      clock.advance(5 * MINUTE);
      const rotated = await source.keyFor('k1');

      expect(rotated).toBeNull();
    });

    it('keeps serving a known key when a reload fails', async () => {
      const fetcher = new ScriptedJwksFetcher(
        { keys: [pair.jwk()] },
        new JwksUnavailableError('down'),
      );
      const clock = startAt();
      const source = new RemoteJwksKeySource(fetcher, clock);
      await source.keyFor('k1');

      clock.advance(5 * MINUTE);

      await expect(source.keyFor('k1')).resolves.not.toBeNull();
    });

    it('throws JWKS_UNAVAILABLE without a cache and skips retries for thirty seconds', async () => {
      const fetcher = new ScriptedJwksFetcher(new JwksUnavailableError('down'));
      const source = new RemoteJwksKeySource(fetcher, startAt());
      await expect(source.keyFor('k1')).rejects.toMatchObject({
        code: AuthErrorCode.JwksUnavailable,
      });

      await expect(source.keyFor('k1')).rejects.toMatchObject({
        code: AuthErrorCode.JwksUnavailable,
      });

      expect(fetcher.fetchCount).toBe(1);
    });

    it('tries again after thirty seconds without a cache', async () => {
      const fetcher = new ScriptedJwksFetcher(
        new JwksUnavailableError('down'),
        { keys: [pair.jwk()] },
      );
      const clock = startAt();
      const source = new RemoteJwksKeySource(fetcher, clock);
      await expect(source.keyFor('k1')).rejects.toThrow();

      clock.advance(30 * SECOND);

      await expect(source.keyFor('k1')).resolves.not.toBeNull();
      expect(fetcher.fetchCount).toBe(2);
    });

    it('skips malformed keys and keeps the valid ones', async () => {
      const fetcher = new ScriptedJwksFetcher({
        keys: [
          { kty: 'EC', crv: 'P-256', kid: 'broken', x: 'short', y: 'short' },
          { kty: 'EC', crv: 'P-256', x: 'A'.repeat(43), y: 'A'.repeat(43) },
          pair.jwk(),
        ],
      });
      const source = new RemoteJwksKeySource(fetcher, startAt());

      await expect(source.keyFor('broken')).resolves.toBeNull();
      await expect(source.keyFor('k1')).resolves.not.toBeNull();
    });

    it('throws JWKS_UNAVAILABLE when the body has no keys array', async () => {
      const fetcher = new ScriptedJwksFetcher({ jwks: [] });
      const source = new RemoteJwksKeySource(fetcher, startAt());

      await expect(source.keyFor('k1')).rejects.toMatchObject({
        code: AuthErrorCode.JwksUnavailable,
      });
    });
  });
});
