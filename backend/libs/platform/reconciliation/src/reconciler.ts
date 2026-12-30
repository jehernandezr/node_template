import { Decimal, DurationMs } from '@platform/kernel';
import { ReconciliationError } from './errors/reconciliation-error.ts';
import { MovementSide } from './movement-side.enum.ts';
import type { Movement } from './movement.ts';
import type {
  MovementMatch,
  ReconciliationResult,
} from './reconciliation-result.ts';

/** How many movements of each side one match joins. */
export enum MatchKind {
  /** One internal movement with one external movement. */
  OneToOne = 'one-to-one',
  /** Several movements of the `many` side, grouped by reference or counterparty, with one of the other side. */
  ManyToOne = 'many-to-one',
}

/** One way to pair movements. Rules run in order, so the strict ones go first and claim their movements. */
export interface MatchRule {
  readonly ruleId: string;
  readonly kind: MatchKind;
  /** Side that brings several movements in a `ManyToOne` rule; ignored by `OneToOne`. */
  readonly many: MovementSide;
  /** Largest absolute difference of amounts the rule accepts; zero for an exact amount. */
  readonly amountTolerance: Decimal;
  /** Whole days the dates may differ; zero for the same day. */
  readonly dateWindowDays: number;
  readonly sameReference: boolean;
  readonly sameCounterparty: boolean;
}

/** A movement with the side it came from. */
interface Sided {
  readonly side: MovementSide;
  readonly movement: Movement;
}

/**
 * Matches internal records against an external statement by rules, in their order. A one-to-one rule pairs each
 * external movement, oldest first, with the unmatched internal one closest in amount, then in date; a many-to-one rule
 * joins every unmatched movement of its `many` side that shares the key and the window of one movement of the other
 * side when their sum is within the tolerance. Currencies never mix. What no rule pairs is returned as an exception.
 */
export class Reconciler {
  /**
   * @param rules Rules, strictest first.
   * @throws ReconciliationError `GROUPING_WITHOUT_KEY` if a many-to-one rule has no reference or counterparty to group by.
   */
  constructor(private readonly rules: readonly MatchRule[]) {
    for (const rule of rules) {
      if (
        rule.kind === MatchKind.ManyToOne &&
        !rule.sameReference &&
        !rule.sameCounterparty
      ) {
        throw ReconciliationError.groupingWithoutKey(rule.ruleId);
      }
    }
  }

  /**
   * Runs every rule over the movements.
   * @param internal Movements of the service's books.
   * @param external Movements of the statement.
   * @returns The matches and the movements left as exceptions, each list oldest first.
   * @throws ReconciliationError `DUPLICATE_MOVEMENT` if two movements of one side share an id.
   */
  reconcile(
    internal: readonly Movement[],
    external: readonly Movement[],
  ): ReconciliationResult {
    const sides = new Map<MovementSide, Movement[]>([
      [MovementSide.Internal, Reconciler.ordered(internal)],
      [MovementSide.External, Reconciler.ordered(external)],
    ]);
    const matched = new Set<string>();
    const matches: MovementMatch[] = [];
    for (const rule of this.rules) {
      const found =
        rule.kind === MatchKind.OneToOne
          ? this.oneToOne(rule, sides, matched)
          : this.manyToOne(rule, sides, matched);
      matches.push(...found);
    }
    const left = (side: MovementSide) =>
      (sides.get(side) ?? []).filter(
        (movement) => !matched.has(Reconciler.key(side, movement)),
      );
    return {
      matches,
      unmatchedInternal: left(MovementSide.Internal),
      unmatchedExternal: left(MovementSide.External),
    };
  }

  private oneToOne(
    rule: MatchRule,
    sides: ReadonlyMap<MovementSide, Movement[]>,
    matched: Set<string>,
  ): MovementMatch[] {
    const matches: MovementMatch[] = [];
    for (const external of sides.get(MovementSide.External) ?? []) {
      if (matched.has(Reconciler.key(MovementSide.External, external))) {
        continue;
      }
      const best = (sides.get(MovementSide.Internal) ?? [])
        .filter(
          (internal) =>
            !matched.has(Reconciler.key(MovementSide.Internal, internal)) &&
            Reconciler.pairs(rule, internal, external) &&
            Reconciler.within(rule, internal.amount, external.amount),
        )
        .sort(
          (a, b) =>
            external.amount
              .subtract(a.amount)
              .abs()
              .compareTo(external.amount.subtract(b.amount).abs()) ||
            Reconciler.dayGap(a, external) - Reconciler.dayGap(b, external),
        )[0];
      if (best === undefined) {
        continue;
      }
      matched.add(Reconciler.key(MovementSide.Internal, best));
      matched.add(Reconciler.key(MovementSide.External, external));
      matches.push(
        Reconciler.match(
          rule,
          [{ side: MovementSide.Internal, movement: best }],
          [{ side: MovementSide.External, movement: external }],
        ),
      );
    }
    return matches;
  }

  private manyToOne(
    rule: MatchRule,
    sides: ReadonlyMap<MovementSide, Movement[]>,
    matched: Set<string>,
  ): MovementMatch[] {
    const oneSide =
      rule.many === MovementSide.Internal
        ? MovementSide.External
        : MovementSide.Internal;
    const matches: MovementMatch[] = [];
    for (const one of sides.get(oneSide) ?? []) {
      if (matched.has(Reconciler.key(oneSide, one))) {
        continue;
      }
      const group = (sides.get(rule.many) ?? []).filter(
        (movement) =>
          !matched.has(Reconciler.key(rule.many, movement)) &&
          Reconciler.pairs(rule, movement, one),
      );
      const sum = Reconciler.sum(group);
      if (group.length === 0 || !Reconciler.within(rule, sum, one.amount)) {
        continue;
      }
      matched.add(Reconciler.key(oneSide, one));
      group.forEach((movement) =>
        matched.add(Reconciler.key(rule.many, movement)),
      );
      const many = group.map((movement) => ({ side: rule.many, movement }));
      const single = [{ side: oneSide, movement: one }];
      matches.push(
        rule.many === MovementSide.Internal
          ? Reconciler.match(rule, many, single)
          : Reconciler.match(rule, single, many),
      );
    }
    return matches;
  }

  private static match(
    rule: MatchRule,
    internal: readonly Sided[],
    external: readonly Sided[],
  ): MovementMatch {
    const amounts = (sided: readonly Sided[]) =>
      Reconciler.sum(sided.map(({ movement }) => movement));
    return {
      ruleId: rule.ruleId,
      internalIds: internal.map(({ movement }) => movement.movementId),
      externalIds: external.map(({ movement }) => movement.movementId),
      difference: amounts(external).subtract(amounts(internal)),
    };
  }

  private static pairs(rule: MatchRule, a: Movement, b: Movement): boolean {
    return (
      a.currency === b.currency &&
      Reconciler.dayGap(a, b) <= rule.dateWindowDays &&
      (!rule.sameReference ||
        (a.reference !== null && a.reference === b.reference)) &&
      (!rule.sameCounterparty ||
        (a.counterparty !== null && a.counterparty === b.counterparty))
    );
  }

  private static within(rule: MatchRule, a: Decimal, b: Decimal): boolean {
    return a.subtract(b).abs().compareTo(rule.amountTolerance) <= 0;
  }

  private static dayGap(a: Movement, b: Movement): number {
    return Math.abs(
      Math.floor(a.date.getTime() / DurationMs.Day) -
        Math.floor(b.date.getTime() / DurationMs.Day),
    );
  }

  private static sum(movements: readonly Movement[]): Decimal {
    return movements.reduce(
      (total, movement) => total.add(movement.amount),
      Decimal.zero(),
    );
  }

  private static key(side: MovementSide, movement: Movement): string {
    return `${side}:${movement.movementId}`;
  }

  private static ordered(movements: readonly Movement[]): Movement[] {
    const ids = new Set<string>();
    for (const movement of movements) {
      if (ids.has(movement.movementId)) {
        throw ReconciliationError.duplicateMovement(movement.movementId);
      }
      ids.add(movement.movementId);
    }
    return [...movements].sort(
      (a, b) =>
        a.date.getTime() - b.date.getTime() ||
        a.movementId.localeCompare(b.movementId),
    );
  }
}
