import {
  DecryptCommand,
  GenerateDataKeyCommand,
  type KMSClient,
} from '@aws-sdk/client-kms';
import { KeyManagement, KeysError } from '@platform/keys';
import type { DataKey, KeyContext } from '@platform/keys';

/**
 * Issues and unwraps data keys under a symmetric AWS KMS key. The context goes as the KMS encryption context, so a
 * key policy can grant `kms:Decrypt` per tenant with `kms:EncryptionContext:tenant`, and CloudTrail records which
 * tenant each call served.
 */
export class KmsKeyManagement extends KeyManagement {
  private static readonly UNREADABLE = new Set([
    'InvalidCiphertextException',
    'IncorrectKeyException',
  ]);

  /**
   * @param client KMS client; whoever creates it closes it.
   * @param keyId Id, ARN or alias of the symmetric key.
   */
  constructor(
    private readonly client: KMSClient,
    private readonly keyId: string,
  ) {
    super();
  }

  /**
   * Generates an AES-256 data key with `GenerateDataKey`.
   * @param context Encryption context of the key.
   * @returns The key and its wrapped form.
   */
  override async generateDataKey(context: KeyContext): Promise<DataKey> {
    const output = await this.client.send(
      new GenerateDataKeyCommand({
        KeyId: this.keyId,
        KeySpec: 'AES_256',
        EncryptionContext: { ...context },
      }),
    );
    if (output.Plaintext === undefined || output.CiphertextBlob === undefined) {
      throw KeysError.unreadableSealedValue();
    }
    return {
      plaintext: Buffer.from(output.Plaintext),
      wrapped: Buffer.from(output.CiphertextBlob),
    };
  }

  /**
   * Unwraps a data key with `Decrypt`, pinned to this key.
   * @param wrapped Wrapped key.
   * @param context Encryption context of the key.
   * @returns The 32-byte key.
   * @throws KeysError (`PLATFORM.KEYS.UNREADABLE_SEALED_VALUE`) if KMS rejects the blob or the context; other SDK errors pass through.
   */
  override async unwrapDataKey(
    wrapped: Buffer,
    context: KeyContext,
  ): Promise<Buffer> {
    try {
      const output = await this.client.send(
        new DecryptCommand({
          KeyId: this.keyId,
          CiphertextBlob: wrapped,
          EncryptionContext: { ...context },
        }),
      );
      if (output.Plaintext === undefined) {
        throw KeysError.unreadableSealedValue();
      }
      return Buffer.from(output.Plaintext);
    } catch (error) {
      if (
        error instanceof Error &&
        KmsKeyManagement.UNREADABLE.has(error.name)
      ) {
        throw KeysError.unreadableSealedValue(error);
      }
      throw error;
    }
  }
}
