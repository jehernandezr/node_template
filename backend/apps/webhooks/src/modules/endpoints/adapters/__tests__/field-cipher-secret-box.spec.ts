import { ConfigValidationError, Secret } from '@platform/config';
import { FixedClock } from '@platform/kernel/test-utils';
import { FieldCipher, KeysErrorCode, LocalKeyManagement } from '@platform/keys';
import { StaticAppConfig } from '../../../../__tests__/utils/index.ts';
import { WebhooksSettings } from '../../../../webhooks.settings.ts';
import { FieldCipherSecretBox } from '../field-cipher-secret-box.ts';
import { KeyManagementSelector } from '../key-management-selector.ts';

const settings = (values: Record<string, unknown>) =>
  new WebhooksSettings(new StaticAppConfig(values));

const box = (rootKey: string) =>
  new FieldCipherSecretBox(
    new FieldCipher(
      new KeyManagementSelector(
        settings({ KEYS_LOCAL_ROOT_KEY: new Secret(rootKey) }),
        undefined,
      ).select(),
      new FixedClock(),
    ),
  );

describe('FieldCipherSecretBox', () => {
  const rootKey = 'k'.repeat(40);
  const plain = 'whsec_' + Buffer.from('plain secret').toString('base64');
  const owner = { tenantId: 'tenant-a', endpointId: 'endpoint-a' };
  const unreadable = expect.objectContaining({
    code: KeysErrorCode.UnreadableSealedValue,
  });

  it('opens what it sealed for the same tenant and endpoint', async () => {
    const sealed = await box(rootKey).seal(plain, owner);

    expect(sealed).toMatch(/^k1\./);
    expect(sealed).not.toContain(plain);
    await expect(box(rootKey).open(sealed, owner)).resolves.toBe(plain);
  });

  it('does not open for another endpoint, another tenant or another root key', async () => {
    const sealed = await box(rootKey).seal(plain, owner);

    await expect(
      box(rootKey).open(sealed, { ...owner, endpointId: 'endpoint-b' }),
    ).rejects.toEqual(unreadable);
    await expect(
      box(rootKey).open(sealed, { ...owner, tenantId: 'tenant-b' }),
    ).rejects.toEqual(unreadable);
    await expect(box('x'.repeat(40)).open(sealed, owner)).rejects.toEqual(
      unreadable,
    );
  });
});

describe('KeyManagementSelector', () => {
  it('picks the local root key without a KMS key', () => {
    expect(
      new KeyManagementSelector(
        settings({ KEYS_LOCAL_ROOT_KEY: new Secret('k'.repeat(40)) }),
        undefined,
      ).select(),
    ).toBeInstanceOf(LocalKeyManagement);
  });

  it('refuses a KMS key without the AWS adapter', () => {
    expect(() =>
      new KeyManagementSelector(
        settings({
          KEYS_DATA_KEY_ARN: 'arn:aws:kms:us-east-1:000000000000:key/k',
        }),
        undefined,
      ).select(),
    ).toThrow(ConfigValidationError);
  });
});
