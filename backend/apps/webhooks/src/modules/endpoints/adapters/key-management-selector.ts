import type { KmsKeysFactory } from '@platform/adapters-aws';
import { ConfigValidationError } from '@platform/config';
import { LocalKeyManagement } from '@platform/keys';
import type { KeyManagement } from '@platform/keys';
import type { WebhooksSettings } from '../../../webhooks.settings.ts';

/** Picks the data keys of the service: the KMS key of `KEYS_DATA_KEY_ARN`, or in `local` the `KEYS_LOCAL_ROOT_KEY`. */
export class KeyManagementSelector {
  constructor(
    private readonly settings: WebhooksSettings,
    private readonly kms: KmsKeysFactory | undefined,
  ) {}

  /**
   * The key management the configuration names; `KeysConfig` already checked which one the environment may use.
   * @returns The key management.
   * @throws ConfigValidationError at start-up when `KEYS_DATA_KEY_ARN` is set without the AWS adapter.
   */
  select(): KeyManagement {
    const { KEYS_DATA_KEY_ARN, KEYS_LOCAL_ROOT_KEY } = this.settings.values;
    if (KEYS_DATA_KEY_ARN !== undefined) {
      if (this.kms === undefined) {
        throw new ConfigValidationError([
          {
            path: 'KEYS_DATA_KEY_ARN',
            code: 'required',
            message: 'KEYS_DATA_KEY_ARN needs the AWS adapter',
          },
        ]);
      }
      return this.kms.keyManagement(KEYS_DATA_KEY_ARN);
    }
    return new LocalKeyManagement(KEYS_LOCAL_ROOT_KEY?.reveal() ?? '');
  }
}
