import { CreateKeyCommand, KMSClient } from '@aws-sdk/client-kms';
import { FieldCipher, KeysErrorCode, SignedTokenReader } from '@platform/keys';
import { ContainerRuntime, FixedClock } from '@platform/kernel/test-utils';
import { LocalStackContainer } from '../../__tests__/utils/servers/localstack-container.ts';
import { KmsKeyManagement } from '../kms-key-management.ts';
import { KmsTokenSigner } from '../kms-token-signer.ts';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('KMS keys over LocalStack', () => {
  jest.setTimeout(180_000);
  const container = new LocalStackContainer();
  const clock = new FixedClock();
  let client: KMSClient;
  let dataKeyId: string;
  let signingKeyId: string;

  beforeAll(async () => {
    await container.start('kms');
    const settings = container.settings();
    client = new KMSClient({
      region: settings.AWS_REGION,
      endpoint: settings.AWS_ENDPOINT_URL,
    });
    const created = await Promise.all([
      client.send(new CreateKeyCommand({})),
      client.send(
        new CreateKeyCommand({
          KeySpec: 'ECC_NIST_P256',
          KeyUsage: 'SIGN_VERIFY',
        }),
      ),
    ]);
    [dataKeyId, signingKeyId] = created.map(
      (output) => output.KeyMetadata?.KeyId ?? '',
    );
  });

  afterAll(async () => {
    client.destroy();
    await container.stop();
  });

  it('seals and opens fields with data keys of the KMS key, bound to the tenant', async () => {
    const cipher = new FieldCipher(
      new KmsKeyManagement(client, dataKeyId),
      clock,
    );
    const tenantA = { tenant: 'tenant-a', purpose: 'identity-number' };

    const sealed = await cipher.seal('1.234.567.890', tenantA);

    await expect(
      new FieldCipher(new KmsKeyManagement(client, dataKeyId), clock).open(
        sealed,
        tenantA,
      ),
    ).resolves.toBe('1.234.567.890');
    await expect(
      new FieldCipher(new KmsKeyManagement(client, dataKeyId), clock).open(
        sealed,
        {
          ...tenantA,
          tenant: 'tenant-b',
        },
      ),
    ).rejects.toMatchObject({ code: KeysErrorCode.UnreadableSealedValue });
  });

  it('signs tokens inside KMS that a reader checks offline with the published key', async () => {
    const signer = new KmsTokenSigner(client, signingKeyId);
    const seconds = clock.now().getTime() / 1000;

    const token = await signer.sign({ sub: 'ticket-1', exp: seconds + 60 });
    const reader = new SignedTokenReader(await signer.publicKeys());

    expect(reader.read(token, clock.now())).toMatchObject({ sub: 'ticket-1' });
    expect((await signer.publicKeys())[0]?.kid).toBe(signingKeyId);
  });

  it('refuses to sign with a key that is not ECC_NIST_P256', async () => {
    await expect(
      new KmsTokenSigner(client, dataKeyId).sign({ sub: 'x' }),
    ).rejects.toMatchObject({ name: 'InvalidKeyError' });
  });
});
