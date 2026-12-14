import { StubQueryRunner } from '@platform/persistence/test-utils';
import { DataSource, getMetadataArgsStorage } from 'typeorm';
import { InvoiceLineEntity } from '../../entities/invoice-line.entity.ts';
import { invoiceShardMigrations } from '../index.ts';

describe('invoice shard migrations', () => {
  const columnsOfInvoiceLines = getMetadataArgsStorage()
    .filterColumns(InvoiceLineEntity)
    .map(({ options, propertyName }) => options.name ?? propertyName);

  it('never drop a column of invoice_lines the code still maps, so the release before keeps reading its lines', async () => {
    const runner = new StubQueryRunner(new DataSource({ type: 'postgres' }));
    for (const migration of invoiceShardMigrations) {
      await new migration().up(runner);
    }

    expect(columnsOfInvoiceLines).toContain('description');
    const drops = runner.statements.filter((sql) =>
      columnsOfInvoiceLines.some((column) =>
        new RegExp(`DROP COLUMN "${column}"`).test(sql),
      ),
    );
    expect(drops).toEqual([]);
  });
});
