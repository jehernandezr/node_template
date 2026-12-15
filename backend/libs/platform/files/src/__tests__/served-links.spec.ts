import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { ServedLinkPurpose } from '../served-link-purpose.enum.ts';
import { ServedLinks } from '../served-links.ts';

describe('ServedLinks', () => {
  const secret = 'k'.repeat(32);

  function tokenOf(url: string): string {
    return new URL(url).searchParams.get('token') ?? '';
  }

  it('signs an upload link that verifies back to its claims', () => {
    const clock = new FixedClock();
    const links = new ServedLinks(secret, 'https://api.example.test', clock);
    const claims = {
      purpose: ServedLinkPurpose.Upload,
      key: 't1/a',
      expiresAtMs: clock.now().getTime() + DurationMs.Minute,
      contentType: 'image/png',
      size: 10,
    };

    const link = links.sign(claims);

    expect(
      link.url.startsWith('https://api.example.test/v1/files/links?token='),
    ).toBe(true);
    expect(link.method).toBe('PUT');
    expect(link.headers).toEqual({ 'content-type': 'image/png' });
    expect(link.expiresAt).toEqual(new Date(claims.expiresAtMs));
    expect(links.verify(tokenOf(link.url))).toEqual(claims);
  });

  it('rejects an expired, tampered or foreign token', () => {
    const clock = new FixedClock();
    const links = new ServedLinks(secret, 'https://api.example.test', clock);
    const link = links.sign({
      purpose: ServedLinkPurpose.Download,
      key: 't1/a',
      expiresAtMs: clock.now().getTime() + DurationMs.Minute,
    });
    const token = tokenOf(link.url);
    const [payload, mac] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({
        purpose: ServedLinkPurpose.Download,
        key: 't2/a',
        expiresAtMs: clock.now().getTime() + DurationMs.Minute,
      }),
    ).toString('base64url');
    const other = new ServedLinks(
      'o'.repeat(32),
      'https://api.example.test',
      clock,
    );

    expect(links.verify(`${forged}.${mac}`)).toBeNull();
    expect(links.verify(`${payload}.x`)).toBeNull();
    expect(links.verify(`${payload}`)).toBeNull();
    expect(links.verify(`${token}.extra`)).toBeNull();
    expect(other.verify(token)).toBeNull();
    clock.advance(DurationMs.Minute);
    expect(links.verify(token)).toBeNull();
  });

  it('refuses a short secret', () => {
    expect(
      () =>
        new ServedLinks('short', 'https://api.example.test', new FixedClock()),
    ).toThrow('at least 32 characters');
  });
});
