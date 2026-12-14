import { SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { ConfigErrorCode } from '@platform/config';
import { SecretsManagerSecretSource } from '../secrets-manager-secret-source.ts';

const SECRET_ID = 'arn:aws:secretsmanager:us-east-1:000000000000:secret:app';

/** Secrets Manager client that answers every batch with no values. */
class EmptySecretsManagerClient extends SecretsManagerClient {
  constructor() {
    super({
      region: 'us-east-1',
      credentials: { accessKeyId: 'AKIDFAKE', secretAccessKey: 'fake-secret' },
    });
  }

  override send = (async () => ({
    SecretValues: [],
  })) as SecretsManagerClient['send'];
}

describe('SecretsManagerSecretSource', () => {
  it('refuses a missing secret with a coded configuration error that names the variable', async () => {
    const source = new SecretsManagerSecretSource(
      new EmptySecretsManagerClient(),
    );

    await expect(
      source.read([{ variable: 'IDENTITY_DATA_KEY', secretId: SECRET_ID }]),
    ).rejects.toMatchObject({
      code: ConfigErrorCode.Invalid,
      issues: [expect.objectContaining({ path: 'IDENTITY_DATA_KEY' })],
    });
  });
});
