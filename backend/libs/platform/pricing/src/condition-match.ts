import type { Conditions } from './conditions.ts';

/** Matches the `Conditions` of a price or promotion against the attributes of a line. */
export class ConditionMatch {
  /**
   * Whether the attributes satisfy every condition.
   * @param conditions Conditions of the price or promotion.
   * @param attributes Attributes of the line.
   * @returns `true` when each condition has the same value among the attributes.
   */
  static satisfies(conditions: Conditions, attributes: Conditions): boolean {
    return Object.entries(conditions).every(
      ([name, value]) => attributes[name] === value,
    );
  }

  /**
   * Whether two sets of conditions are the same.
   * @param a First set.
   * @param b Second set.
   * @returns `true` with the same names and values.
   */
  static same(a: Conditions, b: Conditions): boolean {
    const names = Object.keys(a);
    return (
      names.length === Object.keys(b).length &&
      names.every((name) => a[name] === b[name])
    );
  }
}
