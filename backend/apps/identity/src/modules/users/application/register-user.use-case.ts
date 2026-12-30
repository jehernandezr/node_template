import { Injectable } from '@nestjs/common';
import { Clock, Id, UseCase } from '@platform/kernel';
import { IdentitySettings } from '../../../identity.settings.ts';
import { IdentityEmailTemplate } from '../../../shared/enums/identity-email-template.enum.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import { IdentityMailer } from '../../alerts/index.ts';
import { AccessFacade } from '../../access/index.ts';
import { InvitationsFacade } from '../../invitations/index.ts';
import { PasswordsFacade } from '../../passwords/index.ts';
import {
  EmailProofPurpose,
  EmailProofStore,
} from '../ports/email-proof-store.ts';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import type { InvitationPreview } from '../../invitations/index.ts';
import { UserReader } from './user-reader.ts';
import { UserRegistrar } from './user-registrar.ts';

/** Registration from the public route, with the client that requests it. */
export interface RegisterUserInput {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly locale: string;
  readonly invitationToken?: string;
}

/**
 * Registration from the public route. Responds the same whether or not the email exists: if it already has an account, the
 * "you already have an account" email is sent instead of the verification one. The password policy is checked before
 * looking at the email, so its error does not reveal anything either. The plan quota of the inviting tenant is also
 * checked before creating the account: if it is not enough, no user without a membership is left to block the retry.
 * If another member takes the last slot between that check and the acceptance, the account is created without a membership;
 * the retry with the same invitation accepts it for that account instead of responding that the email already exists.
 */
@Injectable()
export class RegisterUserUseCase implements UseCase<RegisterUserInput, void> {
  constructor(
    private readonly registrar: UserRegistrar,
    private readonly reader: UserReader,
    private readonly passwords: PasswordsFacade,
    private readonly invitations: InvitationsFacade,
    private readonly access: AccessFacade,
    private readonly proofs: EmailProofStore,
    private readonly mailer: IdentityMailer,
    private readonly clock: Clock,
    private readonly settings: IdentitySettings,
  ) {}

  async execute(input: RegisterUserInput): Promise<void> {
    const email = normalizeEmail(input.email);
    await this.passwords.assertAcceptable(input.password, email);
    const invitation =
      input.invitationToken === undefined
        ? null
        : await this.invitations.preview(input.invitationToken);
    const invited = invitation !== null && invitation.email === email;
    if (invited) {
      await this.invitations.assertRoomForNewUser(invitation);
    }
    const homeTenantId = invited
      ? invitation.tenantId
      : this.settings.values.IDENTITY_DEFAULT_TENANT_ID;
    const ref = await this.registrar.register(
      { ...input, email, homeTenantId },
      invited ? this.clock.now() : undefined,
    );
    if (ref === null && invited) {
      const pending = await this.accountLeftByInvitation(email, invitation);
      if (pending !== null && input.invitationToken !== undefined) {
        await this.invitations.acceptForNewUser(input.invitationToken, pending);
        return;
      }
    }
    if (ref === null) {
      await this.mailer.send({
        template: IdentityEmailTemplate.EmailAlreadyRegistered,
        to: email,
        locale: input.locale,
        variables: {},
      });
      return;
    }
    if (invited && input.invitationToken !== undefined) {
      await this.invitations.acceptForNewUser(input.invitationToken, ref);
      return;
    }
    await this.access.addMember(homeTenantId, ref, []);
    const token = await this.proofs.issue(EmailProofPurpose.Verification, {
      ...ref,
      email,
    });
    await this.mailer.send({
      template: IdentityEmailTemplate.EmailVerification,
      to: email,
      locale: input.locale,
      variables: { token },
    });
  }

  /**
   * The account left by a registration with this invitation whose acceptance failed: it has the invited email, its home
   * tenant is the inviting one, it was verified after the invitation was issued (which is still pending) and it is not a member of
   * any tenant. An account that was already a member, or that left a tenant before this invitation, does not qualify.
   */
  private async accountLeftByInvitation(
    email: string,
    invitation: InvitationPreview,
  ): Promise<UserRef | null> {
    const existing = await this.reader.findByEmail(email);
    const issuedAt = Id.from(invitation.invitationId).timestamp();
    if (
      existing?.homeTenantId !== invitation.tenantId ||
      existing.emailVerifiedAt === undefined ||
      existing.emailVerifiedAt < issuedAt
    ) {
      return null;
    }
    const ref = { userId: existing.id, homeTenantId: existing.homeTenantId };
    const tenants = await this.access.tenantsOf(ref);
    return tenants.length === 0 ? ref : null;
  }
}
