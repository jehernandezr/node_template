import { CustomerStatus } from '@contracts/identity';
import { CustomerAccount } from '../../domain/customer-account.ts';
import { CustomerAccountRepository } from '../../ports/customer-account.repository.ts';

/** Customer accounts in memory, shared by every business and filtered by the pinned one, like the shard with RLS. */
export class InMemoryCustomerAccountRepository extends CustomerAccountRepository {
  private static readonly REGISTERED: ReadonlySet<CustomerStatus> = new Set([
    CustomerStatus.PendingVerification,
    CustomerStatus.Active,
  ]);

  constructor(
    private readonly rows: Map<string, CustomerAccount> = new Map(),
    private readonly tenantId: string | null = null,
  ) {
    super();
  }

  override forTenant(tenantId: string): InMemoryCustomerAccountRepository {
    return new InMemoryCustomerAccountRepository(this.rows, tenantId);
  }

  override async find(customerId: string): Promise<CustomerAccount | null> {
    return this.copy(this.owned().find((account) => account.id === customerId));
  }

  override async findByEmail(email: string): Promise<CustomerAccount | null> {
    return this.copy(
      this.owned().find(
        (account) =>
          account.snapshot().email === email &&
          InMemoryCustomerAccountRepository.REGISTERED.has(
            account.snapshot().status,
          ),
      ),
    );
  }

  override async findByPhone(phone: string): Promise<CustomerAccount | null> {
    return this.copy(
      this.owned().find(
        (account) =>
          account.snapshot().phone === phone &&
          account.snapshot().status === CustomerStatus.Active,
      ),
    );
  }

  override async findGuests(
    email: string,
  ): Promise<readonly CustomerAccount[]> {
    return this.owned()
      .filter(
        (account) =>
          account.snapshot().email === email &&
          account.snapshot().status === CustomerStatus.Guest,
      )
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((account) => CustomerAccount.rehydrate(account.snapshot()));
  }

  override async insert(account: CustomerAccount): Promise<boolean> {
    if (
      InMemoryCustomerAccountRepository.REGISTERED.has(
        account.snapshot().status,
      ) &&
      (await this.findByEmail(account.snapshot().email)) !== null
    ) {
      return false;
    }
    this.rows.set(account.id, this.stamped(account, 1));
    return true;
  }

  override async update(account: CustomerAccount): Promise<void> {
    const stored = this.rows.get(account.id);
    if (stored?.snapshot().version !== account.snapshot().version) {
      throw new Error('Customer account changed since it was read');
    }
    this.rows.set(
      account.id,
      this.stamped(account, (account.snapshot().version ?? 0) + 1),
    );
  }

  override async page(
    afterId: string | null,
    limit: number,
  ): Promise<readonly CustomerAccount[]> {
    return this.owned()
      .filter((account) => afterId === null || account.id < afterId)
      .sort((a, b) => b.id.localeCompare(a.id))
      .slice(0, limit)
      .map((account) => CustomerAccount.rehydrate(account.snapshot()));
  }

  private owned(): CustomerAccount[] {
    if (this.tenantId === null) {
      throw new Error('A tenant repository needs a tenant');
    }
    return [...this.rows.values()].filter(
      (account) => account.snapshot().tenantId === this.tenantId,
    );
  }

  private stamped(account: CustomerAccount, version: number): CustomerAccount {
    return CustomerAccount.rehydrate({ ...account.snapshot(), version });
  }

  private copy(account: CustomerAccount | undefined): CustomerAccount | null {
    return account === undefined
      ? null
      : CustomerAccount.rehydrate(account.snapshot());
  }
}
