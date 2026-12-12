import { Injectable } from '@nestjs/common';
import { ListInvoiceChangesRpc, type InvoiceChange } from '@contracts/billing';
import type { Page } from '@contracts/platform';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { PeerUnavailableError } from '../../../shared/errors/peer-unavailable.error.ts';
import { InvoiceHistory } from '../ports/invoice-history.ts';

/** Invoices through the `billing.invoices.list-changes.v1` call. */
@Injectable()
export class BillingServiceInvoiceHistory extends InvoiceHistory {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws PeerUnavailableError if billing does not respond: the backfill continues on the next run. */
  override async page(
    tenantId: string,
    after: string | undefined,
    limit: number,
  ): Promise<Page<InvoiceChange>> {
    const outcome = await this.client.call(
      ListInvoiceChangesRpc,
      { tenantId, limit, ...(after === undefined ? {} : { after }) },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(ListInvoiceChangesRpc.id, outcome.kind);
    }
    return outcome.value;
  }
}
