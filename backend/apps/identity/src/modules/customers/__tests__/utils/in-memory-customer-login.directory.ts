import { CustomerLoginJoin } from '../../domain/customer-login-join.ts';
import type { CustomerLoginMember } from '../../domain/customer-login-member.ts';
import {
  CustomerLoginDirectory,
  type CustomerLoginJoinInput,
} from '../../ports/customer-login-directory.ts';

/** `CustomerLoginDirectory` in memory, with the same join and leave rules as the catalog one. */
export class InMemoryCustomerLoginDirectory extends CustomerLoginDirectory {
  private readonly rows = new Map<string, CustomerLoginMember>();

  override async loginOf(customerId: string): Promise<string | null> {
    return this.rows.get(customerId)?.loginId ?? null;
  }

  override async members(
    loginId: string,
  ): Promise<readonly CustomerLoginMember[]> {
    return [...this.rows.values()]
      .filter((row) => row.loginId === loginId)
      .sort((a, b) => a.linkedAt.getTime() - b.linkedAt.getTime());
  }

  override async join(
    input: CustomerLoginJoinInput,
  ): Promise<CustomerLoginJoin> {
    const joinerLogin = await this.loginOf(input.joiner.customerId);
    const holderLogin = await this.loginOf(input.holder.customerId);
    if (joinerLogin !== null) {
      return joinerLogin === holderLogin
        ? CustomerLoginJoin.AlreadyMember
        : CustomerLoginJoin.OtherLogin;
    }
    const loginId = holderLogin ?? input.newLoginId;
    if ((await this.members(loginId)).length >= input.maxAccounts) {
      return CustomerLoginJoin.Full;
    }
    for (const account of [input.holder, input.joiner]) {
      if (!this.rows.has(account.customerId)) {
        this.rows.set(account.customerId, {
          loginId,
          ...account,
          linkedAt: input.at,
        });
      }
    }
    return CustomerLoginJoin.Joined;
  }

  override async leave(loginId: string, customerId: string): Promise<boolean> {
    if (this.rows.get(customerId)?.loginId !== loginId) {
      return false;
    }
    this.rows.delete(customerId);
    const left = await this.members(loginId);
    if (left.length <= 1) {
      left.forEach((row) => this.rows.delete(row.customerId));
    }
    return true;
  }
}
