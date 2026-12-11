import {
  BillingErrorCode,
  SubscriptionStatus,
  type InvoiceSummary,
} from '@contracts/billing';
import { InvoicesFacade } from '../../../invoices/index.ts';
import { SubscriptionsHarness } from '../../../../__tests__/utils/subscriptions-harness.ts';
import { CloseBillingAccountUseCase } from '../close-billing-account.use-case.ts';
import { OpenBillingAccountUseCase } from '../open-billing-account.use-case.ts';

const TENANT = SubscriptionsHarness.TENANT;

class KnownInvoices extends InvoicesFacade {
  invoiced = false;

  override async hasInvoices(): Promise<boolean> {
    return this.invoiced;
  }

  override async open(): Promise<InvoiceSummary[]> {
    return [];
  }
}

class AccountsHarness extends SubscriptionsHarness {
  readonly invoices = new KnownInvoices();

  openAccount(): OpenBillingAccountUseCase {
    return new OpenBillingAccountUseCase(this.facade());
  }

  closeAccount(): CloseBillingAccountUseCase {
    return new CloseBillingAccountUseCase(this.facade(), this.invoices);
  }
}

describe('billing account', () => {
  it('opens the account of a new tenant on its trial', async () => {
    const harness = new AccountsHarness();

    const opened = await harness.openAccount().execute(TENANT);

    expect(opened).toEqual({
      tenantId: TENANT,
      subscriptionId: harness.subscriptions.current()?.snapshot().id,
      status: SubscriptionStatus.Trialing,
    });
  });

  it('returns the same account when the signup saga opens it again', async () => {
    const harness = new AccountsHarness();
    const first = await harness.openAccount().execute(TENANT);

    await expect(harness.openAccount().execute(TENANT)).resolves.toEqual(first);
  });

  it('closes an account that was never invoiced, deleting its subscription', async () => {
    const harness = new AccountsHarness();
    await harness.openAccount().execute(TENANT);

    await expect(harness.closeAccount().execute(TENANT)).resolves.toEqual({
      tenantId: TENANT,
    });
    expect(harness.subscriptions.current()).toBeUndefined();
  });

  it('refuses to close an account that was already invoiced and keeps its subscription', async () => {
    const harness = new AccountsHarness();
    await harness.openAccount().execute(TENANT);
    harness.invoices.invoiced = true;

    await expect(harness.closeAccount().execute(TENANT)).rejects.toMatchObject({
      code: BillingErrorCode.InvoiceInvalidState,
    });
    expect(harness.subscriptions.current()).toBeDefined();
  });
});
