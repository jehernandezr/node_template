import { getMetadataArgsStorage, type QueryRunner } from 'typeorm';
import { InvoiceLineEntity } from '../../entities/invoice-line.entity.js';
import { invoiceShardMigrations } from '../index.js';

/** Query runner that only records the SQL a migration sends. */
class RecordingQueryRunner {
  readonly statements: string[] = [];

  /**
   * Records one statement.
   * @param sql The statement.
   */
  async query(sql: string): Promise<void> {
    this.statements.push(sql);
  }
}

describe('invoice shard migrations', () => {
  const columnsOfInvoiceLines = getMetadataArgsStorage()
    .filterColumns(InvoiceLineEntity)
    .map(({ options, propertyName }) => options.name ?? propertyName);

  it('never drop a column of invoice_lines the code still maps, so the release before keeps reading its lines', async () => {
    const runner = new RecordingQueryRunner();
    for (const migration of invoiceShardMigrations) {
      await new migration().up(runner as unknown as QueryRunner);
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
