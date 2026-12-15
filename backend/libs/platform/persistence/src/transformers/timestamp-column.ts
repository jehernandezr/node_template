import { Column } from 'typeorm';
import { TimestampTransformer } from './timestamp-transformer.ts';

/** A `timestamptz` column that always comes back as a `Date`, through `TimestampTransformer`. */
export class TimestampColumn {
  private static readonly TRANSFORMER = new TimestampTransformer();

  /**
   * A timestamp column that never holds `null`.
   * @param name Column name.
   * @returns The property decorator.
   */
  static required(name: string): PropertyDecorator {
    return Column({
      type: 'timestamptz',
      name,
      nullable: false,
      transformer: TimestampColumn.TRANSFORMER,
    });
  }

  /**
   * A timestamp column that may hold `null`.
   * @param name Column name.
   * @returns The property decorator.
   */
  static optional(name: string): PropertyDecorator {
    return Column({
      type: 'timestamptz',
      name,
      nullable: true,
      transformer: TimestampColumn.TRANSFORMER,
    });
  }
}
