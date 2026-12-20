import { Injectable } from '@nestjs/common';
import {
  AuthMethodReference,
  CustomerGuestClaimedEvent,
  CustomerGuestMode,
  IdentityErrorCode,
  RevocationReason,
  TenantLifecycle,
  TokenAudience,
  type CustomerGuestClaims,
  type CustomerGuestSessionRequest,
  type SessionTokens,
} from '@contracts/identity';
import { Clock, IdGenerator, TransactionManager } from '@platform/kernel';
import { MessageBus } from '@platform/messaging';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { ClientInfo } from '../../../shared/types/client-info.type.ts';
import { normalizeEmail } from '../../../shared/utils/email-normalization.ts';
import { SessionsFacade } from '../../sessions/index.ts';
import { TenantsFacade, type TenantSnapshot } from '../../tenants/index.ts';
import { CustomerAccount } from '../domain/customer-account.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';

/** Start of a guest session at a business from a client. */
export interface StartCustomerGuestInput {
  readonly request: CustomerGuestSessionRequest;
  readonly client: ClientInfo;
}

/**
 * Guests of a business: people who buy without an account. Each guest session is a new guest row with no password,
 * so one guest never sees what another bought with the same email. The account that verifies that email later
 * claims the guests, and services move what each guest owns on `identity.customer.guest-claimed.v1`.
 */
@Injectable()
export class CustomerGuests {
  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly tenants: TenantsFacade,
    private readonly sessions: SessionsFacade,
    private readonly transactions: TransactionManager,
    private readonly bus: MessageBus,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  /**
   * Opens a guest and its customer session at a business that sells to guests.
   * @param input The request and the client that sends it.
   * @returns The tokens of the guest's customer session.
   * @throws IdentityError `IDENTITY.CUSTOMER.GUESTS_CLOSED` if the business does not exist here, is not active or
   *   does not sell to guests.
   */
  async start(input: StartCustomerGuestInput): Promise<SessionTokens> {
    const { request, client } = input;
    const tenant = await this.tenants.findBySlug(request.tenant);
    if (tenant === null || !CustomerGuests.sellsToGuests(tenant)) {
      throw new IdentityError(IdentityErrorCode.CustomerGuestsClosed);
    }
    const now = this.clock.now();
    const guest = CustomerAccount.guest({
      id: this.ids.next().toString(),
      tenantId: tenant.id,
      email: normalizeEmail(request.email),
      displayName: request.displayName,
      locale: request.locale,
      createdAt: now,
    });
    await this.accounts.forTenant(tenant.id).insert(guest);
    const session = await this.sessions.createSession({
      user: { userId: guest.id, homeTenantId: tenant.id },
      audience: TokenAudience.Customer,
      authMethods: [AuthMethodReference.Guest],
      authTime: now,
      client,
    });
    return {
      accessToken: session.accessToken,
      accessExpiresAt: session.accessExpiresAt.toISOString(),
      sessionToken: session.sessionToken,
    };
  }

  /**
   * Takes into an active account the unclaimed guests with its email at its business, publishes one claim per guest
   * and closes the guests' sessions. A guest already claimed, or an account that is not active, claims nothing.
   * @param ref The account that claims.
   * @returns The guests it took.
   */
  async claim(ref: CustomerRef): Promise<CustomerGuestClaims> {
    const accounts = this.accounts.forTenant(ref.tenantId);
    const account = await accounts.find(ref.customerId);
    if (account === null || !account.isActive()) {
      return { guestIds: [] };
    }
    const guestIds: string[] = [];
    for (const guest of await accounts.findGuests(account.snapshot().email)) {
      if (await this.claimOne(accounts, guest.id, account.id)) {
        guestIds.push(guest.id);
        await this.sessions.revokeUserSessions(
          { userId: guest.id, homeTenantId: ref.tenantId },
          RevocationReason.GuestClaimed,
        );
      }
    }
    return { guestIds };
  }

  private async claimOne(
    accounts: CustomerAccountRepository,
    guestId: string,
    customerId: string,
  ): Promise<boolean> {
    return this.transactions.runInTransaction(async () => {
      const guest = await accounts.find(guestId);
      const claimedAt = this.clock.now();
      if (guest === null || !guest.claimBy(customerId, claimedAt)) {
        return false;
      }
      const tenantId = guest.snapshot().tenantId;
      await accounts.update(guest);
      await this.bus.publish(
        CustomerGuestClaimedEvent,
        {
          tenantId,
          guestId,
          customerId,
          claimedAt: claimedAt.toISOString(),
        },
        { tenantId },
      );
      return true;
    });
  }

  private static sellsToGuests(tenant: TenantSnapshot): boolean {
    return (
      tenant.status === TenantLifecycle.Active &&
      tenant.customerGuests === CustomerGuestMode.Open
    );
  }
}
