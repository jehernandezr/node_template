import { Injectable } from '@nestjs/common';
import type { InvitationSummary, InviteUserRequest } from '@contracts/identity';
import { ActorGuards, type Actor } from '@platform/auth';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { SecretGenerator } from '../../../shared/security/secret-generator.ts';
import { SecretHasher } from '../../../shared/security/secret-hasher.ts';
import { IdentityDefaults } from '../../../shared/constants/identity-defaults.constants.ts';
import { IdentityEmailTemplate } from '../../../shared/enums/identity-email-template.enum.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import { AccessFacade } from '../../access/index.ts';
import { IdentityMailer } from '../../alerts/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import { InvitationRepository } from '../ports/invitation.repository.ts';
import { InvitationToken } from '../domain/invitation-token.ts';
import { Invitation } from '../domain/invitation.ts';
import { InvitationView } from './invitation-view.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';

/**
 * Invites an email to the tenant with some groups and sends it the link with the token. The groups cannot grant
 * a permission the inviter does not have: accepting the invitation grants them as they are.
 */
@Injectable()
export class InviteUserUseCase {
  private static readonly SECRET_BYTES = 32;

  constructor(
    private readonly invitations: InvitationRepository,
    private readonly tenants: TenantsFacade,
    private readonly access: AccessFacade,
    private readonly mailer: IdentityMailer,
    private readonly generator: SecretGenerator,
    private readonly hasher: SecretHasher,
    private readonly transactions: TransactionManager,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Invites an email to the tenant with groups the actor can grant, and emails the link.
   * @param tenantId Tenant that invites.
   * @param actor Actor that invites.
   * @param request Email and groups.
   * @returns The new invitation.
   */
  async execute(
    tenantId: string,
    actor: Actor | undefined,
    request: InviteUserRequest,
  ): Promise<InvitationSummary> {
    const invitedBy = this.inviterOf(actor);
    const groupIds = [...new Set(request.groupIds)];
    await this.access.assertCanGrantGroups(tenantId, actor, groupIds);
    const tenant = await this.tenants.get(tenantId);
    const now = this.clock.now();
    const token = new InvitationToken(
      tenantId,
      this.generator.bytes(InviteUserUseCase.SECRET_BYTES),
    );
    const invitation = Invitation.issue({
      id: this.ids.next().toString(),
      tenantId,
      email: normalizeEmail(request.email),
      groupIds,
      invitedBy,
      tokenHash: this.hasher.digest(token.secret),
      expiresAt: new Date(now.getTime() + IdentityDefaults.invitationTtlMs),
    });
    await this.transactions.runInTransaction(() =>
      this.invitations.insert(invitation),
    );
    await this.mailer.send({
      template: IdentityEmailTemplate.TenantInvitation,
      to: invitation.snapshot().email,
      variables: { token: token.format(), tenantName: tenant.name },
    });
    return InvitationView.of(invitation, now);
  }

  /** @throws IdentityError `PLATFORM.AUTH.FORBIDDEN` if the inviter is neither a user nor a service account. */
  private inviterOf(actor: Actor | undefined): string {
    if (actor !== undefined && ActorGuards.isUser(actor)) {
      return actor.userId;
    }
    if (actor !== undefined && ActorGuards.isServiceAccount(actor)) {
      return actor.serviceAccountId;
    }
    throw IdentityError.forbidden([]);
  }
}
