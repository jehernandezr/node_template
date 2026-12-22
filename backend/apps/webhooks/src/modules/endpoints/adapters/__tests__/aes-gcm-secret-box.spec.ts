import { Secret } from '@platform/config';
import { StaticAppConfig } from '../../../../__tests__/utils/index.ts';
import { WebhooksSettings } from '../../../../webhooks.settings.ts';
import { AesGcmSecretBox } from '../aes-gcm-secret-box.ts';

const box = (key: string) =>
  new AesGcmSecretBox(
    new WebhooksSettings(
      new StaticAppConfig({ WEBHOOKS_DATA_KEY: new Secret(key) }),
    ),
  );

describe('AesGcmSecretBox', () => {
  const key = 'k'.repeat(40);
  const plain = 'whsec_' + Buffer.from('plain secret').toString('base64');

  it('opens what it sealed for the same endpoint', () => {
    const sealed = box(key).seal(plain, 'endpoint-a');

    expect(sealed).toMatch(/^v1\./);
    expect(sealed).not.toContain(plain);
    expect(box(key).open(sealed, 'endpoint-a')).toBe(plain);
  });

  it('does not open for another endpoint or another key', () => {
    const sealed = box(key).seal(plain, 'endpoint-a');

    expect(() => box(key).open(sealed, 'endpoint-b')).toThrow();
    expect(() => box('x'.repeat(40)).open(sealed, 'endpoint-a')).toThrow();
    expect(() => box(key).open('v2.a.b.c', 'endpoint-a')).toThrow(/Malformed/);
  });
});
