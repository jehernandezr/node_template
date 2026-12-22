import { Injectable } from '@nestjs/common';
import { FieldCipher } from '@platform/keys';
import type { KeyContext } from '@platform/keys';
import { SecretBox } from '../ports/secret-box.ts';
import type { SecretOwner } from '../ports/secret-box.ts';

/**
 * Seals the signing secrets with `FieldCipher`: a data key of the service's KMS key (a local root key in `local`),
 * bound to the tenant, the purpose and the endpoint.
 */
@Injectable()
export class FieldCipherSecretBox extends SecretBox {
  static readonly PURPOSE = 'webhook-secret';

  constructor(private readonly cipher: FieldCipher) {
    super();
  }

  override seal(plain: string, owner: SecretOwner): Promise<string> {
    return this.cipher.seal(plain, FieldCipherSecretBox.contextOf(owner));
  }

  override open(sealed: string, owner: SecretOwner): Promise<string> {
    return this.cipher.open(sealed, FieldCipherSecretBox.contextOf(owner));
  }

  private static contextOf(owner: SecretOwner): KeyContext {
    return {
      tenant: owner.tenantId,
      purpose: FieldCipherSecretBox.PURPOSE,
      endpoint: owner.endpointId,
    };
  }
}
