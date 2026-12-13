import type {
  EntityManager,
  EntityTarget,
  ObjectLiteral,
  QueryDeepPartialEntity,
} from 'typeorm';

/** Inserts built with the TypeORM query builder, for the cases its repository API does not cover. */
export class EntityInserts {
  /**
   * Inserts a row unless it collides with a unique key (`ON CONFLICT DO NOTHING`).
   * @param manager Manager of the transaction.
   * @param target Entity of the table.
   * @param values Row to insert.
   * @returns `true` when the row was inserted, `false` when one already held its key.
   */
  static async ifAbsent<T extends ObjectLiteral>(
    manager: EntityManager,
    target: EntityTarget<T>,
    values: QueryDeepPartialEntity<T>,
  ): Promise<boolean> {
    const primary = manager
      .getRepository(target)
      .metadata.primaryColumns.map((column) => column.propertyPath);
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(target)
      .values(values)
      .orIgnore()
      .returning(primary)
      .execute();
    return (result.raw as unknown[]).length > 0;
  }
}
