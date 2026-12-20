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
   * Reads the account a person registered with an email at the business; guests are left out.
   * @param email Normalized email.
   * @returns The account, or `null`.
   */
  abstract findByEmail(email: string): Promise<CustomerAccount | null>;

  /**
   * Reads the active account that verified a phone at the business.
   * @param phone Phone in E.164.
   * @returns The account, or `null`.
   */
  abstract findByPhone(phone: string): Promise<CustomerAccount | null>;

  /**
   * Reads the unclaimed guests that bought with an email at the business.
   * @param email Normalized email.
   * @returns The guests, oldest first.
   */
  abstract findGuests(email: string): Promise<readonly CustomerAccount[]>;

  /**
   * Stores a new account.
   * @param account Account to store.
   * @returns `false` when the business already has a registered account with that email; a guest never conflicts.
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
