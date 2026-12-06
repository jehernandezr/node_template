import type { SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { ConfigErrorCode } from '@platform/config';
import { SecretsManagerSecretSource } from '../secrets-manager-secret-source.ts';

const SECRET_ID = 'arn:aws:secretsmanager:us-east-1:000000000000:secret:app';

/** Secrets Manager client that answers every batch with no values. */
class EmptySecretsManagerClient {
  /** @returns An empty batch answer. */
  async send(): Promise<{ SecretValues: [] }> {
    return { SecretValues: [] };
  }
}

describe('SecretsManagerSecretSource', () => {
  it('refuses a missing secret with a coded configuration error that names the variable', async () => {
    const source = new SecretsManagerSecretSource(
      new EmptySecretsManagerClient() as unknown as SecretsManagerClient,
    );

    await expect(
      source.read([{ variable: 'IDENTITY_DATA_KEY', secretId: SECRET_ID }]),
    ).rejects.toMatchObject({
      code: ConfigErrorCode.Invalid,
      issues: [expect.objectContaining({ path: 'IDENTITY_DATA_KEY' })],
    });
  });
});
