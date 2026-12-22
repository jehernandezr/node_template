import type { Decimal } from '@platform/kernel';
import type { MatchKind } from './match-kind.enum.ts';
import type { MovementSide } from './movement-side.enum.ts';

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
