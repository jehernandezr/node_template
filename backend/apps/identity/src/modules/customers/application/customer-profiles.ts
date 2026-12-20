import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  type CustomerPage,
  type CustomerProfile,
} from '@contracts/identity';
import { Pagination, type PageQuery } from '@contracts/platform';
import { IdCursor } from '@platform/criteria';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { CustomerAccountState } from '../domain/customer-account.ts';
import type { CustomerRef } from '../domain/customer-ref.ts';
import { CustomerAccountRepository } from '../ports/customer-account.repository.ts';

/** Reads customer accounts as the customer and the business's staff see them. */
@Injectable()
export class CustomerProfiles {
  constructor(
    private readonly accounts: CustomerAccountRepository,
    private readonly cursors: IdCursor,
  ) {}

  /**
   * The account of a signed-in customer.
   * @param ref Customer and business.
   * @returns The profile.
   * @throws IdentityError `IDENTITY.SESSION.REVOKED` if the account no longer exists.
   */
  async of(ref: CustomerRef): Promise<CustomerProfile> {
    const account = await this.accounts
      .forTenant(ref.tenantId)
      .find(ref.customerId);
    if (account === null) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
    return CustomerProfiles.view(account.snapshot());
  }

  /**
   * A page of the business's customers, newest first.
   * @param tenantId Business.
   * @param page Page size and the cursor after which the page starts.
   * @returns The page of customers.
   * @throws CriteriaError `InvalidValue` for a malformed or tampered cursor.
   */
  async page(tenantId: string, page: PageQuery = {}): Promise<CustomerPage> {
    const limit = page.limit ?? Pagination.defaultLimit;
    const read = await this.accounts
      .forTenant(tenantId)
      .page(this.cursors.idOf(page.after), limit + 1);
    const items = read.slice(0, limit).map((account) => account.snapshot());
    const last = items.at(-1);
    return {
      items: items.map((state) => CustomerProfiles.view(state)),
      nextCursor:
        read.length > limit && last !== undefined
          ? this.cursors.after(last.id)
          : null,
    };
  }

  private static view(state: CustomerAccountState): CustomerProfile {
    return {
      id: state.id,
      tenantId: state.tenantId,
      email: state.email,
      displayName: state.displayName,
      locale: state.locale,
      status: state.status,
      createdAt: state.createdAt.toISOString(),
      ...(state.emailVerifiedAt === undefined
        ? {}
        : { emailVerifiedAt: state.emailVerifiedAt.toISOString() }),
      ...(state.phone === undefined ? {} : { phone: state.phone }),
      ...(state.phoneVerifiedAt === undefined
        ? {}
        : { phoneVerifiedAt: state.phoneVerifiedAt.toISOString() }),
    };
  }
}
