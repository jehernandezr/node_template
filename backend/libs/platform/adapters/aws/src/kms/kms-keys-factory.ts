import type { KMSClient } from '@aws-sdk/client-kms';
import { KmsKeyManagement } from './kms-key-management.ts';
import { KmsTokenSigner } from './kms-token-signer.ts';

/**
 * Builds the KMS adapters of `@platform/keys` for the keys a service names in its own config, on the one KMS client
 * of the process. The factory owns the client and closes it.
 */
export class KmsKeysFactory {
  constructor(private readonly client: KMSClient) {}

  /**
   * The data keys of one symmetric key.
   * @param keyId Id, ARN or alias, for example `KEYS_DATA_KEY_ARN`.
   * @returns The key management.
   */
  keyManagement(keyId: string): KmsKeyManagement {
    return new KmsKeyManagement(this.client, keyId);
  }

  /**
   * The signer of one `ECC_NIST_P256` key.
   * @param keyId Id, ARN or alias, for example `KEYS_SIGNING_KEY_ARN`.
   * @returns The signer.
   */
  tokenSigner(keyId: string): KmsTokenSigner {
    return new KmsTokenSigner(this.client, keyId);
  }

  /** Closes the KMS client. */
  close(): void {
    this.client.destroy();
  }
}
