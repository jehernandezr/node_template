import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { Secret } from '@platform/config';
import { StaticAppConfig } from '../../../../__tests__/utils/index.ts';
import { IdentitySettings } from '../../../../identity.settings.ts';
import { AesGcmSecretBox } from '../aes-gcm-secret-box.ts';

const ids = new SequentialIdGenerator();

const DATA_KEY = 'spec'.repeat(8);
const ANA = ids.next().toString();
const BEA = ids.next().toString();

const box = () =>
  new AesGcmSecretBox(
    new IdentitySettings(
      new StaticAppConfig({ IDENTITY_DATA_KEY: new Secret(DATA_KEY) }),
    ),
  );

describe('AesGcmSecretBox', () => {
  it('opens a secret for the owner it was sealed for', () => {
    const plain = randomBytes(20);

    expect(box().open(box().seal(plain, ANA), ANA)).toEqual(plain);
  });

  it('refuses a sealed secret moved to another owner', () => {
    const sealed = box().seal(randomBytes(20), ANA);

    expect(() => box().open(sealed, BEA)).toThrow();
  });

  it('refuses a secret sealed without its owner, which would open for any owner', () => {
    const plain = randomBytes(20);
    const iv = randomBytes(12);
    const cipher = createCipheriv(
      'aes-256-gcm',
      createHash('sha256').update(DATA_KEY).digest(),
      iv,
    );
    const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
    const legacy = [iv, cipher.getAuthTag(), encrypted]
      .map((part) => part.toString('base64url'))
      .join('.');

    expect(() => box().open(legacy, BEA)).toThrow('Malformed sealed secret');
  });
});
