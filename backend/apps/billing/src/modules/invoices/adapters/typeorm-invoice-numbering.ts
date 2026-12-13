import { Injectable } from '@nestjs/common';
import { IdGenerator } from '@platform/kernel';
import {
  EntityQueries,
  RepositoryKit,
  TenantIsolatedRepository,
} from '@platform/persistence';
import { InvoiceNumbering } from '../ports/invoice-numbering.ts';
import { InvoiceSequenceEntity } from './entities/invoice-sequence.entity.ts';

/**
 * Sequence in `invoice_sequences` with a single `INSERT ... ON CONFLICT ... RETURNING`: the row lock
 * orders two concurrent closings of the same tenant and neither repeats a number.
 */
@Injectable()
export class TypeOrmInvoiceNumbering
  extends TenantIsolatedRepository
  implements InvoiceNumbering
{
  constructor(
    kit: RepositoryKit,
    private readonly ids: IdGenerator,
  ) {
    super(kit);
  }

  async next(series: string): Promise<number> {
    const tenantId = this.tenantId();
    const rows = await this.write((manager) =>
      EntityQueries.upsert(
        manager,
        InvoiceSequenceEntity,
        {
          id: this.ids.next().toString(),
          tenantId,
          series,
          lastNumber: 1,
        },
        {
          conflict: ['tenantId', 'series'],
          increment: { lastNumber: 1 },
          returning: ['lastNumber'],
        },
      ),
    );
    return Number(rows[0]?.['lastNumber']);
  }
}
