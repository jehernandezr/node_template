import type { CustomerAccount } from '../domain/customer-account.ts';

/** Customer accounts in the shard of their business, isolated by tenant. */
export abstract class CustomerAccountRepository {
  /**
   * The repository pinned to a business, for routes whose request carries no tenant.
   * @param tenantId Business to work on.
   * @returns The pinned repository.
   */
  abstract forTenant(tenantId: string): CustomerAccountRepository;

  /**
   * Reads an account of the business.
   * @param customerId Customer to read.
   * @returns The account, or `null`.
   */
  abstract find(customerId: string): Promise<CustomerAccount | null>;

  /**
   * Reads the account of an email at the business.
   * @param email Normalized email.
   * @returns The account, or `null`.
   */
  abstract findByEmail(email: string): Promise<CustomerAccount | null>;

  /**
   * Stores a new account.
   * @param account Account to store.
   * @returns `false` when the business already has an account with that email.
   */
  abstract insert(account: CustomerAccount): Promise<boolean>;

  /**
   * Stores the changes of an account.
   * @param account Changed account.
   * @throws OptimisticLockError if it changed since it was read.
   */
  abstract update(account: CustomerAccount): Promise<void>;

  /**
   * A page of the business's accounts, newest first.
   * @param afterId Id of the last account of the previous page; `null` for the first page.
   * @param limit Most accounts to read.
   * @returns The accounts of the page.
   */
  abstract page(
    afterId: string | null,
    limit: number,
  ): Promise<readonly CustomerAccount[]>;
}
