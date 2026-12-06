import { Injectable } from '@nestjs/common';
import { IdentityEmailTemplate } from '../../../shared/enums/identity-email-template.enum.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { IdentityMailer } from '../../alerts/index.ts';
import {
  EmailProofPurpose,
  EmailProofStore,
} from '../ports/email-proof-store.ts';
import { UserReader } from './user-reader.ts';

/**
 * Sends a token to the new address to confirm the change. If the address already belongs to another account,
 * nothing is sent and the response is the same, so as not to reveal it.
 */
@Injectable()
export class RequestEmailChangeUseCase {
  constructor(
    private readonly reader: UserReader,
    private readonly proofs: EmailProofStore,
    private readonly mailer: IdentityMailer,
  ) {}

  /**
   * Sends a confirmation link to the new address; the change happens when it is confirmed.
   * @param ref Signed-in user.
   * @param newEmail New address.
   */
  async execute(ref: UserRef, newEmail: string): Promise<void> {
    const email = normalizeEmail(newEmail);
    if ((await this.reader.findByEmail(email)) !== undefined) {
      return;
    }
    const token = await this.proofs.issue(EmailProofPurpose.Change, {
      ...ref,
      email,
    });
    const { locale } = await this.reader.getByRef(ref);
    await this.mailer.send({
      template: IdentityEmailTemplate.EmailChangeConfirmation,
      to: email,
      locale,
      variables: { token },
    });
  }
}
