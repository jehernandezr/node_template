import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { EphemeralStore } from '../../../shared/ephemeral/ephemeral-store.ts';
import { SecretGenerator } from '../../../shared/security/secret-generator.ts';
import { SecretHasher } from '../../../shared/security/secret-hasher.ts';
import { IdentityDefaults } from '../../../shared/constants/identity-defaults.constants.ts';
import { IdentityCacheKey } from '../../../shared/enums/identity-cache-key.enum.ts';
import {
  EmailProofStore,
  type EmailProofPurpose,
} from '../ports/email-proof-store.ts';
import type { PendingEmailProof } from '../domain/pending-email-proof.ts';

const ProofSchema = z.object({
  userId: z.string(),
  homeTenantId: z.string(),
  email: z.string(),
});

/** Email tokens in Valkey under the token's hash: whoever reads Valkey cannot use a stored token. */
@Injectable()
export class EphemeralEmailProofStore extends EmailProofStore {
  private static readonly TOKEN_BYTES = 32;

  constructor(
    private readonly store: EphemeralStore,
    private readonly generator: SecretGenerator,
    private readonly hasher: SecretHasher,
  ) {
    super();
  }

  override async issue(
    purpose: EmailProofPurpose,
    proof: PendingEmailProof,
  ): Promise<string> {
    const token = this.generator
      .bytes(EphemeralEmailProofStore.TOKEN_BYTES)
      .toString('base64url');
    await this.store.set(
      this.keyOf(purpose, token),
      JSON.stringify(proof),
      IdentityDefaults.emailVerificationTtlMs,
    );
    return token;
  }

  override async consume(
    purpose: EmailProofPurpose,
    token: string,
  ): Promise<PendingEmailProof | undefined> {
    const raw = await this.store.take(this.keyOf(purpose, token));
    if (raw === undefined) {
      return undefined;
    }
    const parsed = ProofSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : undefined;
  }

  private keyOf(purpose: EmailProofPurpose, token: string): string {
    return [
      IdentityCacheKey.EmailVerification,
      purpose,
      this.hasher.digest(token),
    ].join(':');
  }
}
