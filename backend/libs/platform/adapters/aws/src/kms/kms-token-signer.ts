import {
  GetPublicKeyCommand,
  type KMSClient,
  SignCommand,
} from '@aws-sdk/client-kms';
import { InvalidKeyError } from '@platform/auth';
import { KeysError, TokenSigner } from '@platform/keys';
import { createPublicKey, type KeyObject } from 'node:crypto';

/**
 * Signs tokens with an asymmetric `ECC_NIST_P256` AWS KMS key: the private key never leaves KMS. The `kid` is the
 * key's id, and the public key is read once with `GetPublicKey`.
 */
export class KmsTokenSigner extends TokenSigner {
  private described: Promise<{ kid: string; key: KeyObject }> | null = null;

  /**
   * @param client KMS client; whoever creates it closes it.
   * @param keyId Id, ARN or alias of the signing key.
   */
  constructor(
    private readonly client: KMSClient,
    private readonly kmsKeyId: string,
  ) {
    super();
  }

  protected override async keyId(): Promise<string> {
    return (await this.describe()).kid;
  }

  protected override async signBytes(input: Buffer): Promise<Buffer> {
    const output = await this.client.send(
      new SignCommand({
        KeyId: this.kmsKeyId,
        Message: input,
        MessageType: 'RAW',
        SigningAlgorithm: 'ECDSA_SHA_256',
      }),
    );
    if (output.Signature === undefined) {
      throw KeysError.malformedSignature();
    }
    return TokenSigner.p1363FromDer(Buffer.from(output.Signature));
  }

  protected override async publicKey(): Promise<KeyObject> {
    return (await this.describe()).key;
  }

  private describe(): Promise<{ kid: string; key: KeyObject }> {
    this.described ??= this.client
      .send(new GetPublicKeyCommand({ KeyId: this.kmsKeyId }))
      .then((output) => {
        if (output.KeySpec !== 'ECC_NIST_P256' || !output.PublicKey) {
          throw new InvalidKeyError('the KMS key is not ECC_NIST_P256');
        }
        return {
          kid:
            (output.KeyId ?? this.kmsKeyId).split('/').pop() ?? this.kmsKeyId,
          key: createPublicKey({
            key: Buffer.from(output.PublicKey),
            format: 'der',
            type: 'spki',
          }),
        };
      })
      .catch((error: unknown) => {
        this.described = null;
        throw error;
      });
    return this.described;
  }
}
